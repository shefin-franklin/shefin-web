import { rateStore } from './rate-store.js'
import { grants, requirement } from './access.js'
import { randomBytes, createHmac, createCipheriv, createDecipheriv, createHash } from 'node:crypto'
import type { Request, Response, NextFunction } from 'express'
import { rateLimit } from 'express-rate-limit'
import { Audit, Session, User, Quota, MailLog, Application, Content } from './models.js'
import { template } from '../../../packages/email-templates/src/index.js'
export const mfaEnabled = () => process.env.MFA_ENABLED !== 'false'
export const prod = process.env.NODE_ENV === 'production'
export const sites = ['portfolio', 'blog', 'auth', 'admin'] as const
export const origins = Object.fromEntries(
  sites.map((s, i) => [
    s,
    new URL(
      process.env[s.toUpperCase() + '_URL'] ||
        (prod
          ? 'https://' + (s === 'portfolio' ? 'www' : s) + '.shefin.dev'
          : 'http://localhost:' + String(5173 + i)),
    ).origin,
  ]),
)
export const cookie = prod ? '__Host-shefin' : 'shefin_session'
export function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status })
}
export const token = () => randomBytes(32).toString('base64url')
export const digest = (value: string, key = 'SESSION_SECRET') =>
  createHmac('sha256', process.env[key]!).update(value).digest('hex')
function encKey() {
  return createHash('sha256').update(process.env.SESSION_SECRET!).digest()
}
export function seal(s: string) {
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', encKey(), iv)
  return [iv, Buffer.concat([c.update(s, 'utf8'), c.final()]), c.getAuthTag()]
    .map((x) => x.toString('base64url'))
    .join('.')
}
export function open(s: string) {
  const [iv, buf, tag] = s.split('.').map((x) => Buffer.from(x, 'base64url'))
  const d = createDecipheriv('aes-256-gcm', encKey(), iv)
  d.setAuthTag(tag)
  return Buffer.concat([d.update(buf), d.final()]).toString()
}
export const ok = (res: Response, data: unknown = null) => res.json({ success: true, data })
export const limit = (scope: string, max: number, windowMs = 600000) =>
  rateLimit({
    windowMs,
    limit: max,
    store: rateStore(scope),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: 'RATE_LIMIT', message: 'Too many requests. Please try again later.' },
    },
  })
export async function trusted(origin: string) {
  return (
    Object.values(origins).includes(origin) ||
    Boolean(await Application.exists({ origin, enabled: true, maintenance: { $ne: true } }))
  )
}
export async function identity(req: Request) {
  const raw = req.cookies[cookie]
  if (typeof raw !== 'string') fail(401, 'Sign in to continue.')
  const now = new Date()
  const session = await Session.findOneAndUpdate(
    { digest: digest(raw), expires: { $gt: now }, idle: { $gt: now } },
    { $set: { idle: new Date(Date.now() + 3600000) } },
    { returnDocument: 'after' },
  )
  if (!session) fail(401, 'Your session expired. Sign in again.')
  const user = await User.findOne({ _id: session.user, suspended: false, verified: true })
  if (!user || (user.authVersion || 0) !== (session.authVersion || 0))
    fail(401, 'Sign in to continue.')
  return { user, session }
}
export function admin(req: Request, res: Response, next: NextFunction) {
  void (async () => {
    if (req.get('origin') !== origins.admin) fail(403, 'Admin application required.')
    const { user, session } = await identity(req)
    const allowed = await grants(user.role)
    if (mfaEnabled() && !session.mfa) fail(403, 'Privileged access and MFA required.')
    if (!allowed.includes(requirement(req.path))) {
      const parts = req.path.split('/').filter(Boolean)
      const [module, kind, id, action] = parts
      const author = module === 'content' && kind === 'posts'
      if (!author || !allowed.some((p) => p === 'blog:create' || p === 'blog:update-own'))
        fail(403, 'Permission required.')
      if (
        id === 'bulk' ||
        (req.method === 'DELETE' && id !== 'working') ||
        (req.method === 'POST' && !id && !allowed.includes('blog:create')) ||
        (req.method === 'PUT' && !allowed.includes('blog:update-own'))
      )
        fail(403, 'Author permission denied.')
      const owned = id === 'working' ? action : id
      if (
        owned &&
        owned !== 'new' &&
        (!/^[a-f0-9]{24}$/.test(owned) ||
          !(await Content.exists({
            _id: owned,
            owner: user._id,
            kind: 'posts',
            status: { $in: ['draft', 'review'] },
          })))
      )
        fail(403, 'Only your own drafts are accessible.')
      if (
        id !== 'working' &&
        ['POST', 'PUT'].includes(req.method) &&
        req.body?.status &&
        !['draft', 'review'].includes(req.body.status)
      )
        fail(403, 'Publication requires an editor.')
      res.locals.ownerFilter = { owner: user._id, status: { $in: ['draft', 'review'] } }
    }
    res.locals.actor = user
    res.locals.session = session
    next()
  })().catch(next)
}
export const record = (id: unknown, action: string, target = '') =>
  Audit.create({ user: String(id), action, target })
