import type { Request, Response } from 'express'
import { User, Content, Comment, Subscriber, Inbox } from '../models/models.js'
import { ok } from '../middleware/core.js'
import { visible } from '../routes/content.js'
export async function getOverview(_req: Request, res: Response) {
  const [
    users,
    verified,
    articles,
    drafts,
    scheduled,
    projects,
    comments,
    inquiries,
    subscribers,
    views,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ verified: true }),
    Content.countDocuments({ kind: 'posts', ...visible() }),
    Content.countDocuments({ kind: 'posts', status: 'draft' }),
    Content.countDocuments({ kind: 'posts', status: 'scheduled', publishAt: { $gt: new Date() } }),
    Content.countDocuments({ kind: 'projects' }),
    Comment.countDocuments({ status: 'pending' }),
    Inbox.countDocuments({ status: 'unread' }),
    Subscriber.countDocuments({ active: true }),
    Content.aggregate([
      { $match: { kind: 'posts' } },
      { $group: { _id: null, n: { $sum: '$views' } } },
    ]),
  ])
  ok(res, {
    users,
    verified,
    articles,
    drafts,
    scheduled,
    projects,
    comments,
    inquiries,
    subscribers,
    views: views[0]?.n || 0,
  })
}
