import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { TOTP, Secret } from 'otpauth'
import { Writable } from 'node:stream'
import { cloud } from '../apps/api/src/services/cloud'
import { drain } from '../apps/api/src/services/jobs'
import { Role, Job, WorkingDraft, Audit, Media, Revision } from '../apps/api/src/models/models'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { app } from '../apps/api/src/app'
import {
  db,
  Code,
  User,
  Session,
  Content,
  Application,
  Inbox,
  Subscriber,
  Interaction,
  MailLog,
} from '../apps/api/src/models/models'
import { origins, digest, seal } from '../apps/api/src/middleware/core'
import { consume, issue } from '../apps/api/src/services/verification-codes'
import { slugFor } from '../apps/api/src/routes/content'
import { hashPassword } from '../apps/api/src/utils/password'
const req = request(app),
  addr = 'student@example.invalid',
  pass = 'a long test passphrase',
  mail: string[] = []
let cookie = '',
  root = '',
  entry = '',
  inquiry = '',
  code = ''
function write(
  path: string,
  site = 'auth',
  session = cookie,
  method: 'post' | 'patch' | 'put' | 'delete' = 'post',
) {
  return req[method]('/api/v1' + path)
    .set('Origin', origins[site])
    .set('X-Shefin-Request', '1')
    .set('Cookie', session)
}
function read(path: string, site = 'portfolio', session = cookie) {
  return req
    .get('/api/v1' + path)
    .set('Origin', origins[site])
    .set('Cookie', session)
}
function cookieOf(r: request.Response) {
  return String(r.headers['set-cookie']?.[0]).split(';')[0]
}
beforeAll(async () => {
  const uri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27018/?directConnection=true'
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\//.test(uri))
    throw Error('Tests require an isolated loopback MongoDB instance.')
  await db.connect(uri, {
    dbName: 'shefin_test_' + randomUUID().replaceAll('-', ''),
    serverSelectionTimeoutMS: 4500,
  })
  await Promise.all(Object.values(db.models).map((m) => m.init()))
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, options) => {
      if (String(url).includes('turnstile'))
        return Response.json({
          success: new URLSearchParams(options.body).get('response') === 'test-ok',
        })
      if (!String(url).includes('mailtrap.io')) throw Error('Unexpected provider')
      mail.push(JSON.parse(options.body).text)
      return Response.json({ success: true })
    }),
  )
})
afterAll(async () => {
  if (db.connection.name?.startsWith('shefin_test_')) await db.connection.dropDatabase()
  await db.disconnect()
  vi.unstubAllGlobals()
})
describe.sequential('centralized platform', () => {
  it('rejects cross-origin writes and simple browser requests', async () => {
    await req.post('/api/v1/auth/register').send({}).expect(403)
    await req
      .post('/api/v1/contact')
      .set('Origin', 'https://untrusted.example')
      .set('X-Shefin-Request', '1')
      .expect(403)
    const r = await req
      .options('/api/v1/auth/me')
      .set('Origin', origins.blog)
      .set('Access-Control-Request-Method', 'GET')
    expect(r.headers['access-control-allow-origin']).toBe(origins.blog)
  })
  it('registers with a hashed password and purpose-bound hashed OTP', async () => {
    await write('/auth/register')
      .send({ name: 'Student', email: addr, password: pass, role: 'admin' })
      .expect(200)
    code = mail.at(-1)!.match(/\d{6}/)![0]
    const u = await User.findOne({ email: addr })
    expect(u?.role).toBe('user')
    expect(u?.password.startsWith('$argon2id$')).toBe(true)
    expect((await Code.findOne({ email: addr }))?.digest).not.toBe(code)
    await expect(consume(addr, 'reset', code)).rejects.toThrow()
  })
  it('enforces resend cooldown, verifies one time and rejects reuse', async () => {
    const n = mail.length
    await write('/auth/resend').send({ email: addr }).expect(200)
    expect(mail.length).toBe(n)
    const verified = await write('/auth/verify-email').send({ email: addr, code }).expect(200)
    expect(verified.headers['set-cookie'][0]).toContain('Max-Age=604800')
    const verificationCookie = cookieOf(verified)
    await read('/auth/me', 'blog', verificationCookie).expect(200)
    const session = await Session.findOne({
      digest: digest(verificationCookie.split('=')[1]),
    }).orFail()
    expect(session.expires.getTime() - session.createdAt.getTime()).toBeGreaterThan(604790000)
    expect(session.idle).toEqual(session.expires)
    await write('/auth/verify-email').send({ email: addr, code }).expect(400)
  })
  it('allows immediate resend after Mailtrap rejects a code', async () => {
    const address = 'rejected@example.invalid'
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 403 }))
    await expect(issue(address, 'verify')).rejects.toThrow()
    expect(await Code.exists({ email: address })).toBeNull()
    await issue(address, 'verify')
    await consume(address, 'verify', mail.at(-1)!.match(/\d{6}/)![0])
  })
  it('enforces maximum attempts and explicit expiration', async () => {
    const email = 'checks@example.invalid',
      purpose = 'verify',
      otp = '075934',
      base = {
        email,
        purpose,
        digest: digest(email + '|' + purpose + '|' + otp, 'OTP_HASH_SECRET'),
        attempts: 0,
      }
    await Code.create({ ...base, expires: new Date(Date.now() + 300000) })
    for (let i = 0; i < 5; i++) await expect(consume(email, purpose, '111111')).rejects.toThrow()
    await expect(consume(email, purpose, otp)).rejects.toThrow()
    await Code.updateOne({ email }, { attempts: 0, expires: new Date(0) })
    await expect(consume(email, purpose, otp)).rejects.toThrow()
  })
  it('shares one host-only session across approved apps and denies privilege escalation', async () => {
    const r = await write('/auth/login').send({ email: addr, password: pass }).expect(200)
    cookie = cookieOf(r)
    expect(cookie.split('=')[1].split('.')).toHaveLength(3)
    expect(r.headers['set-cookie'][0]).toContain('HttpOnly')
    expect(r.headers['set-cookie'][0]).toContain('Max-Age=604800')
    expect(r.headers['set-cookie'][0]).not.toContain('Domain=')
    for (const site of ['auth', 'portfolio', 'blog', 'admin'])
      await read('/auth/me', site).expect(200)
    await read('/admin/overview', 'admin').expect(403)
    await write('/auth/profile', 'auth', cookie, 'patch').send({ role: 'admin' }).expect(400)
    await write('/auth/password', 'blog').send({}).expect(403)
  })
  it('honors an existing opaque cookie only while its stored session is live', async () => {
    const user = await User.findOne({ email: addr }).orFail()
    const raw = randomBytes(32).toString('base64url')
    const legacyCookie = 'shefin_session=' + raw
    const expires = new Date(Date.now() + 3600000)
    await Session.create({
      user: user._id,
      digest: digest(raw),
      authVersion: user.authVersion,
      expires,
      idle: expires,
    })
    await read('/auth/me', 'blog', legacyCookie).expect(200)
    await write('/auth/logout', 'auth', legacyCookie).expect(200)
    await read('/auth/me', 'blog', legacyCookie).expect(401)
  })
  it('checks idle expiry and revokes sessions after a password reset', async () => {
    const r = await write('/auth/login').send({ email: addr, password: pass })
    const tmp = cookieOf(r)
    await Session.updateOne({ digest: digest(tmp.split('=')[1]) }, { idle: new Date(0) })
    await read('/auth/me', 'blog', tmp).expect(401)
    await write('/auth/forgot-password').send({ email: addr }).expect(200)
    await write('/auth/reset-password')
      .send({ email: addr, password: pass, code: mail.at(-1)!.match(/\d{6}/)![0] })
      .expect(200)
    await read('/auth/me').expect(401)
    cookie = cookieOf(await write('/auth/login').send({ email: addr, password: pass }).expect(200))
  })
  it('requires TOTP for privileged access and rejects replay', async () => {
    const secret = new Secret({ size: 20 })
    const u = await User.findOne({ email: addr })
    await User.create({
      email: 'admin@example.invalid',
      name: 'Owner',
      verified: true,
      role: 'admin',
      password: u!.password,
      totp: seal(secret.base32),
    })
    const credentials = { email: 'admin@example.invalid', password: pass }
    await write('/auth/login').send(credentials).expect(401)
    const code = new TOTP({ secret }).generate()
    const r = await write('/auth/login')
      .send({ ...credentials, code })
      .expect(200)
    root = cookieOf(r)
    await write('/auth/login')
      .send({ ...credentials, code })
      .expect(401)
    await read('/admin/overview', 'admin', root).expect(200)
  })
  it('allows a single-factor admin session only while MFA enforcement is disabled', async () => {
    vi.stubEnv('MFA_ENABLED', 'false')
    try {
      const r = await write('/auth/login')
        .send({ email: 'admin@example.invalid', password: pass })
        .expect(200)
      expect(r.body.data.mfa).toBe(false)
      const session = cookieOf(r)
      await read('/admin/overview', 'admin', session).expect(200)
      vi.stubEnv('MFA_ENABLED', 'true')
      await read('/admin/overview', 'admin', session).expect(403)
    } finally {
      vi.unstubAllEnvs()
    }
  })
  it('signs in once with a purpose-bound email code and enforces account MFA', async () => {
    for (const address of [addr, 'admin@example.invalid']) {
      await write('/auth/email-login').send({ email: address }).expect(200)
      const otp = mail.at(-1)!.match(/\d{6}/)![0]
      await expect(consume(address, 'reset', otp)).rejects.toThrow()
      const r = await write('/auth/email-login/confirm')
        .send({ email: address, otp })
        .expect(address === addr ? 200 : 401)
      if (address === addr) await read('/auth/me', 'blog', cookieOf(r)).expect(200)
      await write('/auth/email-login/confirm').send({ email: address, otp }).expect(400)
    }
  })
  it('binds GitHub authorization to the browser, links by provider ID and permits unlinking', async () => {
    vi.stubEnv('GITHUB_OAUTH_CLIENT_ID', 'test-client')
    vi.stubEnv('GITHUB_OAUTH_CLIENT_SECRET', 'test-secret')
    const provider = vi.mocked(fetch)
    async function start(link: boolean) {
      const r = await write('/auth/github/start').send({ link, password: pass }).expect(200)
      const params = new URL(r.body.data).searchParams
      expect(params.get('code_challenge_method')).toBe('S256')
      return {
        cookies: cookie + '; ' + cookieOf(r),
        state: params.get('state'),
        challenge: params.get('code_challenge'),
      }
    }
    try {
      await write('/auth/github/start').send({ link: true, password: 'incorrect' }).expect(403)
      for (const link of [true, false]) {
        const flow = await start(link)
        await write('/auth/github/complete', 'auth', flow.cookies)
          .send({ state: 'wrong', authorizationCode: 'test' })
          .expect(400)
        provider
          .mockImplementationOnce(async (_url, init) => {
            const params = init!.body as URLSearchParams
            expect(
              createHash('sha256').update(params.get('code_verifier')!).digest('base64url'),
            ).toBe(flow.challenge)
            return Response.json({ access_token: 'fixture' })
          })
          .mockResolvedValueOnce(Response.json({ id: 123456 }))
        const result = await write('/auth/github/complete', 'auth', flow.cookies)
          .send({ state: flow.state, authorizationCode: 'test' })
          .expect(200)
        expect(link ? result.body.data.linked : result.body.data.email).toEqual(link ? true : addr)
      }
      await write('/auth/github/link', 'auth', cookie, 'delete')
        .send({ password: pass })
        .expect(200)
      expect(await User.exists({ githubId: '123456' })).toBeNull()
    } finally {
      vi.unstubAllEnvs()
    }
  })
  it('follows published categories idempotently and keeps follows private to each account', async () => {
    const category = 'follow-test'
    await Content.create({
      kind: 'categories',
      slug: category,
      aliases: [category],
      status: 'published',
      title: 'Follow test',
    })
    for (const status of ['draft', 'published'])
      await Content.create({
        kind: 'posts',
        slug: category + status,
        aliases: [category + status],
        status,
        title: 'Feed ' + status,
        category,
      })
    const path = '/following/categories'
    await write(path, 'blog', '', 'put').send({ category, enabled: true }).expect(401)
    await write(path, 'blog', cookie, 'put')
      .send({ category: 'unknown', enabled: true })
      .expect(404)
    for (let i = 0; i < 2; i++)
      await write(path, 'blog', cookie, 'put').send({ category, enabled: true }).expect(200)
    expect((await read(path, 'blog')).body.data).toEqual([category])
    expect((await read(path, 'blog', root)).body.data).toEqual([])
    const feed = await read('/following/posts', 'blog').expect(200)
    expect(feed.body.data.items.map((r: { title: string }) => r.title)).toEqual(['Feed published'])
    expect(feed.headers['cache-control']).toContain('private')
    await write(path, 'blog', cookie, 'put').send({ category, enabled: false }).expect(200)
    expect((await read(path, 'blog')).body.data).toEqual([])
  })
  it('creates a private draft and issues a scoped preview', async () => {
    const r = await write('/admin/content/posts', 'admin', root)
      .send({ title: 'First note', body: 'A note.', status: 'draft' })
      .expect(200)
    entry = r.body.data._id
    const drafts = await read('/admin/content/posts?status=draft', 'admin', root).expect(200)
    expect(drafts.body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ _id: entry })]),
    )
    expect(drafts.body.data.every((item: { status: string }) => item.status === 'draft')).toBe(true)
    await read('/admin/content/posts?status=unknown', 'admin', root).expect(400)
    await read('/content/posts/first-note').expect(404)
    const t = await write('/admin/content/posts/' + entry + '/preview', 'admin', root).expect(200)
    await read('/preview/' + t.body.data).expect(200)
    await read('/preview/' + t.body.data + 'a').expect(404)
  })
  it('publishes by timestamp and preserves historical slugs', async () => {
    const payload = {
      title: 'Renamed',
      slug: 'renamed',
      body: 'New text',
      status: 'scheduled',
      publishAt: new Date(Date.now() + 3600000),
    }
    await write('/admin/content/posts/' + entry, 'admin', root, 'put')
      .send(payload)
      .expect(200)
    await read('/content/posts/renamed').expect(404)
    const upcoming = () => read('/admin/content/posts?status=upcoming', 'admin', root).expect(200)
    expect((await upcoming()).body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ _id: entry })]),
    )
    await Content.updateOne({ _id: entry }, { publishAt: new Date(0) })
    expect((await upcoming()).body.data).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ _id: entry })]),
    )
    await read('/content/posts/renamed').expect(200)
    await read('/content/posts/first-note').expect(301)
    await write('/admin/content/posts', 'admin', root)
      .send({ title: 'Collision', slug: 'first-note' })
      .expect(409)
    expect(slugFor('  A New—Note! ')).toBe('a-new-note')
    expect(() => slugFor('admin')).toThrow()
    await read('/admin/content/posts/' + entry + '/revisions', 'admin', root).expect(200)
  })
  it('moderates comments and deduplicates bookmarks and reactions', async () => {
    await write('/posts/' + entry + '/comments', 'blog')
      .send({ body: 'A question' })
      .expect(200)
    expect((await read('/posts/' + entry + '/comments')).body.data).toHaveLength(0)
    const r = await read('/admin/comments?status=pending', 'admin', root).expect(200)
    await write('/admin/comments/' + r.body.data[0]._id, 'admin', root, 'patch')
      .send({ status: 'approved' })
      .expect(200)
    expect((await read('/posts/' + entry + '/comments')).body.data).toHaveLength(1)
    expect(
      (await read('/admin/comments?status=pending', 'admin', root).expect(200)).body.data,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ _id: r.body.data[0]._id })]))
    for (const kind of ['bookmark', 'like'])
      for (let i = 0; i < 2; i++)
        await write('/posts/' + entry + '/' + kind, 'blog', cookie, 'put')
          .send({ enabled: true })
          .expect(200)
    expect(await Interaction.countDocuments()).toBe(2)
  })
  it('rejects untrusted upload types and unauthorized uploads', async () => {
    await write('/admin/media', 'admin').expect(403)
    await write('/admin/media', 'admin', root)
      .attach('file', Buffer.from('plain text'), 'file.png')
      .expect(400)
  })
  it('stores valid inquiries, rejects failed Turnstile and manages inbox', async () => {
    const m = {
      name: 'Visitor',
      email: addr,
      subject: 'Hello',
      message: 'Hello there.',
      category: 'General',
    }
    await write('/contact', 'portfolio')
      .send({ ...m, token: 'bad' })
      .expect(400)
    await write('/contact', 'portfolio')
      .send({ ...m, token: 'test-ok' })
      .expect(200)
    inquiry = (await Inbox.findOne())!.id
    await write('/admin/inbox/' + inquiry, 'admin', root, 'patch')
      .send({ status: 'archived' })
      .expect(200)
    expect((await Inbox.findById(inquiry))?.status).toBe('archived')
  })
  it('uses double opt-in and supports one-click destination confirmation', async () => {
    await write('/newsletter', 'blog').send({ email: addr }).expect(200)
    const t = mail.at(-1)!.split('token=')[1]
    await write('/newsletter/verify', 'blog').send({ token: t }).expect(200)
    expect((await Subscriber.findOne())?.active).toBe(true)
    const unsub = mail.at(-1)!.split('token=')[1]
    await write('/newsletter/unsubscribe', 'blog').send({ token: unsub }).expect(200)
    expect(await Subscriber.countDocuments()).toBe(0)
  })
  it('uses the signed provider upload path and saves returned metadata', async () => {
    vi.stubEnv('CLOUDINARY_API_SECRET', 'test-only')
    const spy = vi.spyOn(cloud.uploader, 'upload_stream').mockImplementation(
      ((_opts: unknown, done: (e: null, r: unknown) => void) =>
        new Writable({
          write(_b, _e, cb) {
            cb()
          },
          final(cb) {
            done(null, {
              public_id: 'test/id',
              secure_url: 'https://example.invalid/image.png',
              bytes: 8,
            })
            cb()
          },
        })) as typeof cloud.uploader.upload_stream,
    )
    try {
      const r = await write('/admin/media', 'admin', root)
        .attach('file', Buffer.from('89504e470d0a1a0a', 'hex'), 'test.png')
        .expect(200)
      expect(r.body.data.folder).toBe('shared')
      expect(spy).toHaveBeenCalledOnce()
    } finally {
      spy.mockRestore()
      vi.unstubAllEnvs()
    }
  })
  it('protects working drafts, supports bulk status and checks stale editor versions', async () => {
    await write('/admin/content/posts/working/new', 'admin', root, 'put')
      .send({ title: 'Autosaved', body: 'Draft text' })
      .expect(200)
    expect(await WorkingDraft.countDocuments()).toBe(1)
    await read('/admin/content/posts/working/new', 'admin', cookie).expect(403)
    await write('/admin/content/posts/' + entry, 'admin', root, 'put')
      .set('If-Match', '-1')
      .send({ title: 'Stale' })
      .expect(409)
    await write('/admin/content/posts/bulk', 'admin', root)
      .send({ ids: [entry], status: 'published' })
      .expect(200)
    expect(await Audit.exists({ action: 'bulk.posts' })).toBeTruthy()
  })
  it('isolates custom roles, rejects unscoped grants and protects bootstrap admins', async () => {
    await write('/admin/roles/custom-metrics', 'admin', root, 'put')
      .send({ name: 'Analyst', permissions: ['analytics:read'] })
      .expect(200)
    expect(await Role.exists({ slug: 'custom-metrics' })).toBeTruthy()
    const u = await User.findOne({ email: addr })
    await write('/admin/assignments/' + u!.id, 'admin', root, 'put')
      .send({ app: 'global', role: 'custom-metrics' })
      .expect(400)
    const owner = await User.findOne({ role: 'admin' })
    await write('/admin/users/' + owner!.id, 'admin', root, 'patch')
      .send({ suspended: true })
      .expect(403)
    await write('/admin/assignments/' + owner!.id, 'admin', root, 'put')
      .send({ app: 'global', role: 'user' })
      .expect(403)
  })
  it('deduplicates scheduled notifications and skips unsubscribed recipients', async () => {
    const post = await Content.findById(entry)
    await Job.deleteMany({ kind: { $ne: 'publication' } })
    await Job.updateMany({ kind: 'publication' }, { due: new Date(0), status: 'pending' })
    const sub = await Subscriber.create({
      email: 'notice@example.invalid',
      active: true,
      createdAt: new Date(0),
    })
    const opened = mail.length
    await drain()
    await drain()
    expect(await Job.countDocuments({ key: 'notice:' + post!.id + ':' + sub.id })).toBe(1)
    expect(mail.slice(opened).filter((x) => x.includes('/posts/renamed'))).toHaveLength(1)
    await drain()
    expect(mail.slice(opened).filter((x) => x.includes('/posts/renamed'))).toHaveLength(1)
    await sub.deleteOne()
  })
  it('keeps one winner when a valid verification code is consumed concurrently', async () => {
    const email = 'atomic@example.invalid',
      purpose = 'verify',
      otp = '998811'
    await Code.create({
      email,
      purpose,
      digest: digest(email + '|' + purpose + '|' + otp, 'OTP_HASH_SECRET'),
      attempts: 0,
      expires: new Date(Date.now() + 60000),
    })
    const r = await Promise.allSettled([consume(email, purpose, otp), consume(email, purpose, otp)])
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
  })
  it('limits authors to their own drafts and reserves publishing for editors', async () => {
    const u = await User.findOne({ email: addr }),
      secret = new Secret({ size: 20 })
    await User.create({
      name: 'Writer',
      email: 'writer@example.invalid',
      role: 'author',
      verified: true,
      password: u!.password,
      totp: seal(secret.base32),
    })
    const r = await write('/auth/login')
        .send({
          email: 'writer@example.invalid',
          password: pass,
          code: new TOTP({ secret }).generate(),
        })
        .expect(200),
      author = cookieOf(r)
    const saved = await write('/admin/content/posts', 'admin', author)
      .send({ title: 'Private author draft' })
      .expect(200)
    const items = (await read('/admin/content/posts', 'admin', author)).body.data
    expect(items.map((d: { _id: string }) => d._id)).toEqual([saved.body.data._id])
    await write('/admin/content/posts/' + saved.body.data._id, 'admin', author, 'put')
      .send({ title: 'Unauthorized publication', status: 'published' })
      .expect(403)
    await write('/admin/content/posts/' + entry, 'admin', author, 'put')
      .send({ title: 'Other author' })
      .expect(403)
    await read('/admin/content/projects', 'admin', author).expect(403)
  })
  it('finds older inquiries, preserves notes on status edits and detects concurrent updates', async () => {
    await Inbox.insertMany(
      Array.from({ length: 105 }, (_, n) => ({
        name: 'Contact fixture',
        email: 'visitor@example.invalid',
        subject: 'Case [+] ' + n,
        category: 'General',
        message: 'Discussion of typography',
        status: 'unread',
        notes: 'Keep this note.',
      })),
    )
    const path =
      '/admin/inbox/search?q=' + encodeURIComponent('[+]') + '&category=General&status=unread&page='
    const first = (await read(path + '1', 'admin', root).expect(200)).body.data
    const last = (await read(path + '5', 'admin', root).expect(200)).body.data
    expect(first.items).toHaveLength(25)
    expect(first.more).toBe(true)
    expect(last.items).toHaveLength(5)
    expect(last.more).toBe(false)
    const item = last.items[0],
      url = '/admin/inbox/' + item._id
    const updated = (
      await write(url, 'admin', root, 'patch')
        .set('If-Match', String(item.__v))
        .send({ status: 'read' })
        .expect(200)
    ).body.data
    expect(updated.notes).toBe('Keep this note.')
    await write(url, 'admin', root, 'patch')
      .set('If-Match', String(item.__v))
      .send({ notes: 'Stale edit' })
      .expect(409)
    await write(url, 'admin', root, 'patch')
      .set('If-Match', String(updated.__v))
      .send({ notes: '' })
      .expect(200)
    expect((await Inbox.findById(item._id))?.status).toBe('read')
    const imported = await Inbox.collection.insertOne({
      subject: 'Imported inquiry',
      status: 'unread',
    })
    await write('/admin/inbox/' + imported.insertedId, 'admin', root, 'patch')
      .set('If-Match', '0')
      .send({ notes: 'Reviewed' })
      .expect(200)
    await write('/admin/inbox/' + imported.insertedId, 'admin', root, 'patch')
      .set('If-Match', '0')
      .send({ notes: 'Stale' })
      .expect(409)
    await read(path + '1', 'admin', cookie).expect(403)
    await read('/admin/inbox/search?page=-2', 'admin', root).expect(400)
  })
  it('searches and pages the account directory without exposing credential fields', async () => {
    await User.insertMany(
      Array.from({ length: 103 }, (_, i) => ({
        name: 'Directory ' + i,
        email: 'member+' + i + '@example.invalid',
        password: 'unused-fixture-hash',
        suspended: i === 0,
        verified: i % 2 === 0,
      })),
    )
    const page = (n: number) => read('/admin/users/directory?q=member%2B&page=' + n, 'admin', root)
    const first = (await page(1).expect(200)).body.data,
      last = (await page(5).expect(200)).body.data
    expect(first.items).toHaveLength(25)
    expect(first.more).toBe(true)
    expect(first.total).toBe(103)
    expect(last.items).toHaveLength(3)
    expect(last.more).toBe(false)
    expect(Object.keys(first.items[0]).sort()).toEqual(
      ['_id', 'name', 'email', 'createdAt', 'role', 'suspended', 'verified'].sort(),
    )
    const filtered = await read(
      '/admin/users/directory?q=member%2B&status=suspended',
      'admin',
      root,
    ).expect(200)
    expect(filtered.body.data.items.map((u: { email: string }) => u.email)).toEqual([
      'member+0@example.invalid',
    ])
    expect(filtered.body.data.total).toBe(1)
    const oldest = await read(
      '/admin/users/directory?q=member%2B&sort=oldest',
      'admin',
      root,
    ).expect(200)
    expect(oldest.body.data.items[0]._id).toBe(last.items.at(-1)._id)
    await read('/admin/users/directory?sort=unknown', 'admin', root).expect(400)
    await read('/admin/users/directory?status=unknown', 'admin', root).expect(400)
    await read('/admin/users/directory', 'admin', cookie).expect(403)
    expect(Array.isArray((await read('/admin/users', 'admin', root)).body.data)).toBe(true)
  })
  it('audits account edits, clears verification for new addresses, and revokes sessions', async () => {
    const source = 'account-edit-fixture@example.invalid'
    const account = await User.create({
      email: source,
      name: 'Original account',
      password: await hashPassword(pass),
      verified: true,
    })
    const path = '/admin/users/' + account.id
    const replacement = 'replacement@example.invalid'
    const newPassword = 'a fresh test passphrase'
    await write(path, 'admin', cookie, 'patch').send({ verified: true }).expect(403)
    await write(path, 'admin', root, 'patch').send({ role: 'admin' }).expect(400)
    await write(path, 'admin', root, 'patch').send({ password: 'short' }).expect(400)
    const login = await write('/auth/login', 'auth', '')
      .send({ email: source, password: pass })
      .expect(200)
    const oldSession = cookieOf(login)
    await read('/auth/me', 'auth', oldSession).expect(200)
    await write(path, 'admin', root, 'patch')
      .send({ name: 'Updated student', email: replacement, password: newPassword })
      .expect(200)
    const changed = await User.findById(account.id)
    expect(changed).toMatchObject({ name: 'Updated student', email: replacement, verified: false })
    expect(changed?.password).not.toBe(newPassword)
    expect(await Audit.exists({ action: 'account.edit', target: account.id })).toBeTruthy()
    await read('/auth/me', 'auth', oldSession).expect(401)
    await write(path, 'admin', root, 'patch').send({ verified: true }).expect(200)
    await write('/auth/login', 'auth', '')
      .send({ email: replacement, password: newPassword })
      .expect(200)
  })
  it('sends account emails, revokes sessions, and confirms deletion', async () => {
    const address = 'managed-account@example.invalid'
    const account = await User.create({
      email: address,
      name: 'Managed',
      password: await hashPassword(pass),
    })
    const path = '/admin/users/' + account.id
    await write(path + '/email', 'admin', cookie)
      .send({ action: 'verify' })
      .expect(403)
    await write(path + '/email', 'admin', root)
      .send({ action: 'verify' })
      .expect(200)
    const verification = mail.at(-1)!.match(/\d{6}/)![0]
    await write('/auth/verify-email', 'auth', '')
      .send({ email: address, code: verification })
      .expect(200)
    await write(path + '/email', 'admin', root)
      .send({ action: 'reset' })
      .expect(200)
    const link = new URL(mail.at(-1)!.split('Reset your password: ')[1])
    expect(link.origin).toBe(origins.auth)
    expect(link.pathname).toBe('/reset-password')
    const reset = new URLSearchParams(link.hash.slice(1))
    expect(reset.get('email')).toBe(address)
    await write('/auth/reset-password', 'auth', '')
      .send({ email: address, code: reset.get('code'), password: pass })
      .expect(200)
    await write(path + '/email', 'admin', root)
      .send({ action: 'message', subject: 'Account help', message: 'A fixture message.' })
      .expect(200)
    expect(mail.at(-1)).toBe('A fixture message.')
    const login = await write('/auth/login', 'auth', '')
      .send({ email: address, password: pass })
      .expect(200)
    await write(path + '/sessions', 'admin', root, 'delete').expect(200)
    await read('/auth/me', 'auth', cookieOf(login)).expect(401)
    await write(path, 'admin', root, 'delete').send({ email: 'wrong@example.invalid' }).expect(400)
    await write(path, 'admin', root, 'delete').send({ email: address }).expect(200)
    expect(await User.findById(account.id)).toBeNull()
    expect(await Code.findOne({ email: address })).toBeNull()
    expect(await Audit.exists({ action: 'account.delete', target: account.id })).toBeTruthy()
  })

  it('provisions a temporary reader, verifies by email link, and enforces one-time access and expiration', async () => {
    const address = 'temporary-reader@example.invalid'
    const input = { email: address, name: 'Temporary reader', temporaryHours: 24 }
    await write('/admin/users', 'admin', cookie).send(input).expect(403)
    const created = await write('/admin/users', 'admin', root).send(input).expect(200)
    const id = created.body.data.id
    const path = '/admin/users/' + id
    await write(path + '/access-code', 'admin', root)
      .send({})
      .expect(409)
    await write(path + '/email', 'admin', root)
      .send({ action: 'verify' })
      .expect(200)
    const link = new URL(mail.at(-1)!.split('Verify email address: ')[1])
    expect(link.origin + link.pathname).toBe(origins.auth + '/verify-email')
    const fragment = new URLSearchParams(link.hash.slice(1))
    expect(fragment.get('email')).toBe(address)
    const verification = await write('/auth/verify-email', 'auth', '')
      .send({ email: address, code: fragment.get('code') })
      .expect(200)
    expect(verification.headers['set-cookie']).toBeUndefined()
    await write('/admin/assignments/' + id, 'admin', root, 'put')
      .send({ app: 'global', role: 'author' })
      .expect(403)
    const first = await write(path + '/access-code', 'admin', root)
      .send({})
      .expect(200)
    const latest = await write(path + '/access-code', 'admin', root)
      .send({})
      .expect(200)
    expect(latest.headers['cache-control']).toContain('no-store')
    expect(await Code.findOne({ email: address, digest: latest.body.data.code })).toBeNull()
    await write('/auth/access-code', 'auth', '')
      .send({ email: address, accessCode: first.body.data.code })
      .expect(400)
    const credentials = { email: address, accessCode: latest.body.data.code }
    const login = await write('/auth/access-code', 'auth', '').send(credentials).expect(200)
    const session = cookieOf(login)
    await read('/auth/me', 'auth', session).expect(200)
    await write('/auth/access-code', 'auth', '').send(credentials).expect(400)
    await User.updateOne({ _id: id }, { temporaryUntil: new Date(Date.now() - 1000) })
    await read('/auth/me', 'auth', session).expect(401)
    await write(path + '/access-code', 'admin', root)
      .send({})
      .expect(409)
  })

  it('stores sanitized HTML for public pages', async () => {
    const result = await write('/admin/content/pages', 'admin', root)
      .send({
        title: 'HTML source fixture',
        status: 'published',
        bodyFormat: 'html',
        body: '<details><summary>Example</summary><p style="color: red">Text</p></details><form>Extra</form>',
      })
      .expect(200)
    const publicPage = await read('/content/pages/' + result.body.data.slug).expect(200)
    expect(publicPage.body.data.bodyFormat).toBe('html')
    expect(publicPage.body.data.body).toContain(
      '<details><summary>Example</summary><p>Text</p></details>',
    )
    expect(publicPage.body.data.body).not.toContain('<form>')
  })

  it('filters operations logs before paging and preserves the legacy list shape', async () => {
    await MailLog.insertMany(
      Array.from({ length: 26 }, () => ({
        kind: 'fixture+type',
        status: 'failed',
        providerStatus: 503,
      })),
    )
    await MailLog.create({ kind: 'fixture+type', status: 'accepted', providerStatus: 200 })
    const route = '/admin/email-logs?q=fixture%2Btype&status=failed&page='
    const first = (await read(route + '1', 'admin', root).expect(200)).body.data
    const next = (await read(route + '2', 'admin', root).expect(200)).body.data
    expect(first.items).toHaveLength(25)
    expect(first.more).toBe(true)
    expect(next.items).toHaveLength(1)
    expect(next.more).toBe(false)
    expect(first.items.every((item: { status: string }) => item.status === 'failed')).toBe(true)
    const audit = await read('/admin/audit?q=account.edit&page=1', 'admin', root).expect(200)
    expect(audit.body.data.items).toEqual(
      expect.arrayContaining([expect.objectContaining({ action: 'account.edit' })]),
    )
    expect(
      Array.isArray((await read('/admin/email-logs', 'admin', root).expect(200)).body.data),
    ).toBe(true)
  })
  it('exports every inquiry across cursor batches and keeps subscriber credentials private', async () => {
    await Inbox.insertMany(
      Array.from({ length: 2003 }, (_, i) => ({ name: 'Export fixture', subject: 'Inquiry ' + i })),
    )
    const expected = await Inbox.countDocuments()
    const download = await read('/admin/export/inbox?format=file', 'admin', root).expect(200)
    expect(download.headers['content-disposition']).toContain('shefin-inbox.json')
    expect(download.headers['cache-control']).toContain('no-store')
    expect(download.body).toHaveLength(expected)
    expect(new Set(download.body.map((r: { _id: string }) => r._id)).size).toBe(expected)
    const legacy = await read('/admin/export/inbox', 'admin', root).expect(200)
    expect(legacy.body.data).toEqual(download.body)
    await Subscriber.create({
      email: '+qa@example.invalid',
      active: true,
      verify: 'private-verification',
      unsubscribe: 'private-unsubscribe',
    })
    await Subscriber.create({ email: 'unconfirmed@example.invalid', active: false })
    const csv = await read('/admin/export/subscribers?format=file', 'admin', root).expect(200)
    expect(csv.headers['content-type']).toContain('text/csv')
    expect(csv.text).toContain('Email,Subscribed\r\n')
    expect(csv.text).toContain(`"'+qa@example.invalid"`)
    expect(csv.text).not.toMatch(/private-verification|private-unsubscribe|unconfirmed@example/)
    await read('/admin/export/inbox?format=file', 'admin', cookie).expect(403)
    await read('/admin/export/inbox?format=invalid', 'admin', root).expect(400)
  })
  it('replaces only selected library references and retains the prior revision', async () => {
    const old = 'https://example.invalid/photos/one.png',
      next = 'https://example.invalid/photos/two.png'
    const [source] = await Media.create(
      [old, next].map((url) => ({ url, publicId: url, folder: 'shared' })),
    )
    const doc = await Content.create({
      kind: 'projects',
      title: 'Media example',
      slug: 'media-example',
      aliases: ['media-example'],
      status: 'published',
      cover: old,
      body: '![cover](' + old + ') [other](' + old + '-extra)',
      fields: { screenshots: old + '\n' + old },
    })
    const base = '/admin/media/' + source.id
    await read(base + '/usage', 'admin', cookie).expect(403)
    const usage = await read(base + '/usage', 'admin', root).expect(200)
    expect(usage.body.data.items.map((r: { _id: string }) => r._id)).toEqual([doc.id])
    const command = { entry: doc.id, version: doc.__v, replacementUrl: next }
    await write(base + '/replace', 'admin', root)
      .send(command)
      .expect(200)
    await write(base + '/replace', 'admin', root)
      .send(command)
      .expect(409)
    const updated = await Content.findById(doc.id)
    expect(updated?.cover).toBe(next)
    expect(updated?.body).toBe('![cover](' + next + ') [other](' + old + '-extra)')
    expect(updated?.fields?.get('screenshots')).toBe(next + '\n' + next)
    expect((await Revision.findOne({ entry: doc._id }))?.snapshot.cover).toBe(old)
    expect(await Audit.countDocuments({ action: 'media.replace', target: doc.id })).toBe(1)
    expect((await read(base + '/usage', 'admin', root)).body.data.items).toEqual([])
    await Content.updateOne({ _id: doc._id }, { $unset: { body: 1 } })
    await write(base, 'admin', root, 'delete').send({ confirm: 'DELETE' }).expect(409)
  })
  it('includes every public project in the sitemap after crossing the page boundary', async () => {
    const path = '/feed/portfolio'
    expect((await read(path)).text).toContain('<urlset')
    await Content.insertMany(
      Array.from({ length: 1003 }, (_, i) => {
        const slug = 'sitemap-fixture-' + i
        return {
          slug,
          aliases: [slug],
          title: slug,
          kind: 'projects',
          status: i === 1002 ? 'draft' : i === 1001 ? 'scheduled' : 'published',
          publishAt: i === 1001 ? new Date(Date.now() + 86400000) : new Date(),
        }
      }),
    )
    const index = await read(path).expect(200)
    expect(index.text).toContain(origins.portfolio + '/sitemap-2.xml')
    const pages = await Promise.all([1, 2].map((n) => read(path + '?page=' + n).expect(200)))
    const all = pages.map((r) => r.text).join('')
    const ids = Array.from(all.matchAll(/sitemap-fixture-(\d+)<\/loc>/g), (m) => Number(m[1]))
    expect(ids).toEqual(Array.from({ length: 1001 }, (_, i) => i))
    await read(path + '?page=3').expect(404)
    expect((await read(path + '?format=rss')).text.match(/<item>/g)).toHaveLength(50)
  })
  it('isolates future app scopes and revokes individual sessions', async () => {
    await Application.create({ slug: 'notes', name: 'Notes', origin: 'https://notes.shefin.dev' })
    await req
      .get('/api/v1/auth/me')
      .set('Origin', 'https://notes.shefin.dev')
      .set('Cookie', cookie)
      .expect(200)
    await req
      .get('/api/v1/admin/inbox')
      .set('Origin', 'https://notes.shefin.dev')
      .set('Cookie', root)
      .expect(403)
    const sessions = await read('/auth/sessions', 'auth')
    expect(sessions.body.data[0]).toMatchObject({ current: true, expires: expect.any(String) })
    expect(sessions.body.data[0]).not.toHaveProperty('digest')
    await write('/auth/sessions/' + sessions.body.data[0]._id, 'auth', cookie, 'delete').expect(200)
    await read('/auth/me').expect(401)
  })
})
