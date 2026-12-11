import { randomBytes } from 'node:crypto'
import type { ClientSession } from 'mongoose'
import { Code, User } from '../models/models.js'
import { digest } from '../utils/crypto.js'

export function accessPurpose(user: InstanceType<typeof User>) {
  return 'access-' + user.id + '-' + (user.authVersion || 0)
}

/** A fresh invitation replaces the previous code for the current account version. */
export async function createAccessCode(user: InstanceType<typeof User>, session: ClientSession) {
  const code = randomBytes(18).toString('base64url')
  const expires = new Date(
    Math.min(Date.now() + 86400000, user.temporaryUntil?.getTime() ?? Infinity),
  )
  const purpose = accessPurpose(user)
  await Code.updateOne(
    { email: user.email, purpose },
    {
      $set: {
        digest: digest(user.email + '|' + purpose + '|' + code, 'OTP_HASH_SECRET'),
        expires,
        attempts: 0,
        lastSent: new Date(),
      },
    },
    { upsert: true, session },
  )
  return { code, expires }
}
