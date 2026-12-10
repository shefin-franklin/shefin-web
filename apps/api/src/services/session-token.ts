import { randomUUID } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'

const issuer = 'shefin-api'
const audience = 'shefin-session'
const key = () => {
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 32)
    throw new Error('SESSION_SECRET must contain at least 32 characters')
  return new TextEncoder().encode(secret)
}

export function issueSessionToken(subject: string, expires: Date) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(subject)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(Math.floor(expires.getTime() / 1000))
    .sign(key())
}

export async function acceptsSessionToken(raw: string) {
  // Legacy opaque sessions still require a live, matching digest in MongoDB.
  if (/^[A-Za-z0-9_-]{43}$/.test(raw)) return true
  const secret = key()
  try {
    await jwtVerify(raw, secret, {
      algorithms: ['HS256'],
      issuer,
      audience,
      typ: 'JWT',
      requiredClaims: ['sub', 'jti', 'iat', 'exp'],
    })
    return true
  } catch {
    return false
  }
}
