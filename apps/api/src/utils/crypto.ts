import { randomBytes, createHmac, createCipheriv, createDecipheriv, createHash } from 'node:crypto'
export const token = () => randomBytes(32).toString('base64url')
export const digest = (value: string, key = 'SESSION_SECRET') =>
  createHmac('sha256', process.env[key]!).update(value).digest('hex')
function encKey() {
  return createHash('sha256').update(process.env.SESSION_SECRET!).digest()
}
export function seal(s: string) {
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', encKey(), iv)
  return [iv, Buffer.concat([c.update(s, 'utf8'), c.final()]), c.getAuthTag()]
    .map((x) => x.toString('base64url'))
    .join('.')
}
export function open(s: string) {
  const [iv, buf, tag] = s.split('.').map((x) => Buffer.from(x, 'base64url'))
  const d = createDecipheriv('aes-256-gcm', encKey(), iv)
  d.setAuthTag(tag)
  return Buffer.concat([d.update(buf), d.final()]).toString()
}
