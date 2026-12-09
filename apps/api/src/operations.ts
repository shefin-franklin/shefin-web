import { Router } from 'express'
import { z } from 'zod'
import { cloud } from './cloud.js'
import { ok, fail, record } from './core.js'
import {
  Job,
  Quota,
  MailLog,
  Setting,
  Content,
  User,
  Comment,
  Subscriber,
  Inbox,
  Audit,
} from './models.js'
export const operations = Router()
operations.get('/admin/usage', async (_req, res) => {
  const budgets = await Quota.find({ expires: { $gt: new Date() } })
    .select('_id count')
    .sort({ _id: -1 })
    .limit(80)
  let media = null
  if (process.env.CLOUDINARY_API_SECRET) {
    try {
      cloud.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
      })
      const u = await cloud.api.usage({ timeout: 3500 })
      media = {
        storage: u.storage?.usage,
        bandwidth: u.bandwidth?.usage,
        credits: u.credits?.usage,
      }
    } catch {
      /* Account permissions may restrict usage reporting. */
    }
  }
  ok(res, { budgets, media })
})
operations.post('/admin/jobs/:id/retry', async (req, res) => {
  if (
    res.locals.actor.role !== 'admin' ||
    Date.now() - res.locals.session.reauth.getTime() > 300000 ||
    req.body.confirm !== 'RETRY'
  )
    fail(403, 'Confirm the delivery outcome and sign in again.')
  await Job.updateOne(
    { _id: req.params.id, status: { $in: ['failed', 'review'] } },
    { status: 'pending', tries: 0, due: new Date() },
  )
  await record(res.locals.actor._id, 'job.retry', req.params.id)
  ok(res)
})
operations.get('/admin/dashboard', async (_req, res) => {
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
})
operations.get('/admin/templates', async (_req, res) =>
  ok(res, await Setting.find({ key: /^template-/ }).limit(30)),
)
operations.put('/admin/templates/:id', async (req, res) => {
  const id = z
      .enum(['welcome', 'password', 'login', 'contact', 'publication'])
      .parse(req.params.id),
    v = z
      .object({ subject: z.string().trim().min(1).max(160), intro: z.string().trim().max(300) })
      .parse(req.body)
  await Setting.updateOne({ key: 'template-' + id }, { value: v }, { upsert: true })
  await record(res.locals.actor._id, 'template.edit', id)
  ok(res)
})
