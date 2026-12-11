import { randomInt } from 'node:crypto'
import { Code } from '../models/models.js'
import { digest, fail, mail, origins, reserve } from '../middleware/core.js'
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
    if ((e as { code: number }).code === 11000) return false
    throw e
  }
  const action =
    purpose === 'verify'
      ? { path: '/verify-email', label: 'Verify email address' }
      : purpose === 'reset'
        ? { path: '/reset-password', label: 'Reset your password' }
        : undefined
  const link = action ? new URL(action.path, origins.auth) : undefined
  if (link) link.hash = new URLSearchParams({ email: address, code: otp }).toString()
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
      'account',
      action && link ? { url: link.href, label: action.label } : undefined,
    )
  } catch (error) {
    if ((error as { deliveryRejected?: boolean }).deliveryRejected)
      await Code.deleteOne({ email: address, purpose, digest: hash, lastSent: new Date(now) })
    throw error
  }
  return true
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
