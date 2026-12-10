import { hash, verify } from 'argon2'
import { email, password } from '../../../../packages/validation/src/index.js'
import { Audit, db, Session, User } from '../models/models.js'
import { mfaEnabled, seal } from '../middleware/core.js'

export async function seedStartupAdmin() {
  const address = email.parse(process.env.BOOTSTRAP_EMAIL)
  const secret = process.env.BOOTSTRAP_TOTP_SECRET || ''
  if ((secret || mfaEnabled()) && !/^[A-Z2-7]{32}$/.test(secret))
    throw Error('BOOTSTRAP_TOTP_SECRET requires a 32-character Base32 key.')
  const credential = password.parse(process.env.BOOTSTRAP_PASSWORD)
  return db.connection.transaction(async (session) => {
    let user = await User.findOne({ email: address }).session(session)
    if (user?.role === 'admin' && !user.suspended) return 'Admin account already exists.'
    if (user) {
      if (
        user.role !== 'user' ||
        !user.verified ||
        user.suspended ||
        user.totp ||
        !(await verify(user.password, credential))
      )
        throw Error('Existing account is ineligible for startup promotion.')
      user.role = 'admin'
      user.authVersion += 1
    } else {
      user = new User({
        email: address,
        name: 'Administrator',
        role: 'admin',
        verified: true,
        password: await hash(credential),
      })
    }
    if (secret) user.totp = seal(secret)
    await user.save({ session })
    await Session.deleteMany({ user: user._id }, { session })
    await Audit.create([{ user: user._id, action: 'admin.bootstrap' }], { session })
    return 'Admin account seeded.'
  })
}
