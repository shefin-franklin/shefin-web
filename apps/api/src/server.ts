import { z } from 'zod'
import { app, log } from './app.js'
import { db } from './models/models.js'
import { prod, origins } from './middleware/core.js'
const conf = z
  .object({
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    SESSION_SECRET: z.string().min(32),
    OTP_HASH_SECRET: z.string().min(32),
    EMAIL_DAILY_LIMIT: z.coerce.number().int().positive().optional(),
    EMAIL_MONTHLY_LIMIT: z.coerce.number().int().positive().optional(),
    OTP_TTL_SECONDS: z.coerce.number().int().min(60).max(600).optional(),
    OTP_DAILY_LIMIT: z.coerce.number().int().min(1).max(100).optional(),
    UPLOAD_DAILY_LIMIT: z.coerce.number().int().positive().optional(),
    API_RATE_LIMIT: z.coerce.number().int().positive().optional(),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  })
  .parse(process.env)
if (prod && Object.values(origins).some((x) => !x.startsWith('https://')))
  throw Error('HTTPS required.')
await db.connect(conf.MONGODB_URI, { maxPoolSize: 8, serverSelectionTimeoutMS: 10000 })
await Promise.all(Object.values(db.models).map((m) => m.init()))
if (process.env.SEED_CONTENT_ON_START === 'true') {
  const { seed } = await import('./services/seed.js')
  await seed()
  log.info('Portfolio and journal starter content is present.')
}
if (process.env.BOOTSTRAP_ON_START === 'true') {
  const { seedStartupAdmin } = await import('./services/startup-admin.js')
  log.info(await seedStartupAdmin())
}
const server = app.listen(conf.PORT, () => log.info({ port: conf.PORT }, 'API ready'))
server.requestTimeout = 30000
for (const sig of ['SIGTERM', 'SIGINT'])
  process.once(sig, () =>
    server.close(async () => {
      await db.disconnect()
      process.exit(0)
    }),
  )