export async function reserve(key: string, max: number, expires: Date) {
  if (!Number.isSafeInteger(max) || max < 1) fail(503, 'Usage limit reached.')
  try {
    await Quota.findOneAndUpdate(
      { _id: key, count: { $lt: max } },
      { $inc: { count: 1 }, $setOnInsert: { expires } },
      { upsert: true },
    )
  } catch (e) {
    if ((e as { code: number }).code === 11000) fail(429, 'Usage limit reached. Try again later.')
    throw e
  }
}
export async function mail(to: string, subject: string, body: string, kind = 'account') {
  const env = process.env
  if (!env.MAILTRAP_API_TOKEN || !env.MAIL_FROM_ADDRESS)
    fail(503, 'Email delivery needs configuration.')
  const date = new Date().toISOString()
  for (const [period, n] of [
    [date.slice(0, 10), Number(env.EMAIL_DAILY_LIMIT || 40)],
    [date.slice(0, 7), Number(env.EMAIL_MONTHLY_LIMIT || 900)],
  ] as const) {
    await reserve(
      'mail:' + period + (kind === 'account' ? ':account' : ':other'),
      Math.floor(n * (kind === 'account' ? 0.75 : 0.25)),
      new Date(Date.now() + 32 * 86400000),
    )
  }
  const sandbox = env.EMAIL_MODE !== 'production',
    bulk = kind === 'publication' && !sandbox
  if (bulk && !env.MAILTRAP_BULK_API_TOKEN) fail(503, 'Configure the newsletter sending stream.')
  const url = sandbox
    ? 'https://sandbox.api.mailtrap.io/api/send/' + encodeURIComponent(env.MAILTRAP_INBOX_ID || '')
    : bulk
      ? 'https://bulk.api.mailtrap.io/api/send'
      : 'https://send.api.mailtrap.io/api/send'
  const result = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: 'Bearer ' + (bulk ? env.MAILTRAP_BULK_API_TOKEN : env.MAILTRAP_API_TOKEN),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: { email: env.MAIL_FROM_ADDRESS, name: env.MAIL_FROM_NAME || 'Shefin.dev' },
      to: [{ email: to }],
      ...template(subject, body),
    }),
  }).catch(async () => {
    await MailLog.create({ kind, status: 'unknown' })
    throw Object.assign(Error('Email delivery outcome unknown.'), {
      status: 503,
      deliveryUnknown: true,
    })
  })
  await MailLog.create({
    kind,
    status: result.ok ? 'accepted' : 'failed',
    providerStatus: result.status,
  })
  if (!result.ok)
    throw Object.assign(Error('Email delivery is temporarily unavailable.'), {
      status: 503,
      deliveryRejected: result.status >= 400 && result.status < 500,
    })
}
