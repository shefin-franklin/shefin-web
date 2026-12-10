import { Router } from 'express'
import { z } from 'zod'
import { Audit, Content, Media, Revision, db } from '../models/models.js'
import { grants, requirement } from '../services/access.js'
import { kind } from '../../../../packages/validation/src/index.js'
import { fail, ok } from '../middleware/core.js'

export function escapedUrl(url: string) {
  return url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
// Match complete URL tokens so similarly named assets retain their references.
function urlPattern(url: string) {
  const literal = escapedUrl(url)
  return String.raw`(^|[\s("'<>])${literal}(?=$|[\s)"'<>])`
}
export function stringFieldMatches(path: string, regex: string) {
  return {
    $expr: {
      $anyElementTrue: [
        {
          $map: {
            input: { $objectToArray: { $ifNull: ['$' + path, {}] } },
            as: 'field',
            in: {
              $regexMatch: {
                input: {
                  $convert: { input: '$$field.v', to: 'string', onError: '', onNull: '' },
                },
                regex,
              },
            },
          },
        },
      ],
    },
  }
}
export function referenceFilter(url: string, prefix = '', conservative = false) {
  const regex = conservative ? escapedUrl(url) : urlPattern(url)
  return {
    $or: [
      { [prefix + 'cover']: conservative ? { $regex: regex } : url },
      { [prefix + 'body']: { $regex: regex } },
      stringFieldMatches(prefix + 'fields', regex),
    ],
  }
}
export const mediaReferences = Router()
mediaReferences.get('/admin/media/:id/usage', async (req, res) => {
  const asset = await Media.findById(req.params.id)
  if (!asset) fail(404, 'Asset unavailable.')
  const allowed = await grants(res.locals.actor.role)
  const kinds = kind.options.filter((k) => allowed.includes(requirement('/content/' + k)))
  const page = z.coerce.number().int().min(1).max(100000).default(1).parse(req.query.page)
  const rows = await Content.find({ kind: { $in: kinds }, ...referenceFilter(asset.url) })
    .select('title kind status __v')
    .sort({ _id: 1 })
    .skip((page - 1) * 25)
    .limit(26)
  ok(res, { items: rows.slice(0, 25), more: rows.length > 25 })
})
mediaReferences.post('/admin/media/:id/replace', async (req, res) => {
  const v = z
    .object({
      entry: z.string().regex(/^[a-f0-9]{24}$/),
      version: z.number().int().nonnegative(),
      replacementUrl: z.url().max(2048),
    })
    .strict()
    .parse(req.body)
  const allowed = await grants(res.locals.actor.role)
  const result = await db.connection.transaction(async (session) => {
    const source = await Media.findById(req.params.id).session(session)
    const target = await Media.findOneAndUpdate(
      { url: v.replacementUrl, deleting: { $ne: true } },
      { $inc: { __v: 1 } },
      { session },
    )
    if (!source || !target) fail(404, 'Choose two available library assets.')
    if (
      source.url === target.url ||
      source.folder?.startsWith('users/avatars/') ||
      target.folder?.startsWith('users/avatars/')
    )
      fail(400, 'Choose distinct content assets.')
    if (source.url.toLowerCase().endsWith('.pdf') !== target.url.toLowerCase().endsWith('.pdf'))
      fail(400, 'Use the same file type (image or PDF).')
    const doc = await Content.findById(v.entry).session(session)
    if (!doc || !allowed.includes(requirement('/content/' + doc.kind)))
      fail(403, 'Content management permission required.')
    if ((doc.__v ?? 0) !== v.version)
      fail(409, 'Entry changed. Refresh its usage before replacing.')
    const snapshot = doc.toObject({ flattenMaps: true }),
      pattern = new RegExp(urlPattern(source.url), 'g')
    const replace = (text: string) =>
      text.replace(pattern, (_all, before: string) => before + target.url)
    if (doc.cover === source.url) doc.cover = target.url
    if (doc.body) doc.body = replace(doc.body)
    for (const [key, value] of doc.fields || []) {
      const next = replace(value)
      if (next !== value) doc.fields!.set(key, next)
    }
    if (!doc.isModified()) fail(409, 'This entry no longer uses the selected asset.')
    await doc.save({ session })
    await Revision.create([{ entry: doc._id, snapshot }], { session })
    await Audit.create([{ user: res.locals.actor._id, action: 'media.replace', target: doc.id }], {
      session,
    })
    return { entry: doc.id, title: doc.title }
  })
  ok(res, result)
})
