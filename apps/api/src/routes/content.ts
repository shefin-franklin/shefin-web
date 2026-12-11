import sanitizeHtml from 'sanitize-html'
import { queueArticle } from '../services/jobs.js'
import { Router } from 'express'
import { z } from 'zod'
import { kind, entry, state } from '../../../../packages/validation/src/index.js'
import { slugify } from '../../../../packages/utils/src/index.js'
import {
  Content,
  Revision,
  Interaction,
  Comment,
  Report,
  Notification,
  WorkingDraft,
  User,
  db,
  Audit,
} from '../models/models.js'
import { ok, fail, identity, record, limit, origins } from '../middleware/core.js'
export const content = Router(),
  manage = Router()
export const visible = (now = new Date()) => ({
  $or: [{ status: 'published' }, { status: 'scheduled', publishAt: { $lte: now } }],
})
export function slugFor(value: string) {
  const slug = slugify(value)
  if (
    !slug ||
    [
      'api',
      'admin',
      'new',
      'edit',
      'search',
      'feed',
      'archive',
      'preview',
      'posts',
      'undefined',
    ].includes(slug)
  )
    fail(400, 'Choose another URL slug.')
  return slug
}
const pagination = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  q: z.string().max(160).optional(),
  category: z.string().max(100).optional(),
  tag: z.string().max(60).optional(),
  author: z.string().max(100).optional(),
  series: z.string().max(100).optional(),
  sort: z.enum(['latest', 'popular', 'title', 'relevance', 'order']).default('latest'),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
})
content.get('/content/:kind', async (req, res) => {
  const v = pagination.parse(req.query),
    k = kind.parse(req.params.kind),
    filter = {
      kind: k,
      ...visible(),
      ...(v.q ? { $text: { $search: v.q } } : {}),
      ...(v.tag ? { tags: v.tag } : {}),
      ...(v.category ? { category: v.category } : {}),
      ...(v.series ? { series: v.series } : {}),
      ...(v.author ? { author: v.author } : {}),
      ...(v.from || v.to
        ? {
            publishAt: {
              ...(v.from ? { $gte: new Date(v.from) } : {}),
              ...(v.to ? { $lt: new Date(Date.parse(v.to) + 86400000) } : {}),
            },
          }
        : {}),
    }
  const rows = await Content.find(filter, {
    aliases: 0,
    owner: 0,
    ...(['posts', 'projects'].includes(k) ? { body: 0 } : {}),
    ...(v.q ? { score: { $meta: 'textScore' } } : {}),
  })
    .sort(
      v.sort === 'relevance' && v.q
        ? { score: { $meta: 'textScore' } }
        : v.sort === 'popular'
          ? { views: -1, _id: -1 }
          : v.sort === 'order'
            ? { order: 1, _id: 1 }
            : v.sort === 'title'
              ? { title: 1, _id: 1 }
              : { publishAt: -1, _id: -1 },
    )
    .skip((v.page - 1) * 12)
    .limit(13)
    .lean()
  res.set('Cache-Control', 'public,max-age=0,s-maxage=20')
  ok(res, { items: rows.slice(0, 12), more: rows.length > 12 })
})
content.get('/content/:kind/:slug', async (req, res) => {
  const doc = await Content.findOne({
    kind: kind.parse(req.params.kind),
    aliases: req.params.slug,
    $or: [...visible().$or, { status: 'unlisted' }],
  }).select('-owner -aliases')
  if (!doc) fail(404, 'Page not found.')
  if (doc.slug !== req.params.slug) {
    res.redirect(301, '/api/v1/content/' + doc.kind + '/' + doc.slug)
    return
  }
  if (doc.status !== 'unlisted') res.set('Cache-Control', 'public,max-age=0,s-maxage=20')
  ok(res, doc)
})
async function publicPost(id: string) {
  const doc = await Content.findOne({
    _id: id,
    kind: 'posts',
    $or: [...visible().$or, { status: 'unlisted' }],
  })
  if (!doc) fail(404, 'Article unavailable.')
  return doc
}
content.get('/posts/:id/comments', async (req, res) => {
  await publicPost(String(req.params.id))
  ok(
    res,
    await Comment.find({ entry: req.params.id, status: 'approved' })
      .sort({ createdAt: 1 })
      .limit(150),
  )
})
content.post('/posts/:id/comments', limit('comment', 20), async (req, res) => {
  const { user } = await identity(req)
  const p = await publicPost(String(req.params.id))
  if (!p.commentsEnabled) fail(403, 'Comments are closed.')
  const v = z
    .object({ body: z.string().trim().min(1).max(2000), parent: z.string().optional() })
    .parse(req.body)
  const parent = v.parent
    ? await Comment.findOne({ _id: v.parent, entry: p._id, status: 'approved' })
    : null
  if (v.parent && (!parent || (parent.depth || 0) >= 3)) fail(400, 'Reply unavailable.')
  await Comment.create({
    entry: p._id,
    user: user._id,
    name: user.name,
    body: v.body,
    parent: parent?._id,
    depth: parent ? (parent.depth || 0) + 1 : 0,
  })
  ok(res, 'Comment submitted for moderation.')
})
content.post('/comments/:id/report', limit('report', 10), async (req, res) => {
  const { user } = await identity(req)
  const c = await Comment.findOne({ _id: req.params.id, status: 'approved' })
  if (!c) fail(404, 'Comment unavailable.')
  await Report.updateOne(
    { comment: c._id, user: user._id },
    { reason: z.string().trim().min(1).max(300).parse(req.body.reason) },
    { upsert: true },
  )
  ok(res, 'Report received.')
})
content.patch('/comments/:id', async (req, res) => {
  const { user } = await identity(req)
  const c = await Comment.findOneAndUpdate(
    { _id: req.params.id, user: user._id },
    { body: z.string().trim().min(1).max(2000).parse(req.body.body), status: 'pending' },
  )
  if (!c) fail(404, 'Comment unavailable.')
  ok(res)
})
content.delete('/comments/:id', async (req, res) => {
  const { user } = await identity(req)
  await Comment.updateOne({ _id: req.params.id, user: user._id }, { status: 'removed' })
  ok(res)
})
content.get('/following/posts', async (req, res) => {
  const { user } = await identity(req)
  const { page } = pagination.parse(req.query)
  const rows = await Content.find({
    kind: 'posts',
    category: { $in: user.followedCategories },
    ...visible(),
  })
    .select('-body -aliases -owner')
    .sort({ publishAt: -1, _id: -1 })
    .skip((page - 1) * 12)
    .limit(13)
    .lean()
  ok(res, { items: rows.slice(0, 12), more: rows.length > 12 })
})
content.get('/following/categories', async (req, res) => {
  const { user } = await identity(req)
  ok(res, user.followedCategories)
})
content.put('/following/categories', async (req, res) => {
  const { user } = await identity(req)
  const { category, enabled } = z
    .object({ category: z.string().trim().min(1).max(100), enabled: z.boolean() })
    .parse(req.body)
  if (enabled) {
    if (
      !(await Content.exists({ kind: 'posts', category, ...visible() })) &&
      !(await Content.exists({ kind: 'categories', slug: category, ...visible() }))
    )
      fail(404, 'Category unavailable.')
    const updated = await User.updateOne(
      {
        _id: user._id,
        $or: [{ followedCategories: category }, { 'followedCategories.99': { $exists: false } }],
      },
      { $addToSet: { followedCategories: category } },
    )
    if (!updated.matchedCount) fail(409, 'You can follow up to 100 categories.')
  } else await User.updateOne({ _id: user._id }, { $pull: { followedCategories: category } })
  ok(res)
})
content.get('/library/:kind', async (req, res) => {
  const { user } = await identity(req)
  const rows = await Interaction.find({
    user: user._id,
    kind: z.enum(['bookmark', 'like', 'history']).parse(req.params.kind),
  })
    .sort({ updatedAt: -1 })
    .limit(100)
  ok(
    res,
    await Content.find({ _id: { $in: rows.map((r) => r.entry) }, ...visible() }).select('-body'),
  )
})
content.put('/posts/:id/:action', async (req, res) => {
  const { user } = await identity(req)
  const p = await publicPost(String(req.params.id)),
    action = z.enum(['like', 'bookmark', 'history']).parse(req.params.action)
  const filter = { entry: p._id, user: user._id, kind: action }
  if (z.boolean().parse(req.body.enabled))
    await Interaction.updateOne(filter, { $set: filter }, { upsert: true })
  else await Interaction.deleteOne(filter)
  ok(res)
})
content.post('/posts/:id/view', limit('view', 60), async (req, res) => {
  await Content.updateOne(
    { _id: req.params.id, kind: 'posts', ...visible() },
    { $inc: { views: 1 } },
  )
  ok(res)
})
manage.get('/content/:kind', async (req, res) => {
  const q = pagination
    .extend({ status: z.union([state, z.literal('upcoming')]).optional() })
    .parse(req.query)
  const statusFilter =
    q.status === 'upcoming'
      ? { status: 'scheduled', publishAt: { $gt: new Date() } }
      : q.status
        ? { status: q.status }
        : {}
  ok(
    res,
    await Content.find({
      kind: kind.parse(req.params.kind),
      ...res.locals.ownerFilter,
      ...statusFilter,
      ...(q.q ? { $text: { $search: q.q } } : {}),
    })
      .sort({ updatedAt: -1 })
      .skip((q.page - 1) * 30)
      .limit(30),
  )
})
function parseEntry(input: unknown) {
  const value = entry.parse(input)
  if (value.bodyFormat === 'html') {
    value.body = sanitizeHtml(value.body, {
      allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'details', 'summary'],
      allowedAttributes: {
        a: ['href', 'title'],
        img: ['src', 'alt', 'title', 'width', 'height'],
        td: ['colspan', 'rowspan'],
        th: ['colspan', 'rowspan', 'scope'],
      },
      allowedSchemes: ['https', 'http', 'mailto'],
      allowProtocolRelative: false,
    })
  }
  return value
}

