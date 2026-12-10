import { db, Content } from '../../apps/api/src/models/models'
await db.connect(process.env.MONGODB_URI!)
try {
  await Content.updateMany({ aliases: { $exists: false } }, [{ $set: { aliases: ['$slug'] } }])
  for (const m of Object.values(db.models)) await m.createIndexes()
  console.log('Indexes and slug reservations are ready.')
} finally {
  await db.disconnect()
}
