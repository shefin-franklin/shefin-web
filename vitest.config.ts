import { defineConfig } from 'vitest/config'
import { randomUUID } from 'node:crypto'
const redis = process.env.TEST_REDIS_URL || ''
if (redis && !/^redis:\/\/(localhost|127\.0\.0\.1):\d+(?:\/\d+)?$/.test(redis))
  throw Error('Redis tests require an isolated loopback instance.')
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 20000,
    hookTimeout: 30000,
    env: {
      NODE_ENV: 'test',
      REDIS_URL: redis,
      TEST_RATE_PREFIX: randomUUID(),
      LOG_LEVEL: 'silent',
      SESSION_SECRET: 'integration-only-session-key-never-deploy',
      OTP_HASH_SECRET: 'integration-only-code-hash-key-never-deploy',
      MAILTRAP_API_TOKEN: 'test',
      MAIL_FROM_ADDRESS: 'test@example.invalid',
      TURNSTILE_SECRET_KEY: 'test',
    },
  },
})
