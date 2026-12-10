import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { db } from '../../apps/api/src/models/models'

const base = 'mongodb://127.0.0.1:27018/'
const suffix = randomUUID().replaceAll('-', '')
const sourceName = 'shefin_drill_' + suffix,
  restoreName = 'shefin_restore_' + suffix
const uri = (name: string) => base + name + '?directConnection=true'
const folder = await mkdtemp(join(tmpdir(), 'shefin-recovery-'))
const identity = join(folder, 'identity'),
  archive = join(folder, 'backup.age')
const client = new db.mongo.MongoClient(uri(''), { serverSelectionTimeoutMS: 5000 })
try {
  await client.connect()
  const source = client.db(sourceName),
    restore = client.db(restoreName)
  try {
    const collection = source.collection('projects')
    await collection.createIndex({ slug: 1 }, { unique: true })
    await collection.insertMany([
      { slug: 'first', title: 'First project' },
      { slug: 'second', title: 'Second project' },
    ])
    await source
      .collection('comments')
      .insertOne({ subject: 'first', message: 'Rehearsal fixture' })
    execFileSync('age-keygen', ['-o', identity], { stdio: 'pipe' })
    const recipient = execFileSync('age-keygen', ['-y', identity], { encoding: 'utf8' }).trim()
    execFileSync('bash', ['infrastructure/scripts/backup.sh', archive], {
      env: { ...process.env, MONGODB_URI: uri(sourceName), AGE_RECIPIENT: recipient },
    })
    execFileSync(
      'bash',
      [
        '-o',
        'pipefail',
        '-c',
        'age -d -i "$IDENTITY" "$ARCHIVE" | mongorestore --stopOnError --uri="$RESTORE_URI" --archive --gzip --nsInclude="$SOURCE.*" --nsFrom="$SOURCE.*" --nsTo="$DEST.*"',
      ],
      {
        env: {
          ...process.env,
          IDENTITY: identity,
          ARCHIVE: archive,
          RESTORE_URI: uri(''),
          SOURCE: sourceName,
          DEST: restoreName,
        },
      },
    )
    for (const name of ['projects', 'comments']) {
      const original = source.collection(name),
        copy = restore.collection(name)
      assert.deepEqual(
        await copy.find().sort({ _id: 1 }).toArray(),
        await original.find().sort({ _id: 1 }).toArray(),
      )
      assert.deepEqual(await copy.indexes(), await original.indexes())
    }
    console.log(
      'Encrypted backup restored successfully. All three documents and collection indexes matched.',
    )
  } finally {
    await Promise.all([source.dropDatabase(), restore.dropDatabase()])
  }
} finally {
  await client.close()
  await rm(folder, { recursive: true, force: true })
}
