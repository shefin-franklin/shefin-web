import { expect, it } from 'vitest'
import { acceptsSessionToken, issueSessionToken } from '../apps/api/src/services/session-token'
import { randomBytes } from 'node:crypto'

it('issues unique signed sessions and rejects expired or altered tokens', async () => {
  const expiry = new Date(Date.now() + 60000)
  const token = await issueSessionToken('user-1', expiry)
  expect(await acceptsSessionToken(token)).toBe(true)
  expect(await issueSessionToken('user-1', expiry)).not.toBe(token)
  const [header, body, signature] = token.split('.')
  const altered = (signature[0] === 'a' ? 'b' : 'a') + signature.slice(1)
  expect(await acceptsSessionToken([header, body, altered].join('.'))).toBe(false)
  expect(await acceptsSessionToken(await issueSessionToken('user-1', new Date(0)))).toBe(false)
  expect(await acceptsSessionToken(randomBytes(32).toString('base64url'))).toBe(true)
})
