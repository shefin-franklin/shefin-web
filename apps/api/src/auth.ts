import { systemMail } from './jobs.js'
import { securityEvent } from './accounts.js'
import { githubAuth } from './github-auth.js'
import { Router, type Request, type Response } from 'express'
import { randomInt } from 'node:crypto'
import * as argon from 'argon2'
import { TOTP, Secret } from 'otpauth'
import { z } from 'zod'
import { email, password } from '../../../packages/validation/src/index.js'
import { Code, User, Session, Interaction, Application, Comment, db } from './models.js'
import {
  mfaEnabled,
  origins,
  cookie,
  prod,
  token,
  digest,
  fail,
  identity,
  ok,
  mail,
  limit,
  open,
  record,
  reserve,
} from './core.js'
export const auth = Router()
const opts = { type: argon.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }
const dummy = argon.hash('non-account password comparison', opts)
const publicUser = (u: InstanceType<typeof User>, mfa = false) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  username: u.username,
  avatar: u.avatar,
  githubLinked: Boolean(u.githubId),
  role: u.role,
  newsletter: u.newsletter,
  mfaEnabled: mfaEnabled(),
  mfa,
})
const generic = 'If eligible, your account will receive an email.'
export async function issue(address: string, purpose: string) {
  await reserve(
    'otp:' + digest(address) + ':' + new Date().toISOString().slice(0, 10),
    Number(process.env.OTP_DAILY_LIMIT || 20),
    new Date(Date.now() + 172800000),
  )
  const otp = String(randomInt(1000000)).padStart(6, '0'),
    now = Date.now(),
    hash = digest(address + '|' + purpose + '|' + otp, 'OTP_HASH_SECRET')
  try {
    await Code.findOneAndUpdate(
      { email: address, purpose, lastSent: { $lte: new Date(now - 60000) } },
      {
        $set: {
          digest: hash,
          lastSent: new Date(now),
          expires: new Date(now + Number(process.env.OTP_TTL_SECONDS || 300) * 1000),
          attempts: 0,
        },
      },
      { upsert: true },
    )
  } catch (e) {
    if ((e as { code: number }).code === 11000) return
    throw e
  }
  try {
    await mail(
      address,
      purpose === 'verify'
        ? 'Verify your email'
        : purpose === 'login'
          ? 'Your sign-in code'
          : 'Reset your password',
      'Your verification code is ' +
        otp +
        '. It expires in ' +
        Math.ceil(Number(process.env.OTP_TTL_SECONDS || 300) / 60) +
        ' minutes.',
    )
  } catch (error) {
    if ((error as { deliveryRejected?: boolean }).deliveryRejected)
      await Code.deleteOne({ email: address, purpose, digest: hash, lastSent: new Date(now) })
    throw error
  }
}
export async function consume(address: string, purpose: string, otp: string) {
  const filter = { email: address, purpose, attempts: { $lt: 5 }, expires: { $gt: new Date() } },
    hash = digest(address + '|' + purpose + '|' + otp, 'OTP_HASH_SECRET')
  const valid = await Code.findOneAndDelete({ ...filter, digest: hash })
  if (!valid) {
    await Code.updateOne({ ...filter, digest: { $ne: hash } }, { $inc: { attempts: 1 } })
    fail(400, 'Invalid or expired code.')
  }
}
auth.get('/me', async (req, res) => {
  const { user, session } = await identity(req)
  ok(res, publicUser(user, Boolean(session.mfa)))
})
auth.use((req, _res, next) =>
  req.get('origin') === origins.auth
    ? next()
    : next(Object.assign(new Error('Use the identity application.'), { status: 403 })),
)
auth.use(limit('auth', 60))
auth.post('/register', limit('register', 8), async (req, res) => {
  const v = z.object({ name: z.string().trim().min(1).max(100), email, password }).parse(req.body)
  const hashed = await argon.hash(v.password, opts)
  try {
    await User.create({ ...v, password: hashed })
    await issue(v.email, 'verify')
  } catch (e) {
    if ((e as { code: number }).code !== 11000) throw e
  }
  ok(res, generic)
})
for (const [route, purpose] of [
  ['resend', 'verify'],
  ['forgot-password', 'reset'],
  ['email-login', 'login'],
])
  auth.post('/' + route, limit(route, 10), async (req, res) => {
    const address = email.parse(req.body.email)
    if (await User.exists({ email: address, suspended: false, verified: purpose !== 'verify' }))
      await issue(address, purpose)
    ok(res, generic)
  })
