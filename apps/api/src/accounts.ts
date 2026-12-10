import { Router } from 'express'
import { z } from 'zod'
import * as argon from 'argon2'
import { Secret, TOTP } from 'otpauth'
import {
  User,
  Session,
  Notification,
  Code,
  Role,
  Assignment,
  Application,
  Audit,
  db,
} from './models.js'
import {
  identity,
  fail,
  ok,
  mfaEnabled,
  origins,
  seal,
  open,
  digest,
  token,
  record,
  mail,
  limit,
} from './core.js'
import { issue, consume } from './auth.js'
import { email } from '../../../packages/validation/src/index.js'
import { permissions } from './access.js'
export const accounts = Router()
accounts.use(
  '/account',
  (req, _res, next) =>
    req.get('origin') === origins.auth
      ? next()
      : next(Object.assign(Error('Identity application required.'), { status: 403 })),
  limit('account', 25),
)
async function confirmed(req: import('express').Request) {
  const id = await identity(req)
  if (!(await argon.verify(id.user.password, z.string().max(128).parse(req.body.password))))
    fail(403, 'Check your current password.')
  return id
}
accounts.post('/account/mfa/enroll', async (req, res) => {
  const { user } = await confirmed(req)
  if (user.totp) fail(409, 'MFA is already active.')
  const secret = new Secret({ size: 20 })
  user.pendingTotp = seal(secret.base32)
  user.pendingTotpUntil = new Date(Date.now() + 600000)
  await user.save()
  ok(res, new TOTP({ issuer: 'Shefin.dev', label: user.email, secret }).toString())
})
accounts.post('/account/mfa/confirm', async (req, res) => {
  const { user } = await confirmed(req)
  if (!user.pendingTotp || !user.pendingTotpUntil || user.pendingTotpUntil.getTime() < Date.now())
    fail(400, 'Start enrollment again.')
  const totp = new TOTP({ secret: Secret.fromBase32(open(user.pendingTotp)) })
  if (totp.validate({ token: z.string().length(6).parse(req.body.code), window: 1 }) === null)
    fail(400, 'Invalid authenticator code.')
  const codes = Array.from({ length: 8 }, () => token().slice(0, 16))
  const changed = await User.updateOne(
    { _id: user._id, pendingTotp: user.pendingTotp, totp: null },
    {
      $set: { totp: user.pendingTotp, recovery: codes.map((c) => digest(c)) },
      $inc: { authVersion: 1 },
      $unset: { pendingTotp: 1, pendingTotpUntil: 1 },
    },
  )
  if (!changed.modifiedCount) fail(409, 'Enrollment changed.')
  await Session.deleteMany({ user: user._id })
  await record(user._id, 'mfa.enrolled')
  ok(res, codes)
})
accounts.post('/account/email/request', async (req, res) => {
  const { user } = await confirmed(req)
  const address = email.parse(req.body.email)
  if (address !== user.email && !(await User.exists({ email: address }))) {
    await User.updateOne({ _id: user._id }, { pendingEmail: address })
    await issue(address, 'change-' + user.id)
  }
  ok(res, 'If eligible, the new address will receive a code.')
})
accounts.post('/account/email/confirm', async (req, res) => {
  const { user } = await confirmed(req)
  if (!user.pendingEmail) fail(400, 'Start email verification again.')
  await consume(
    user.pendingEmail,
    'change-' + user.id,
    z
      .string()
      .regex(/^\d{6}$/)
      .parse(req.body.code),
  )
  const old = user.email
  await db.connection.transaction(async (session) => {
    const r = await User.updateOne(
      { _id: user._id, pendingEmail: user.pendingEmail },
      { $set: { email: user.pendingEmail }, $inc: { authVersion: 1 }, $unset: { pendingEmail: 1 } },
      { session },
    )
    if (!r.modifiedCount) fail(409, 'The pending address changed.')
    await Session.deleteMany({ user: user._id }, { session })
    await Code.deleteMany({ email: old }, { session })
  })
  await mail(old, 'Account email changed', 'The email address on your account was changed.').catch(
    () => {},
  )
  ok(res, 'Email changed. Sign in again.')
})
accounts.get('/account/activity', async (req, res) => {
  const { user } = await identity(req)
  ok(
    res,
    await Audit.find({ user: user._id })
      .select('action createdAt')
      .sort({ createdAt: -1 })
      .limit(40),
  )
})
accounts.get('/apps/:slug/me', async (req, res) => {
  const { user } = await identity(req),
    app = await Application.findOne({
      slug: req.params.slug,
      origin: req.get('origin'),
      enabled: true,
      maintenance: { $ne: true },
    })
  if (!app) fail(403, 'Application origin mismatch.')
  const assignment = await Assignment.findOne({ user: user._id, app: app.slug })
  if (app.requiredPermissions.some((p) => !assignment?.permissions.includes(p)))
    fail(403, 'Application grants required.')
  ok(res, {
    userId: user.id,
    application: app.slug,
    features: app.features,
    permissions: assignment?.permissions || [],
  })
})
accounts.get('/admin/roles', async (_req, res) => ok(res, await Role.find().limit(100)))
accounts.put('/admin/roles/:slug', async (req, res) => {
  if (
    res.locals.actor.role !== 'admin' ||
    Date.now() - res.locals.session.reauth.getTime() > 300000
  )
    fail(403, 'A recent administrator login is required.')
  const slug = z
      .string()
      .regex(/^custom-[a-z0-9-]{1,40}$/)
      .parse(req.params.slug),
    v = z
      .object({
        name: z.string().min(1).max(80),
        permissions: z.array(z.enum(permissions)).max(20),
      })
      .parse(req.body)
  await Role.updateOne({ slug }, v, { upsert: true })
  await record(res.locals.actor._id, 'role.configure', slug)
  ok(res)
})
accounts.put('/admin/assignments/:id', async (req, res) => {
  if (
    res.locals.actor.role !== 'admin' ||
    Date.now() - res.locals.session.reauth.getTime() > 300000
  )
    fail(403, 'A recent administrator login is required.')
  const v = z
    .object({
      app: z.string().max(60),
      role: z.string().max(80).optional(),
      permissions: z
        .array(z.string().regex(/^[a-z][a-z0-9-]*:[a-z-]+$/))
        .max(30)
        .default([]),
    })
    .parse(req.body)
  const target = await User.findOne({ _id: req.params.id, verified: true })
  if (!target || target.role === 'admin') fail(403, 'Bootstrap administrators are managed offline.')
  if (v.app === 'global') {
    if (
      !v.role ||
      (!['user', 'editor', 'moderator', 'author'].includes(v.role) &&
        !(await Role.exists({ slug: v.role })))
    )
      fail(400, 'Unknown role.')
    if (mfaEnabled() && v.role !== 'user' && !target.totp)
      fail(400, 'Enroll the account in TOTP first.')
    await User.updateOne(
      { _id: target._id, role: { $ne: 'admin' } },
      { $set: { role: v.role }, $inc: { authVersion: 1 } },
    )
  } else {
    if (
      !(await Application.exists({ slug: v.app, enabled: true })) ||
      v.permissions.some((p) => !p.startsWith(v.app + ':'))
    )
      fail(400, 'Invalid application scope.')
    await Assignment.updateOne(
      { app: v.app, user: target._id },
      { permissions: v.permissions },
      { upsert: true },
    )
  }
  await Session.deleteMany({ user: target._id })
  await record(res.locals.actor._id, 'role.assign', target.id)
  ok(res)
})
accounts.get('/admin/sessions', async (_req, res) =>
  ok(
    res,
    await Session.find({ expires: { $gt: new Date() }, idle: { $gt: new Date() } })
      .select('user agent expires mfa')
      .limit(100),
  ),
)
accounts.delete('/admin/sessions/:id', async (req, res) => {
  await Session.deleteOne({ _id: req.params.id })
  await record(res.locals.actor._id, 'session.revoke', req.params.id)
  ok(res)
})
export async function securityEvent(user: InstanceType<typeof User>, message: string) {
  await Notification.create({
    user: user._id,
    app: 'auth',
    category: 'security',
    message,
    url: origins.auth + '/account/security',
    expires: new Date(Date.now() + 90 * 86400000),
  })
}
