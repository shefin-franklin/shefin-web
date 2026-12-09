import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 20000,
    hookTimeout: 30000,
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      SESSION_SECRET: 'integration-only-session-key-never-deploy',
      OTP_HASH_SECRET: 'integration-only-code-hash-key-never-deploy',
      MAILTRAP_API_TOKEN: 'test',
      MAIL_FROM_ADDRESS: 'test@example.invalid',
      TURNSTILE_SECRET_KEY: 'test',
    },
  },
})
