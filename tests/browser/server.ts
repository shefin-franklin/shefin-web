import { mkdir, writeFile } from 'node:fs/promises'
import { randomUUID, randomBytes } from 'node:crypto'
import { hash } from 'argon2'
import { Secret } from 'otpauth'
const dbName = 'shefin_test_browser_' + randomUUID().replaceAll('-', '')
Object.assign(process.env, {
  NODE_ENV: 'test',
  REDIS_URL: '',
  MAILTRAP_API_TOKEN: 'browser-fixture',
  MAIL_FROM_ADDRESS: 'test@example.invalid',
  EMAIL_MODE: 'sandbox',
  SESSION_SECRET: randomBytes(32).toString('hex'),
  OTP_HASH_SECRET: randomBytes(32).toString('hex'),
  PORTFOLIO_URL: 'http://localhost:5273',
  BLOG_URL: 'http://localhost:5274',
  AUTH_URL: 'http://localhost:5275',
  ADMIN_URL: 'http://localhost:5276',
  LOG_LEVEL: 'silent',
})
const { db, User, Inbox } = await import('../../apps/api/src/models/models')
const uri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27018/?directConnection=true'
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\//.test(uri))
  throw Error('Use an isolated loopback MongoDB instance.')
await db.connect(uri, { dbName })
const { app } = await import('../../apps/api/src/app'),
  { seal } = await import('../../apps/api/src/middleware/core')
await Promise.all(Object.values(db.models).map((m) => m.init()))
// These fixture credentials exist only in a random local test database.
for (const device of ['desktop', 'mobile'])
  await User.create({
    name: 'Test editor',
    email: device + '@example.invalid',
    password: await hash('ephemeral test fixture login'),
    verified: true,
    role: 'admin',
    totp: seal(Secret.fromUTF8('temporary test fixture seed').base32),
  })
// Capture authentication codes only inside the browser runner's disposable output directory.
const originalFetch = globalThis.fetch
globalThis.fetch = async (input, init) => {
  if (new URL(String(input)).origin !== 'https://sandbox.api.mailtrap.io')
    return originalFetch(input, init)
  const message = JSON.parse(String(init?.body))
  const mailbox = /^(desktop|mobile)-(reader|signup)@example\.invalid$/.exec(message.to[0].email)
  if (mailbox && ['Your sign-in code', 'Verify your email'].includes(message.subject)) {
    const code = message.text.match(/\b\d{6}\b/)?.[0]
    if (!code) throw Error('Authentication message is missing its code.')
    await mkdir('test-results/mail', { recursive: true })
    await writeFile('test-results/mail/' + mailbox[1] + '-' + mailbox[2], code, { mode: 0o600 })
  }
  return Response.json({ success: true })
}
for (const device of ['desktop', 'mobile'])
  await User.create({
    name: 'Reader',
    email: device + '-reader@example.invalid',
    verified: true,
    password: await hash(randomUUID()),
  })
await Inbox.insertMany(
  ['desktop', 'mobile'].map((device) => ({
    subject: 'Typography ' + device,
    category: 'General',
    name: 'Test visitor',
    email: device + '@example.invalid',
    message: 'Review the new type size.',
    notes: 'Saved internal note.',
  })),
)
const server = app.listen(5100, '127.0.0.1')
for (const sig of ['SIGTERM', 'SIGINT'])
  process.once(sig, () =>
    server.close(async () => {
      await db.connection.dropDatabase()
      await db.disconnect()
      process.exit(0)
    }),
  )