manage.post('/content/:kind', async (req, res) => {
  const v = parseEntry(req.body),
    k = kind.parse(req.params.kind)
  const base = slugFor(v.slug || v.title)
  for (let i = 0; i < 10; i++) {
    const slug = i ? base + '-' + (i + 1) : base
    try {
      const doc = await db.connection.transaction(async (session) => {
        const [created] = await Content.create(
          [
            {
              ...v,
              kind: k,
              slug,
              publishAt: v.publishAt || new Date(),
              aliases: [slug],
              owner: res.locals.actor._id,
            },
          ],
          { session },
        )
        await queueArticle(created, session)
        await Audit.create(
          [{ user: res.locals.actor._id, action: 'create.' + k, target: created.id }],
          { session },
        )
        return created
      })
      ok(res, doc)
      return
    } catch (e) {
      if (v.slug || (e as { code: number }).code !== 11000) throw e
    }
  }
  fail(409, 'Choose another slug.')
})
manage.put('/content/:kind/:id', async (req, res) => {
  const v = parseEntry(req.body)
  const doc = await Content.findOne({
    _id: req.params.id,
    kind: kind.parse(req.params.kind),
    ...res.locals.ownerFilter,
  })
  if (!doc) fail(404, 'Entry unavailable.')
  const snapshot = doc.toObject(),
    slug = slugFor(v.slug || doc.slug)
  doc.set({ ...v, slug, aliases: [...new Set([...doc.aliases, slug])] })
  if (req.get('if-match') && req.get('if-match') !== String(doc.__v))
    fail(409, 'This entry was updated elsewhere. Reload before saving.')
  await db.connection.transaction(async (session) => {
    await doc.save({ session })
    await queueArticle(doc, session)
    await Revision.create([{ entry: doc._id, snapshot }], { session })
    await Audit.create(
      [{ user: res.locals.actor._id, action: 'update.' + doc.kind, target: doc.id }],
      { session },
    )
  })
  ok(res, doc)
})
manage.get('/content/:kind/:id/revisions', async (req, res) => {
  ok(res, await Revision.find({ entry: req.params.id }).sort({ createdAt: -1 }).limit(20))
})
const commentStatus = z.enum(['approved', 'pending', 'removed'])
manage.get('/comments', async (req, res) => {
  const { status } = z.object({ status: commentStatus.optional() }).parse(req.query)
  ok(
    res,
    await Comment.find(status ? { status } : {})
      .sort({ createdAt: -1 })
      .limit(100),
  )
})
manage.patch('/comments/:id', async (req, res) => {
  const status = commentStatus.parse(req.body.status)
  const changed = await Comment.findOneAndUpdate(
    { _id: req.params.id, status: { $ne: status } },
    { status },
  )
  if (changed?.parent && status === 'approved') {
    const parent = await Comment.findById(changed.parent),
      post = await Content.findById(changed.entry)
    if (parent?.user && post)
      await Notification.create({
        user: parent.user,
        app: 'blog',
        category: 'reply',
        message: 'Someone replied to your comment.',
        url: origins.blog + '/posts/' + post.slug,
        expires: new Date(Date.now() + 90 * 86400000),
      })
  }
  await record(res.locals.actor._id, 'moderate', req.params.id)
  ok(res)
})
export const canonical = (k: string, slug: string) =>
  k === 'posts'
    ? origins.blog + '/posts/' + slug
    : k === 'projects'
      ? origins.portfolio + '/projects/' + slug
      : origins.portfolio + '/' + slug

