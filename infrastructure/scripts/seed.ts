import { db } from '../../apps/api/src/models'
import { seed } from '../../apps/api/src/seed'
await db.connect(process.env.MONGODB_URI!)
try {
  await seed()
  console.log('Default content is present.')
} finally {
  await db.disconnect()
}
