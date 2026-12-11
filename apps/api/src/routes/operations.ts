import { getDashboard } from '../controllers/dashboard.js'
import { Router } from 'express'
import { z } from 'zod'
import { cloud } from '../services/cloud.js'
import { ok, fail, record } from '../middleware/core.js'
import { Job, Quota, Setting } from '../models/models.js'
export const operations = Router()
operations.get('/admin/usage', async (_req, res) => {
  const budgets = await Quota.find({ expires: { $gt: new Date() }, _id: { $not: /^otp:/ } })
    .select('_id count expires')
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
  const result = await Job.updateOne(
    { _id: req.params.id, status: { $in: ['failed', 'review'] } },
    { status: 'pending', tries: 0, due: new Date() },
  )
  if (!result.modifiedCount) fail(409, 'This delivery is no longer eligible for retry.')
  await record(res.locals.actor._id, 'job.retry', req.params.id)
  ok(res)
})
operations.get('/admin/dashboard', getDashboard)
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