manage.get('/comments/reports', async (_req, res) =>
  ok(res, await Report.find().sort({ createdAt: -1 }).limit(100)),
)
const draftKey = z.string().regex(/^(new|[0-9a-f]{24})$/)
manage.get('/content/:kind/working/:key', async (req, res) => {
  const d = await WorkingDraft.findOne({
    kind: kind.parse(req.params.kind),
    key: draftKey.parse(req.params.key),
    user: res.locals.actor._id,
  })
  ok(res, d?.payload || null)
})
manage.put('/content/:kind/working/:key', async (req, res) => {
  const payload = z
    .record(z.string().regex(/^[a-zA-Z_]{1,60}$/), z.string().max(180000))
    .parse(req.body)
  await WorkingDraft.updateOne(
    {
      kind: kind.parse(req.params.kind),
      key: draftKey.parse(req.params.key),
      user: res.locals.actor._id,
    },
    { payload, expires: new Date(Date.now() + 30 * 86400000) },
    { upsert: true },
  )
  ok(res)
})
manage.delete('/content/:kind/working/:key', async (req, res) => {
  await WorkingDraft.deleteOne({
    kind: kind.parse(req.params.kind),
    key: draftKey.parse(req.params.key),
    user: res.locals.actor._id,
  })
  ok(res)
})
manage.post('/content/:kind/bulk', async (req, res) => {
  const k = kind.parse(req.params.kind)
  const v = z
    .object({
      ids: z
        .array(z.string().regex(/^[a-f0-9]{24}$/))
        .min(1)
        .max(50),
      status: z.enum(['review', 'published', 'archived', 'trashed', 'draft']),
    })
    .parse(req.body)
  await db.connection.transaction(async (session) => {
    const docs = await Content.find({ _id: { $in: v.ids }, kind: k }).session(session)
    for (const doc of docs) {
      await Revision.create([{ entry: doc._id, snapshot: doc.toObject() }], { session })
      doc.status = v.status
      if (v.status === 'published') doc.publishAt = new Date()
      await doc.save({ session })
      await queueArticle(doc, session)
    }
    await Audit.create([{ user: res.locals.actor._id, action: 'bulk.' + k, target: v.status }], {
      session,
    })
  })
  ok(res)
})
content.get('/suggestions', async (req, res) => {
  const query = z.string().trim().min(2).max(80).parse(req.query.q)
  ok(
    res,
    await Content.find(
      { kind: 'posts', ...visible(), $text: { $search: query } },
      { score: { $meta: 'textScore' }, title: 1, slug: 1 },
    )
      .sort({ score: { $meta: 'textScore' } })
      .limit(6),
  )
})
content.get('/posts/:id/neighbors', async (req, res) => {
  const post = await publicPost(req.params.id),
    base = { kind: 'posts', ...visible(), _id: { $ne: post._id } }
  const [previous, next] = await Promise.all([
    Content.findOne({ ...base, publishAt: { $lt: post.publishAt } })
      .sort({ publishAt: -1 })
      .select('title slug'),
    Content.findOne({ ...base, publishAt: { $gt: post.publishAt } })
      .sort({ publishAt: 1 })
      .select('title slug'),
  ])
  ok(res, { previous, next })
})
content.get('/posts/:id/counts', async (req, res) => {
  const post = await publicPost(req.params.id)
  const [reactions, comments] = await Promise.all([
    Interaction.countDocuments({ kind: 'like', entry: post._id }),
    Comment.countDocuments({ status: 'approved', entry: post._id }),
  ])
  ok(res, { reactions, comments, views: post.views })
})
