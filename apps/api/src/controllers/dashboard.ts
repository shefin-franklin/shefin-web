import type { Request, Response } from 'express'
import { User, Content, Comment, Subscriber, Inbox, Audit, MailLog } from '../models/models.js'
import { ok } from '../middleware/core.js'
export async function getDashboard(_req: Request, res: Response) {
  const week = new Date(Date.now() - 7 * 86400000)
  const [newUsers, posts, comments, subscribers, inquiries, events, emails] = await Promise.all([
    User.countDocuments({ createdAt: { $gte: week } }),
    Content.countDocuments({ kind: 'posts', createdAt: { $gte: week } }),
    Comment.countDocuments({ createdAt: { $gte: week } }),
    Subscriber.countDocuments({ active: true, createdAt: { $gte: week } }),
    Inbox.countDocuments({ createdAt: { $gte: week } }),
    Audit.find().sort({ createdAt: -1 }).limit(8),
    MailLog.countDocuments({ status: 'failed', createdAt: { $gte: week } }),
  ])
  ok(res, { newUsers, posts, comments, subscribers, inquiries, events, emails })
}
