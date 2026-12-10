import { Router } from 'express'
import { createHash } from 'node:crypto'
import * as argon from 'argon2'
import { z } from 'zod'
import { fail, ok, identity, origins, seal, open, token, prod, record } from '../middleware/core.js'
import { User } from '../models/models.js'
import { signIn } from '../controllers/sign-in.js'

export const githubAuth = Router()
const flowCookie = prod ? '__Host-shefin-github' : 'shefin_github'
const cookieOptions = { httpOnly: true, secure: prod, sameSite: 'lax' as const, path: '/' }
const callback = origins.auth + '/github/callback'
const enabled = () =>
  Boolean(process.env.GITHUB_OAUTH_CLIENT_ID && process.env.GITHUB_OAUTH_CLIENT_SECRET)
githubAuth.get('/status', async (_req, res) => ok(res, { enabled: enabled() }))
githubAuth.post('/start', async (req, res) => {
  if (!enabled()) fail(503, 'GitHub sign-in is unavailable.')
  const v = z
    .object({ link: z.boolean().default(false), password: z.string().max(128).optional() })
    .parse(req.body)
  let owner = ''
  if (v.link) {
    const { user } = await identity(req)
    if (!v.password || !(await argon.verify(user.password, v.password)))
      fail(403, 'Confirm your current password.')
    owner = user.id
  }
  const state = token(),
    verifier = token()
  res.cookie(
    flowCookie,
    seal(JSON.stringify({ state, verifier, owner, expires: Date.now() + 600000 })),
    { ...cookieOptions, maxAge: 600000 },
  )
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_OAUTH_CLIENT_ID!,
    redirect_uri: callback,
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  })
  ok(res, 'https://github.com/login/oauth/authorize?' + params)
})
githubAuth.post('/complete', async (req, res) => {
  if (!enabled()) fail(503, 'GitHub sign-in is unavailable.')
  const v = z
    .object({
      state: z.string().max(200),
      authorizationCode: z.string().min(1).max(512),
      code: z.string().max(16).optional(),
    })
    .parse(req.body)
  let flow: { state: string; expires: number; owner: string; verifier: string }
  try {
    flow = JSON.parse(open(req.cookies[flowCookie]))
  } catch {
    fail(400, 'Restart GitHub sign-in.')
  }
  if (flow.state !== v.state || flow.expires < Date.now()) fail(400, 'Restart GitHub sign-in.')
  res.clearCookie(flowCookie, cookieOptions)
  if (flow.owner && (await identity(req)).user.id !== flow.owner)
    fail(403, 'Account changed. Restart linking.')
  const exchange = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: new URLSearchParams({
      client_id: process.env.GITHUB_OAUTH_CLIENT_ID!,
      client_secret: process.env.GITHUB_OAUTH_CLIENT_SECRET!,
      code: v.authorizationCode,
      code_verifier: flow.verifier,
      redirect_uri: callback,
    }),
    signal: AbortSignal.timeout(10000),
  })
  const credentials = exchange.ok && (await exchange.json())
  if (!credentials?.access_token) fail(401, 'GitHub authorization expired or was declined.')
  const profile = await fetch('https://api.github.com/user', {
    headers: { Authorization: 'Bearer ' + credentials.access_token, 'User-Agent': 'shefin-web' },
    signal: AbortSignal.timeout(10000),
  })
  const github = profile.ok && (await profile.json())
  if (!Number.isSafeInteger(github?.id) || github.id <= 0) fail(401, 'GitHub identity unavailable.')
  const githubId = String(github.id)
  if (flow.owner) {
    try {
      await User.updateOne({ _id: flow.owner }, { $set: { githubId } })
    } catch (e) {
      if ((e as { code: number }).code === 11000) fail(409, 'GitHub identity already linked.')
      throw e
    }
    await record(flow.owner, 'account.github.link')
    return ok(res, { linked: true })
  }
  const user = await User.findOne({ githubId, verified: true, suspended: false })
  if (!user) fail(401, 'Link GitHub from account security before signing in.')
  await signIn(req, res, user, v.code)
})
githubAuth.delete('/link', async (req, res) => {
  const { user } = await identity(req)
  if (!(await argon.verify(user.password, z.string().max(128).parse(req.body.password))))
    fail(403, 'Confirm your current password.')
  await User.updateOne({ _id: user._id }, { $unset: { githubId: 1 } })
  await record(user._id, 'account.github.unlink')
  ok(res)
})
