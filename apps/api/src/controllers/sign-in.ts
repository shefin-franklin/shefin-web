import { issueSessionToken } from '../services/session-token.js'
import { systemMail } from '../services/jobs.js'
import { securityEvent } from '../services/security-event.js'
import { type Request, type Response } from 'express'
import { TOTP, Secret } from 'otpauth'
import { User, Session } from '../models/models.js'
import {
  mfaEnabled,
  origins,
  cookie,
  prod,
  digest,
  fail,
  ok,
  open,
  record,
} from '../middleware/core.js'
export const publicUser = (u: InstanceType<typeof User>, mfa = false) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  username: u.username,
  avatar: u.avatar,
  githubLinked: Boolean(u.githubId),
  role: u.role,
  newsletter: u.newsletter,
  mfaEnabled: mfaEnabled(),
  mfaEnrolled: Boolean(u.totp),
  mfa,
})
export async function signIn(
  req: Request,
  res: Response,
  user: InstanceType<typeof User>,
  code?: string,
  viaAccessCode = false,
) {
  if (user.temporaryUntil && (!viaAccessCode || user.temporaryUntil.getTime() <= Date.now()))
    fail(401, 'Temporary accounts require a current access code.')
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
  const now = Date.now()
  const expires = new Date(Math.min(now + 7 * 86400000, user.temporaryUntil?.getTime() ?? Infinity))
  const ms = expires.getTime() - now
  const raw = await issueSessionToken(user.id, expires)
  await Session.create({
    user: user._id,
    digest: digest(raw),
    authVersion: user.authVersion,
    expires,
    idle: expires,
    agent: req.get('user-agent')?.slice(0, 160),
    mfa,
    reauth: new Date(),
  })
  res.cookie(cookie, raw, {
    httpOnly: true,
    secure: prod,
    sameSite: 'lax',
    path: '/',
    maxAge: ms,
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
