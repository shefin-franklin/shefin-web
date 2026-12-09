import { enqueue } from './jobs.js'
import { Router } from 'express'
import { z } from 'zod'
import { contact, email } from '../../../packages/validation/src/index.js'
import {
  Inbox,
  Subscriber,
  User,
  Content,
  Comment,
  Application,
  Audit,
  Session,
  MailLog,
  db,
} from './models.js'
import { ok, fail, record, mail, digest, token, limit, origins } from './core.js'
import { visible } from './content.js'
export const services = Router()
async function turnstile(value: string) {
  if (!process.env.TURNSTILE_SECRET_KEY) fail(503, 'Spam protection needs configuration.')
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: value }),
    signal: AbortSignal.timeout(8000),
  })
  if (!(await r.json()).success) fail(400, 'Please complete the security check.')
}
services.post('/contact', limit('contact', 5), async (req, res) => {
  const v = contact.parse(req.body)
  await turnstile(v.token)
  await db.connection.transaction(async (session) => {
    const [row] = await Inbox.create([v], { session })
    await enqueue('contact:' + row.id, 'contact', row.id, new Date(), undefined, session)
    await enqueue(
      'contact-confirm:' + row.id,
      'contact-confirm',
      row.id,
      new Date(),
      undefined,
      session,
    )
  })
  ok(res, 'Your inquiry has been received.')
})
services.post('/newsletter', limit('newsletter', 8), async (req, res) => {
  const address = email.parse(req.body.email),
    verify = token()
  const existing = await Subscriber.findOne({ email: address })
  if (!existing?.active) {
    await Subscriber.updateOne(
      { email: address },
      {
        email: address,
        verify: digest(verify),
        expires: new Date(Date.now() + 86400000),
        active: false,
      },
      { upsert: true },
    )
    await mail(
      address,
      'Confirm your subscription',
      origins.blog + '/newsletter/verify?token=' + verify,
      'newsletter',
    )
  }
  ok(res, 'Check your inbox to confirm your subscription.')
})
services.post('/newsletter/:action', async (req, res) => {
  const raw = z
      .string()
      .regex(/^[a-zA-Z0-9_-]{43}$|^[0-9a-f]{64}$/)
      .parse(req.body.token),
    hash = digest(raw)
  if (req.params.action === 'verify') {
    const s = await Subscriber.findOneAndUpdate(
      { verify: hash, active: false, expires: { $gt: new Date() } },
      { $set: { active: true }, $unset: { verify: 1, expires: 1 } },
    )
    if (!s) fail(400, 'Confirmation link expired or already used.')
    const unsub = digest('unsubscribe:' + s.id)
    await Subscriber.updateOne({ _id: s._id }, { unsubscribe: digest(unsub) })
    await mail(
      s.email,
      'Subscription confirmed',
      'Manage your subscription: ' + origins.blog + '/newsletter/unsubscribe?token=' + unsub,
      'newsletter',
    )
  } else if (req.params.action === 'unsubscribe') await Subscriber.deleteOne({ unsubscribe: hash })
  else fail(404, 'Unknown action.')
  ok(res, 'Subscription updated.')
})
services.get('/admin/overview', async (_req, res) => {
  const [
    users,
    verified,
    articles,
    drafts,
    scheduled,
    projects,
    comments,
    inquiries,
    subscribers,
    views,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ verified: true }),
    Content.countDocuments({ kind: 'posts', ...visible() }),
    Content.countDocuments({ kind: 'posts', status: 'draft' }),
    Content.countDocuments({ kind: 'posts', status: 'scheduled', publishAt: { $gt: new Date() } }),
    Content.countDocuments({ kind: 'projects' }),
    Comment.countDocuments({ status: 'pending' }),
    Inbox.countDocuments({ status: 'unread' }),
    Subscriber.countDocuments({ active: true }),
    Content.aggregate([
      { $match: { kind: 'posts' } },
      { $group: { _id: null, n: { $sum: '$views' } } },
    ]),
  ])
  ok(res, {
    users,
    verified,
    articles,
    drafts,
    scheduled,
    projects,
    comments,
    inquiries,
    subscribers,
    views: views[0]?.n || 0,
  })
})
const inquiryStatus = z.enum(['unread', 'read', 'archived', 'starred', 'spam'])
services.get('/admin/inbox', async (_req, res) =>
  ok(res, await Inbox.find().sort({ createdAt: -1, _id: -1 }).limit(100)),
)
services.get('/admin/inbox/search', async (req, res) => {
  const { q, status, category, page } = z
    .object({
      q: z.string().trim().max(120).default(''),
      status: inquiryStatus.optional(),
      category: z.string().trim().max(60).default(''),
      page: z.coerce.number().int().min(1).max(100000).default(1),
    })
    .parse(req.query)
  const match = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
  const filter = {
    ...(status ? { status } : {}),
    ...(category ? { category } : {}),
    ...(q
      ? { $or: [{ name: match }, { email: match }, { subject: match }, { message: match }] }
      : {}),
  }
  const rows = await Inbox.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * 25)
    .limit(26)
    .lean()
  ok(res, { items: rows.slice(0, 25), more: rows.length > 25 })
})
services.patch('/admin/inbox/:id', async (req, res) => {
  const changes = z
    .object({ status: inquiryStatus.optional(), notes: z.string().max(4000).optional() })
    .strict()
    .refine((v) => Object.keys(v).length > 0)
    .parse(req.body)
  const version = z
    .string()
    .regex(/^(0|[1-9][0-9]*)$/)
    .transform(Number)
    .optional()
    .parse(req.get('if-match'))
  const query = {
    _id: req.params.id,
    ...(version === 0
      ? { $or: [{ __v: 0 }, { __v: { $exists: false } }] }
      : version === undefined
        ? {}
        : { __v: version }),
  }
  const updated = await Inbox.findOneAndUpdate(
    query,
    { $set: changes, $inc: { __v: 1 } },
    { returnDocument: 'after' },
  )
  if (!updated) {
    if (version !== undefined && (await Inbox.exists({ _id: req.params.id })))
      fail(409, 'Another administrator updated this inquiry. Refresh the inbox before saving.')
    fail(404, 'Inquiry unavailable.')
  }
  await record(res.locals.actor._id, 'inbox.update', updated.id)
  ok(res, updated)
})
services.post('/admin/inbox/:id/reply', async (req, res) => {
  const m = await Inbox.findById(req.params.id)
  if (!m?.email) fail(404, 'Inquiry unavailable.')
  await mail(
    m.email,
    'Re: ' + m.subject,
    z.string().min(1).max(5000).parse(req.body.message),
    'contact',
  )
  await record(res.locals.actor._id, 'inbox.reply', m.id)
  ok(res)
})
services.get(['/admin/users', '/admin/users/directory'], async (req, res) => {
  const directory = req.path.endsWith('/directory')
  const { q, status, page } = z
    .object({
      q: z.string().trim().max(120).default(''),
      status: z.enum(['all', 'verified', 'unverified', 'active', 'suspended']).default('all'),
      page: z.coerce.number().int().min(1).max(100000).default(1),
    })
    .parse(req.query)
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const filter = {
    ...(q
      ? { $or: [{ name: new RegExp(escaped, 'i') }, { email: new RegExp(escaped, 'i') }] }
      : {}),
    ...(status === 'verified' || status === 'unverified'
      ? { verified: status === 'verified' }
      : {}),
    ...(status === 'suspended' || status === 'active' ? { suspended: status === 'suspended' } : {}),
  }
  const size = directory ? 25 : 100
  const rows = await User.find(filter)
    .select('name email role suspended verified createdAt')
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * size)
    .limit(size + (directory ? 1 : 0))
    .lean()
  ok(res, directory ? { items: rows.slice(0, size), more: rows.length > size } : rows)
})
services.patch('/admin/users/:id', async (req, res) => {
  if (Date.now() - res.locals.session.reauth.getTime() > 300000)
    fail(403, 'Sign in again to manage accounts.')
  const changed = await User.findOneAndUpdate(
    { _id: req.params.id, role: 'user' },
    { $set: { suspended: z.boolean().parse(req.body.suspended) }, $inc: { authVersion: 1 } },
  )
  if (!changed) fail(403, 'Only ordinary accounts can be suspended.')
  await Session.deleteMany({ user: changed._id })
  await record(res.locals.actor._id, 'account.status', changed.id)
  ok(res)
})
services.get('/admin/subscribers', async (_req, res) =>
  ok(res, await Subscriber.find().select('email active createdAt').limit(200)),
)
services.get('/admin/audit', async (_req, res) =>
  ok(res, await Audit.find().sort({ createdAt: -1 }).limit(100)),
)
services.get('/admin/email-logs', async (_req, res) =>
  ok(res, await MailLog.find().sort({ createdAt: -1 }).limit(100)),
)
services.get('/admin/apps', async (_req, res) => ok(res, await Application.find().limit(100)))
services.put('/admin/apps/:slug', async (req, res) => {
  if (Date.now() - res.locals.session.reauth.getTime() > 300000)
    fail(403, 'Sign in again to change trusted applications.')
  const slug = z
      .string()
      .regex(/^[a-z][a-z0-9-]{0,50}$/)
      .parse(req.params.slug),
    v = z
      .object({
        name: z.string().min(1).max(80),
        origin: z.url(),
        enabled: z.boolean(),
        description: z.string().max(500).default(''),
        icon: z.string().max(100).optional(),
        requiresAuth: z.boolean().default(true),
        features: z.array(z.string().max(50)).max(40).default([]),
        requiredPermissions: z.array(z.string().max(80)).max(30).default([]),
        maintenance: z.boolean().default(false),
        visible: z.boolean().default(true),
      })
      .parse(req.body)
  const u = new URL(v.origin)
  if (
    u.protocol !== 'https:' ||
    u.origin !== v.origin ||
    !u.hostname.endsWith('.shefin.dev') ||
    Object.values(origins).includes(u.origin)
  )
    fail(400, 'Use a dedicated HTTPS application origin under shefin.dev.')
  ok(
    res,
    await Application.findOneAndUpdate(
      { slug },
      { ...v, namespace: '/api/v1/' + slug },
      { upsert: true, returnDocument: 'after' },
    ),
  )
  await record(res.locals.actor._id, 'app.register', slug)
})
services.get('/admin/diagnostics', (_req, res) =>
  ok(res, {
    database: db.connection.readyState === 1,
    mailConfigured: Boolean(process.env.MAILTRAP_API_TOKEN),
    mediaConfigured: Boolean(process.env.CLOUDINARY_API_SECRET),
    turnstileConfigured: Boolean(process.env.TURNSTILE_SECRET_KEY),
  }),
)
