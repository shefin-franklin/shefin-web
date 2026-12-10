import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { Request, Response } from 'express'
import { z } from 'zod'
import { db, Content, Inbox, Subscriber } from '../models/models.js'
import { record } from '../middleware/core.js'

const sources = {
  content: Content.collection.name,
  subscribers: Subscriber.collection.name,
  inbox: Inbox.collection.name,
}
function csvField(value: unknown) {
  const text = value instanceof Date ? value.toISOString() : String(value ?? '')
  const safe = /^[\t\r\n]|^\s*[=+@-]/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}

async function* serialize(
  rows: AsyncIterable<Record<string, unknown>>,
  format: 'csv' | 'json' | 'envelope',
) {
  if (format === 'csv') {
    yield 'Email,Subscribed\r\n'
    for await (const row of rows) yield csvField(row.email) + ',' + csvField(row.createdAt) + '\r\n'
    return
  }
  yield format === 'envelope' ? '{"success":true,"data":[' : '['
  let prefix = ''
  for await (const row of rows) {
    yield prefix + JSON.stringify(row)
    prefix = ','
  }
  yield format === 'envelope' ? ']}' : ']'
}

export async function exportRecords(req: Request, res: Response) {
  const kind = z.enum(['content', 'subscribers', 'inbox']).parse(req.params.kind)
  const file = z.literal('file').optional().parse(req.query.format) === 'file'
  const format = file ? (kind === 'subscribers' ? 'csv' : 'json') : 'envelope'
  await record(res.locals.actor._id, 'export.' + kind)
  const session = await db.startSession({ snapshot: true })
  try {
    const subscribers = kind === 'subscribers'
    const cursor = db.connection
      .db!.collection(sources[kind])
      .find(subscribers ? { active: true } : {}, {
        session,
        sort: { _id: 1 },
        batchSize: 50,
        ...(subscribers ? { projection: { email: 1, createdAt: 1, _id: 0 } } : {}),
      })
    try {
      if (file) res.attachment('shefin-' + kind + '.' + format)
      res.type(format === 'csv' ? 'text/csv' : 'application/json')
      await pipeline(Readable.from(serialize(cursor, format)), res)
    } finally {
      await cursor.close()
    }
  } finally {
    await session.endSession()
  }
}
