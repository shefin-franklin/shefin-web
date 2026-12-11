import { systemMail } from '../services/jobs.js'
import { type Request, type Response } from 'express'
import * as argon from 'argon2'
import { z } from 'zod'
import { email, password } from '../../../../packages/validation/src/index.js'
import { deleteOrdinaryAccount } from '../services/delete-account.js'
import { User, Session, Interaction, Application, Comment, db } from '../models/models.js'
import { origins, cookie, prod, token, digest, fail, identity, ok } from '../middleware/core.js'
import { accessPurpose } from '../services/access-code.js'
import { issue, consume } from '../services/verification-codes.js'
import { signIn, publicUser } from './sign-in.js'
import { hashPassword } from '../utils/password.js'
const dummy = hashPassword('non-account password comparison')
const generic = 'If eligible, your account will receive an email.'
export async function currentUser(req: Request, res: Response) {
  const { user, session } = await identity(req)
  ok(res, publicUser(user, Boolean(session.mfa)))
}

export async function register(req: Request, res: Response) {
  const v = z.object({ name: z.string().trim().min(1).max(100), email, password }).parse(req.body)
  const hashed = await hashPassword(v.password)
  try {
    await User.create({ ...v, password: hashed })
    await issue(v.email, 'verify')
  } catch (e) {
    if ((e as { code: number }).code !== 11000) throw e
  }
  ok(res, generic)
}

export const requestCode = (purpose: string) => async (req: Request, res: Response) => {
  const address = email.parse(req.body.email)
  if (
    await User.exists({
      email: address,
      suspended: false,
      verified: purpose !== 'verify',
      ...(purpose !== 'verify' && { temporaryUntil: null }),
    })
  )
    await issue(address, purpose)
  ok(res, generic)
}

export async function verifyEmail(req: Request, res: Response) {
  const v = z.object({ email, code: z.string().regex(/^\d{6}$/) }).parse(req.body)
  await consume(v.email, 'verify', v.code)
  const user = await User.findOneAndUpdate(
    { email: v.email, verified: false, suspended: false },
    { verified: true },
    { returnDocument: 'after' },
  )
  if (!user) fail(400, 'Email verification is unavailable.')
  await systemMail(
    'welcome:' + user.id,
    user.email,
    'Welcome to Shefin.dev',
    'Your email address is verified.',
    'welcome',
  )
  if (user.role === 'user' && !user.totp && !user.temporaryUntil) {
    await signIn(req, res, user)
    return
  }
  ok(res, 'Email verified.')
}

export async function resetPassword(req: Request, res: Response) {
  const v = z.object({ email, code: z.string().regex(/^\d{6}$/), password }).parse(req.body)
  const hash = await hashPassword(v.password)
  await consume(v.email, 'reset', v.code)
  const u = await User.findOneAndUpdate(
    { email: v.email, verified: true, temporaryUntil: null },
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
}

export async function passwordLogin(req: Request, res: Response) {
  const v = z
    .object({
      email,
      password: z.string().max(128),
      code: z
        .string()
        .regex(/^\d{6}$|^[a-zA-Z0-9_-]{16}$/)
        .optional(),
    })
    .parse(req.body)
  const user = await User.findOne({ email: v.email })
  const valid = await argon.verify(user?.password || (await dummy), v.password)
  if (!user || !valid || !user.verified || user.suspended)
    fail(401, 'Check your credentials and email verification.')
  await signIn(req, res, user, v.code)
}

export async function confirmEmailLogin(req: Request, res: Response) {
  const v = z
    .object({
      email,
      otp: z.string().regex(/^\d{6}$/),
      code: z.string().max(16).optional(),
    })
    .parse(req.body)
  await consume(v.email, 'login', v.otp)
  const user = await User.findOne({ email: v.email, verified: true, suspended: false })
  if (!user) fail(401, 'Sign-in unavailable.')
  await signIn(req, res, user, v.code)
}

export async function accessCodeLogin(req: Request, res: Response) {
  const v = z
    .strictObject({
      email,
      accessCode: z.string().regex(/^[a-zA-Z0-9_-]{24}$/),
      code: z
        .string()
        .regex(/^\d{6}$|^[a-zA-Z0-9_-]{16}$/)
        .optional(),
    })
    .parse(req.body)
  const user = await User.findOne({
    email: v.email,
    role: 'user',
    verified: true,
    suspended: false,
  })
  if (!user || (user.temporaryUntil && user.temporaryUntil.getTime() <= Date.now()))
    fail(400, 'Invalid or expired code.')
  if (user.totp && !v.code) fail(401, 'An authenticator code is required.')
  await consume(v.email, accessPurpose(user), v.accessCode)
  await signIn(req, res, user, v.code, true)
}

export async function logout(req: Request, res: Response) {
  if (req.cookies[cookie]) await Session.deleteOne({ digest: digest(req.cookies[cookie]) })
  res.clearCookie(cookie, { path: '/', secure: prod, httpOnly: true, sameSite: 'lax' })
  ok(res)
}

export async function listSessions(req: Request, res: Response) {
  const { user, session } = await identity(req)
  const now = new Date()
  const others = await Session.find({
    user: user._id,
    _id: { $ne: session._id },
    expires: { $gt: now },
    idle: { $gt: now },
  })
    .select('agent createdAt expires')
    .sort({ createdAt: -1 })
    .limit(99)
  ok(
    res,
    [session, ...others].map(({ _id, agent, createdAt, expires }) => ({
      _id,
      agent,
      createdAt,
      expires,
      current: session._id.equals(_id),
    })),
  )
}

export async function revokeSessions(req: Request, res: Response) {
  const { user } = await identity(req)
  await Session.deleteMany({
    user: user._id,
    ...(req.params.id === 'all' ? {} : { _id: req.params.id }),
  })
  ok(res)
}

export async function updateProfile(req: Request, res: Response) {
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
}

export async function changePassword(req: Request, res: Response) {
  const { user } = await identity(req)
  const v = z.object({ current: z.string().max(128), password }).parse(req.body)
  if (!(await argon.verify(user.password, v.current))) fail(403, 'Check your password.')
  await User.updateOne(
    { _id: user._id, password: user.password },
    { $set: { password: await hashPassword(v.password) }, $inc: { authVersion: 1 } },
  )
  await Session.deleteMany({ user: user._id })
  ok(res)
}

export async function listApplications(req: Request, res: Response) {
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
}

export async function exportAccount(req: Request, res: Response) {
  const { user } = await identity(req)
  ok(res, {
    profile: publicUser(user),
    followedCategories: user.followedCategories,
    interactions: await Interaction.find({ user: user._id }),
    comments: await Comment.find({ user: user._id }),
  })
}

export async function deleteAccount(req: Request, res: Response) {
  const { user } = await identity(req)
  if (user.role !== 'user') fail(403, 'Remove privileged assignments first.')
  if (!(await argon.verify(user.password, z.string().max(128).parse(req.body.password))))
    fail(403, 'Check your password.')
  await db.connection.transaction((session) => deleteOrdinaryAccount(user, session))
  ok(res)
}