auth.post('/verify-email', async (req, res) => {
  const v = z.object({ email, code: z.string().regex(/^\d{6}$/) }).parse(req.body)
  await consume(v.email, 'verify', v.code)
  const u = await User.findOneAndUpdate({ email: v.email }, { verified: true })
  if (u)
    await systemMail(
      'welcome:' + u.id,
      u.email,
      'Welcome to Shefin.dev',
      'Your email address is verified. You can now sign in.',
      'welcome',
    )
  ok(res, 'Email verified.')
})
auth.post('/reset-password', async (req, res) => {
  const v = z.object({ email, code: z.string().regex(/^\d{6}$/), password }).parse(req.body)
  const hash = await argon.hash(v.password, opts)
  await consume(v.email, 'reset', v.code)
  const u = await User.findOneAndUpdate(
    { email: v.email, verified: true },
    { $set: { password: hash }, $inc: { authVersion: 1 } },
  )
  if (u) {
    await Session.deleteMany({ user: u._id })
    await systemMail(
      'reset:' + token(),
      u.email,
      'Password changed',
      'Your Shefin.dev password was reset.',
      'password',
    )
  }
  ok(res, 'Password updated.')
})
auth.post('/login', limit('password-login', 20), async (req, res) => {
  const v = z
    .object({
      email,
      password: z.string().max(128),
      code: z
        .string()
        .regex(/^\d{6}$|^[a-zA-Z0-9_-]{16}$/)
        .optional(),
      remember: z.boolean().default(false),
    })
    .parse(req.body)
  const user = await User.findOne({ email: v.email })
  const valid = await argon.verify(user?.password || (await dummy), v.password)
  if (!user || !valid || !user.verified || user.suspended)
    fail(401, 'Check your credentials and email verification.')
  await signIn(req, res, user, v.code, v.remember)
})
auth.post('/email-login/confirm', limit('email-confirm', 20), async (req, res) => {
  const v = z
    .object({
      email,
      otp: z.string().regex(/^\d{6}$/),
      code: z.string().max(16).optional(),
      remember: z.boolean().default(false),
    })
    .parse(req.body)
  await consume(v.email, 'login', v.otp)
  const user = await User.findOne({ email: v.email, verified: true, suspended: false })
  if (!user) fail(401, 'Sign-in unavailable.')
  await signIn(req, res, user, v.code, v.remember)
})
auth.use('/github', githubAuth)
export async function signIn(
  req: Request,
  res: Response,
  user: InstanceType<typeof User>,
  code?: string,
  remember = false,
) {
  let mfa = false
  if (mfaEnabled() && (user.role !== 'user' || user.totp)) {
    if (!user.totp || !code) fail(401, 'An authenticator code is required.')
    if (code.length === 16) {
      const result = await User.updateOne(
        { _id: user._id, recovery: digest(code) },
        { $pull: { recovery: digest(code) } },
      )
      if (!result.modifiedCount) fail(401, 'Invalid recovery code.')
    } else {
      const totp = new TOTP({ secret: Secret.fromBase32(open(user.totp)) })
      const now = Date.now(),
        delta = totp.validate({ token: code, timestamp: now, window: 1 })
      if (delta === null) fail(401, 'Invalid authenticator code.')
      const step = Math.floor(now / 30000) + delta
      const claimed = await User.updateOne(
        { _id: user._id, $or: [{ lastStep: { $exists: false } }, { lastStep: { $lt: step } }] },
        { $set: { lastStep: step } },
      )
      if (!claimed.modifiedCount) fail(401, 'Use a new authenticator code.')
    }
    mfa = true
  }
  const raw = token(),
    ms = (remember ? 30 : 1) * 86400000
  await Session.create({
    user: user._id,
    digest: digest(raw),
    authVersion: user.authVersion,
    expires: new Date(Date.now() + ms),
    idle: new Date(Date.now() + 3600000),
    agent: req.get('user-agent')?.slice(0, 160),
    mfa,
    reauth: new Date(),
  })
  res.cookie(cookie, raw, {
    httpOnly: true,
    secure: prod,
    sameSite: 'lax',
    path: '/',
    ...(remember ? { maxAge: ms } : {}),
  })
  await record(user._id, 'account.login')
  await securityEvent(user, 'A new session signed in to your account.')
  await systemMail(
    'login:' + digest(raw),
    user.email,
    'New sign-in',
    'A new session signed in. Review your sessions at ' + origins.auth + '/account/sessions.',
    'login',
  )
  ok(res, publicUser(user, mfa))
}
auth.post('/logout', async (req, res) => {
  if (req.cookies[cookie]) await Session.deleteOne({ digest: digest(req.cookies[cookie]) })
  res.clearCookie(cookie, { path: '/', secure: prod, httpOnly: true, sameSite: 'lax' })
  ok(res)
})
auth.get('/sessions', async (req, res) => {
  const { user } = await identity(req)
  ok(
    res,
    await Session.find({ user: user._id, expires: { $gt: new Date() }, idle: { $gt: new Date() } })
      .select('agent createdAt expires')
      .limit(100),
  )
})
auth.delete('/sessions/:id', async (req, res) => {
  const { user } = await identity(req)
  await Session.deleteMany({
    user: user._id,
    ...(req.params.id === 'all' ? {} : { _id: req.params.id }),
  })
  ok(res)
})
auth.patch('/profile', async (req, res) => {
  const { user } = await identity(req)
  user.set(
    z
      .object({
        name: z.string().min(1).max(100),
        username: z.string().max(60),
        newsletter: z.boolean(),
      })
      .partial()
      .strict()
      .parse(req.body),
  )
  await user.save()
  ok(res, publicUser(user))
})
auth.post('/password', async (req, res) => {
  const { user } = await identity(req)
  const v = z.object({ current: z.string().max(128), password }).parse(req.body)
  if (!(await argon.verify(user.password, v.current))) fail(403, 'Check your password.')
  await User.updateOne(
    { _id: user._id, password: user.password },
    { $set: { password: await argon.hash(v.password, opts) }, $inc: { authVersion: 1 } },
  )
  await Session.deleteMany({ user: user._id })
  ok(res)
})
auth.get('/apps', async (req, res) => {
  await identity(req)
  ok(res, [
    ...Object.entries(origins)
      .filter(([k]) => k !== 'admin')
      .map(([name, origin]) => ({ name, origin })),
    ...(await Application.find(
      { enabled: true, visible: { $ne: false }, maintenance: { $ne: true } },
      'name origin',
    )),
  ])
})
auth.get('/export', async (req, res) => {
  const { user } = await identity(req)
  ok(res, {
    profile: publicUser(user),
    followedCategories: user.followedCategories,
    interactions: await Interaction.find({ user: user._id }),
    comments: await Comment.find({ user: user._id }),
  })
})
auth.delete('/account', async (req, res) => {
  const { user } = await identity(req)
  if (user.role !== 'user') fail(403, 'Remove privileged assignments first.')
  if (!(await argon.verify(user.password, z.string().max(128).parse(req.body.password))))
    fail(403, 'Check your password.')
  await db.connection.transaction(async (session) => {
    await Session.deleteMany({ user: user._id }, { session })
    await Interaction.deleteMany({ user: user._id }, { session })
    await Comment.updateMany(
      { user: user._id },
      { $unset: { user: 1 }, $set: { name: 'Deleted account' } },
      { session },
    )
    await Code.deleteMany({ email: user.email }, { session })
    await User.deleteOne({ _id: user._id }, { session })
  })
  ok(res)
})
