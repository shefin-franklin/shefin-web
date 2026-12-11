import { createAccessCode } from '../services/access-code.js'
import { deleteOrdinaryAccount } from '../services/delete-account.js'
import { issue } from '../services/verification-codes.js'
import { getOverview } from '../controllers/overview.js'
import { enqueue } from '../services/jobs.js'
import { hashPassword } from '../utils/password.js'
import { Router } from 'express'
import { z } from 'zod'
import { contact, email, password } from '../../../../packages/validation/src/index.js'
import {
  Code,
  Inbox,
  Subscriber,
  User,
  Application,
  Audit,
  Session,
  MailLog,
  db,
} from '../models/models.js'
import { ok, fail, record, mail, digest, token, limit, origins } from '../middleware/core.js'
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
services.get('/admin/overview', getOverview)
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
  const { q, status, page, sort } = z
    .object({
      q: z.string().trim().max(120).default(''),
      sort: z.enum(['newest', 'oldest']).default('newest'),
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
  const direction = sort === 'oldest' ? 1 : -1
  const [rows, total] = await Promise.all([
    User.find(filter)
      .select('name email role suspended verified createdAt temporaryUntil')
      .sort({ createdAt: direction, _id: direction })
      .skip((page - 1) * size)
      .limit(size + (directory ? 1 : 0))
      .lean(),
    directory ? User.countDocuments(filter) : undefined,
  ])
  ok(res, directory ? { items: rows.slice(0, size), more: rows.length > size, total } : rows)
})
const accountUpdate = z
  .strictObject({
    name: z.string().trim().min(1).max(100).optional(),
    email: email.optional(),
    password: password.optional(),
    verified: z.boolean().optional(),
    suspended: z.boolean().optional(),
  })
  .refine((updates) => Object.keys(updates).length > 0, 'Provide an account update.')

function requireRecentSignIn(locals: import('express').Response['locals']) {
  const { session } = locals
  if (!session.reauth || Date.now() - session.reauth.getTime() > 300000)
    fail(403, 'Sign in again to manage accounts.')
}

function managedAccountId(id: unknown, locals: import('express').Response['locals']) {
  requireRecentSignIn(locals)
  const { actor } = locals
  const accountId = z
    .string()
    .regex(/^[a-f0-9]{24}$/i)
    .parse(id)
  if (String(actor._id) === accountId.toLowerCase()) fail(403, 'Use your own account settings.')
  return accountId
}

services.post('/admin/users', limit('admin-account-create', 10), async (req, res) => {
  requireRecentSignIn(res.locals)
  const { actor } = res.locals
  if (actor.role !== 'admin') fail(403, 'Administrator access required.')
  const v = z
    .strictObject({
      name: z.string().trim().min(1).max(100),
      email,
      verified: z.boolean().default(false),
      temporaryHours: z.union([z.literal(24), z.literal(72), z.literal(168)]).optional(),
    })
    .parse(req.body)
  const credential = await hashPassword(token())
  const account = await db.connection.transaction(async (session) => {
    const [user] = await User.create(
      [
        {
          name: v.name,
          email: v.email,
          verified: v.verified,
          role: 'user',
          password: credential,
          ...(v.temporaryHours && {
            temporaryUntil: new Date(Date.now() + v.temporaryHours * 3600000),
          }),
        },
      ],
      { session },
    )
    await Audit.create([{ user: actor._id, action: 'account.create', target: user.id }], {
      session,
    })
    return { id: user.id, temporaryUntil: user.temporaryUntil }
  })
  ok(res, account)
})

services.post('/admin/users/:id/access-code', limit('admin-access-code', 10), async (req, res) => {
  const id = managedAccountId(req.params.id, res.locals)
  const { actor } = res.locals
  if (actor.role !== 'admin') fail(403, 'Administrator access required.')
  const result = await db.connection.transaction(async (session) => {
    const user = await User.findOne({
      _id: id,
      role: 'user',
      suspended: false,
      verified: true,
    }).session(session)
    if (!user || (user.temporaryUntil && user.temporaryUntil.getTime() <= Date.now()))
      fail(409, 'Select a verified, active account before generating a code.')
    const grant = await createAccessCode(user, session)
    await Audit.create([{ user: actor._id, action: 'account.access-code.create', target: id }], {
      session,
    })
    return grant
  })
  res.set('Cache-Control', 'no-store')
  ok(res, result)
})

