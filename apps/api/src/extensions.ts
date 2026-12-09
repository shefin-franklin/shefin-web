import { Router } from 'express'
import { z } from 'zod'
import { timingSafeEqual } from 'node:crypto'
import {
  Content,
  Setting,
  Revision,
  db,
  Guestbook,
  Metric,
  Notification,
  Audit,
  Job,
  Subscriber,
  Inbox,
} from './models.js'
import { origins, fail, ok, digest, identity, limit, record } from './core.js'
import { kind } from '../../../packages/validation/src/index.js'
import { slugFor } from './content.js'
export const extra = Router()
extra.get('/preview/:token', async (req, res) => {
  const raw = z.string().max(300).parse(req.params.token),
    [id, exp, mac] = raw.split('.')
  if (
    !/^[0-9a-f]{24}$/.test(id) ||
    !/^\d{13}$/.test(exp) ||
    Number(exp) <= Date.now() ||
    !mac ||
    !/^[a-f0-9]{64}$/.test(mac) ||
    !timingSafeEqual(Buffer.from(mac), Buffer.from(digest(id + '.' + exp)))
  )
    fail(404, 'Preview unavailable.')
  const doc = await Content.findOne({ _id: id, kind: 'posts' })
  if (!doc) fail(404, 'Preview unavailable.')
  res.set('X-Robots-Tag', 'noindex')
  ok(res, doc)
})
extra.get('/guestbook', async (_req, res) =>
  ok(
    res,
    await Guestbook.find({ status: 'approved' })
      .select('name message createdAt')
      .sort({ createdAt: -1 })
      .limit(50),
  ),
)
extra.post('/guestbook', limit(5), async (req, res) => {
  const { user } = await identity(req)
  await Guestbook.create({
    user: user._id,
    name: user.name,
    message: z.string().trim().min(1).max(500).parse(req.body.message),
  })
  ok(res, 'Submitted for moderation.')
})
extra.get('/notifications', async (req, res) => {
  const { user } = await identity(req)
  ok(res, await Notification.find({ user: user._id }).sort({ createdAt: -1 }).limit(60))
})
extra.patch('/notifications', async (req, res) => {
  const { user } = await identity(req)
  await Notification.updateMany({ user: user._id, read: false }, { read: true })
  ok(res)
})
extra.post('/analytics', limit(100), async (req, res) => {
  const v = z
    .object({
      kind: z.enum(['portfolio', 'article', 'project', 'resume']),
      target: z.string().regex(/^[a-z0-9/-]{1,100}$/),
      device: z.enum(['mobile', 'tablet', 'desktop']).optional(),
      source: z.enum(['direct', 'internal', 'search', 'external']).optional(),
    })
    .parse(req.body)
  if (!/bot|crawler|spider/i.test(req.get('user-agent') || '')) {
    const day = new Date().toISOString().slice(0, 10)
    const dimensions: { kind: string; target: string }[] = [{ kind: v.kind, target: v.target }]
    if (v.kind !== 'resume' && v.source) dimensions.push({ kind: 'source', target: v.source })
    if (v.kind !== 'resume' && v.device) dimensions.push({ kind: 'device', target: v.device })
    await Metric.bulkWrite(
      dimensions.map((d) => ({
        updateOne: {
          filter: { ...d, day },
          update: {
            $inc: { count: 1 },
            $setOnInsert: { expires: new Date(Date.now() + 86400000 * 90) },
          },
          upsert: true,
        },
      })),
    )
  }
  ok(res)
})
extra.get('/settings/public', async (_req, res) =>
  ok(
    res,
    Object.fromEntries(
      (
        await Setting.find({
          key: { $in: ['appearance', 'navigation', 'optionalPages', 'maintenance'] },
        })
      ).map((r) => [r.key, r.value]),
    ),
  ),
)
extra.post('/admin/content/posts/:id/preview', async (req, res) => {
  if (!(await Content.exists({ _id: req.params.id, kind: 'posts' }))) fail(404, 'Post missing.')
  const raw = req.params.id + '.' + (Date.now() + 1800000)
  ok(res, raw + '.' + digest(raw))
})
extra.get('/admin/content/:kind/available/:slug', async (req, res) => {
  ok(res, {
    available: !(await Content.exists({
      kind: kind.parse(req.params.kind),
      aliases: slugFor(req.params.slug),
    })),
  })
})
extra.delete('/admin/content/:kind/:id', async (req, res) => {
  if (
    res.locals.actor.role !== 'admin' ||
    Date.now() - res.locals.session.reauth.getTime() > 300000
  )
    fail(403, 'A recent administrator login is required.')
  if (req.body.confirm !== 'DELETE') fail(400, 'Confirmation required.')
  const k = kind.parse(req.params.kind)
  await db.connection.transaction(async (session) => {
    const doc = await Content.findOneAndDelete(
      { _id: req.params.id, kind: k, status: 'trashed' },
      { session },
    )
    if (!doc) fail(409, 'Move the entry to trash first.')
    await Revision.deleteMany({ entry: doc._id }, { session })
    await Audit.create([{ user: res.locals.actor._id, action: 'delete.' + k, target: doc.id }], {
      session,
    })
  })
  ok(res)
})
extra.get('/admin/analytics', async (req, res) => {
  const days = z.coerce.number().int().min(1).max(90).default(30).parse(req.query.days)
  const dimension = z
    .enum(['views', 'source', 'device', 'resume', 'project', 'article'])
    .default('views')
    .parse(req.query.dimension)
  ok(
    res,
    await Metric.aggregate([
      {
        $match: {
          kind: dimension === 'views' ? { $in: ['portfolio', 'article', 'project'] } : dimension,
          day: { $gte: new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10) },
        },
      },
      { $group: { _id: dimension === 'views' ? '$day' : '$target', views: { $sum: '$count' } } },
      { $sort: { _id: 1 } },
    ]),
  )
})
extra.get('/admin/guestbook', async (_req, res) =>
  ok(res, await Guestbook.find().sort({ createdAt: -1 }).limit(100)),
)
extra.patch('/admin/guestbook/:id', async (req, res) => {
  await Guestbook.updateOne(
    { _id: req.params.id },
    { status: z.enum(['pending', 'approved', 'removed']).parse(req.body.status) },
  )
  await record(res.locals.actor._id, 'guestbook.moderate', req.params.id)
  ok(res)
})
extra.get('/admin/jobs', async (_req, res) =>
  ok(res, await Job.find().select('kind status tries due').sort({ updatedAt: -1 }).limit(100)),
)
extra.get('/admin/export/:kind', async (req, res) => {
  const k = z.enum(['content', 'subscribers', 'inbox']).parse(req.params.kind)
  const rows =
    k === 'content'
      ? await Content.find().limit(2000).lean()
      : k === 'inbox'
        ? await Inbox.find().limit(2000).lean()
        : await Subscriber.find({ active: true }).select('email createdAt -_id').limit(2000).lean()
  await record(res.locals.actor._id, 'export.' + k)
  ok(res, rows)
})
extra.put('/admin/settings/:key', async (req, res) => {
  const key = z
    .enum(['appearance', 'navigation', 'optionalPages', 'maintenance'])
    .parse(req.params.key)
  const value = z
    .record(z.string().regex(/^[a-zA-Z0-9_-]{1,50}$/), z.union([z.boolean(), z.string().max(100)]))
    .parse(req.body.value)
  await Setting.updateOne({ key }, { value }, { upsert: true })
  await record(res.locals.actor._id, 'settings.update', key)
  ok(res)
})
export const platformUrls = origins
