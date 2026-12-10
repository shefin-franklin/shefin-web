import { Secret, TOTP } from 'otpauth'
import { db, User, Session } from './models/models.js'
import { seal, record } from './middleware/core.js'
import { hash } from 'argon2'
import { email, password } from '../../../packages/validation/src/index.js'
const address = email.parse(process.env.BOOTSTRAP_EMAIL)
if (
  !process.stdout.isTTY ||
  !process.env.MONGODB_URI ||
  (process.env.SESSION_SECRET || '').length < 32
)
  throw Error('Use a private interactive terminal with the database and session secret configured.')
await db.connect(process.env.MONGODB_URI)
try {
  const secret = new Secret({ size: 20 })
  let u
  if (process.argv.includes('--create')) {
    const hashed = await hash(password.parse(process.env.BOOTSTRAP_PASSWORD))
    await User.init()
    try {
      u = await User.create({
        email: address,
        name: process.env.BOOTSTRAP_NAME || 'Administrator',
        password: hashed,
        role: 'admin',
        verified: true,
        totp: seal(secret.base32),
      })
    } catch (error) {
      if ((error as { code?: number }).code === 11000)
        throw Error('Account already exists. Use the verified-account promotion flow.')
      throw error
    }
  } else {
    u = await User.findOneAndUpdate(
      { email: address, verified: true, suspended: false, role: 'user' },
      { $set: { role: 'admin', totp: seal(secret.base32) }, $inc: { authVersion: 1 } },
      { returnDocument: 'after' },
    )
  }
  if (!u) throw Error('A verified ordinary account is required.')
  await Session.deleteMany({ user: u._id })
  await record(u._id, 'admin.bootstrap')
  console.log(
    'Store this seed in your authenticator now.\n' +
      new TOTP({ issuer: 'Shefin.dev', label: address, secret }).toString(),
  )
} finally {
  await db.disconnect()
}