services.patch('/admin/users/:id', async (req, res) => {
  const { actor } = res.locals
  const id = managedAccountId(req.params.id, res.locals)
  const { password: replacement, ...updates } = accountUpdate.parse(req.body)
  if (
    actor.role !== 'admin' &&
    (replacement !== undefined || updates.email !== undefined || updates.verified !== undefined)
  )
    fail(403, 'Only administrators can change account credentials or verification.')
  const nextPassword = replacement === undefined ? undefined : await hashPassword(replacement)

  await db.connection.transaction(async (session) => {
    const user = await User.findOne({ _id: id, role: 'user' }).session(session)
    if (!user) fail(403, 'Only ordinary accounts can be edited here.')
    const previousEmail = user.email
    const emailChanged = updates.email !== undefined && user.email !== updates.email
    const verified = updates.verified ?? (emailChanged ? false : user.verified)
    const revoke =
      emailChanged ||
      nextPassword !== undefined ||
      user.verified !== verified ||
      (updates.suspended !== undefined && user.suspended !== updates.suspended)

    user.set({ ...updates, verified })
    if (emailChanged) user.pendingEmail = undefined
    if (nextPassword !== undefined) user.password = nextPassword
    if (!user.isModified()) return
    if (revoke) user.authVersion = (user.authVersion || 0) + 1

    await user.save({ session })
    if (revoke) {
      await Session.deleteMany({ user: user._id }).session(session)
      await Code.deleteMany({
        $or: [{ email: previousEmail }, { purpose: 'change-' + user.id }],
      }).session(session)
    }
    const action =
      Object.keys(updates).length === 1 &&
      updates.suspended !== undefined &&
      nextPassword === undefined
        ? 'account.status'
        : 'account.edit'
    await Audit.create([{ user: actor._id, action, target: user.id }], { session })
  })
  ok(res)
})
services.delete('/admin/users/:id', async (req, res) => {
  const id = managedAccountId(req.params.id, res.locals)
  const { actor } = res.locals
  if (actor.role !== 'admin') fail(403, 'Administrator access required.')
  const confirmation = email.parse(req.body.email)
  await db.connection.transaction(async (session) => {
    const user = await User.findOne({ _id: id, role: 'user' }).session(session)
    if (!user) fail(404, 'User account unavailable.')
    if (confirmation !== user.email) fail(400, 'Enter the account email to confirm deletion.')
    await deleteOrdinaryAccount(user, session)
    await Audit.create([{ user: actor._id, action: 'account.delete', target: id }], { session })
  })
  ok(res)
})

services.delete('/admin/users/:id/sessions', async (req, res) => {
  const id = managedAccountId(req.params.id, res.locals)
  const { actor } = res.locals
  if (actor.role !== 'admin') fail(403, 'Administrator access required.')
  await db.connection.transaction(async (session) => {
    const result = await User.updateOne(
      { _id: id, role: 'user' },
      { $inc: { authVersion: 1 } },
      { session },
    )
    if (!result.matchedCount) fail(404, 'User account unavailable.')
    await Session.deleteMany({ user: id }, { session })
    await Audit.create([{ user: actor._id, action: 'account.sessions.revoke', target: id }], {
      session,
    })
  })
  ok(res, 'All active sessions revoked.')
})

const accountMail = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('verify') }),
  z.strictObject({ action: z.literal('reset') }),
  z.strictObject({
    action: z.literal('message'),
    subject: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^[^\r\n]+$/),
    message: z.string().trim().min(1).max(4000),
  }),
])

services.post('/admin/users/:id/email', limit('admin-account-email', 10), async (req, res) => {
  const id = managedAccountId(req.params.id, res.locals)
  const { actor } = res.locals
  if (actor.role !== 'admin') fail(403, 'Administrator access required.')
  const body = accountMail.parse(req.body)
  const user = await User.findOne({ _id: id, role: 'user' }).select(
    'email verified suspended temporaryUntil',
  )
  if (!user) fail(404, 'User account unavailable.')
  if (body.action === 'message') {
    await mail(user.email, body.subject, body.message, 'admin-message')
  } else {
    if (user.suspended) fail(409, 'Reactivate this account before sending a sign-in email.')
    if (body.action === 'verify' && user.verified) fail(409, 'This email is already verified.')
    if (body.action === 'reset' && user.temporaryUntil)
      fail(409, 'Temporary accounts sign in using access codes.')
    if (body.action === 'reset' && !user.verified)
      fail(409, 'Verify this email before sending a reset link.')
    if (!(await issue(user.email, body.action)))
      fail(429, 'A code was sent recently. Wait a minute before retrying.')
  }
  await record(actor._id, 'account.email.' + body.action, id)
  ok(res, 'Email accepted for delivery.')
})

services.get('/admin/subscribers', async (_req, res) =>
  ok(res, await Subscriber.find().select('email active createdAt').limit(200)),
)
const activityPage = z.coerce.number().int().min(1).max(1000).optional()
const activitySearch = z.string().trim().max(80).optional()
const literalSearch = (value: string) =>
  new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
const activityLimit = 25

services.get('/admin/audit', async (req, res) => {
  const { page, q } = z.object({ page: activityPage, q: activitySearch }).parse(req.query)
  const query = Audit.find(q ? { action: literalSearch(q) } : {}).sort({ createdAt: -1, _id: -1 })
  if (page === undefined) return ok(res, await query.limit(100))
  const rows = await query.skip((page - 1) * activityLimit).limit(activityLimit + 1)
  ok(res, { items: rows.slice(0, activityLimit), more: rows.length > activityLimit })
})
services.get('/admin/email-logs', async (req, res) => {
  const { page, q, status } = z
    .object({
      page: activityPage,
      q: activitySearch,
      status: z.enum(['accepted', 'failed', 'unknown']).optional(),
    })
    .parse(req.query)
  const query = MailLog.find({
    ...(q && { kind: literalSearch(q) }),
    ...(status && { status }),
  }).sort({ createdAt: -1, _id: -1 })
  if (page === undefined) return ok(res, await query.limit(100))
  const rows = await query.skip((page - 1) * activityLimit).limit(activityLimit + 1)
  ok(res, { items: rows.slice(0, activityLimit), more: rows.length > activityLimit })
})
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
