import { createClient } from 'redis'
import { RedisStore, type RedisReply } from 'rate-limit-redis'
const url = process.env.REDIS_URL
const client = url
  ? createClient({ url, disableOfflineQueue: true, socket: { connectTimeout: 5000 } })
  : undefined
if (client) {
  client.on('error', () => console.error('Rate limit store connection failed.'))
  await client.connect()
}
export function rateStore(scope: string) {
  if (!client) return undefined
  return new RedisStore({
    prefix:
      'shefin:limit:' +
      (process.env.NODE_ENV === 'test' && process.env.TEST_RATE_PREFIX
        ? process.env.TEST_RATE_PREFIX + ':'
        : '') +
      scope +
      ':',
    sendCommand: (...args) => client.sendCommand<RedisReply>(args),
  })
}
