import type { ClientSession } from 'mongoose'
import { Job, Content, Subscriber, Inbox, Setting } from '../models/models.js'
import { mail, token, origins, digest, open, seal } from '../middleware/core.js'
import { visible } from '../routes/content.js'
export function enqueue(
  key: string,
  kind: string,
  ref: string,
  due = new Date(),
  recipient?: string,
  session?: ClientSession,
) {
  return Job.updateOne(
    { key },
    { $setOnInsert: { key, kind, ref, due, recipient, status: 'pending', tries: 0 } },
    { upsert: true, session },
  )
}
export async function queueArticle(doc: InstanceType<typeof Content>, session?: ClientSession) {
  if (doc.kind === 'posts' && ['published', 'scheduled'].includes(doc.status)) {
    await enqueue(
      'publication:' + doc.id,
      'publication',
      doc.id,
      doc.status === 'scheduled' ? doc.publishAt || new Date() : new Date(),
      undefined,
      session,
    )
  }
}
async function deliver(j: InstanceType<typeof Job>) {
  if (j.kind === 'system') {
    const payload = JSON.parse(open(j.ref)) as {
      to: string
      subject: string
      body: string
      template: string
    }
    const custom = await Setting.findOne({ key: 'template-' + payload.template })
    await mail(
      payload.to,
      custom?.value?.subject || payload.subject,
      (custom?.value?.intro ? custom.value.intro + '\n' : '') + payload.body,
      'security',
    )
    return true
  }
  if (j.kind === 'contact-confirm') {
    const inquiry = await Inbox.findById(j.ref)
    if (inquiry?.email)
      await mail(
        inquiry.email,
        'Inquiry received',
        'Your inquiry has been saved. Reference ' + inquiry.id + '.',
        'contact',
      )
    return true
  }
  if (j.kind === 'contact') {
    const inquiry = await Inbox.findById(j.ref)
    if (inquiry && process.env.CONTACT_RECEIVER_EMAIL)
      await mail(
        process.env.CONTACT_RECEIVER_EMAIL,
        'New contact inquiry',
        'Open inquiry ' + inquiry.id + ' in the admin dashboard.',
        'contact',
      )
    return true
  }
  const article = await Content.findOne({ _id: j.ref, kind: 'posts', ...visible() })
  if (!article) {
    const pending = await Content.findById(j.ref)
    if (
      pending &&
      ['scheduled', 'draft', 'review', 'archived', 'trashed', 'unlisted'].includes(pending.status)
    ) {
      await Job.updateOne(
        { _id: j._id, lease: j.lease },
        {
          status: 'pending',
          due: pending.status === 'scheduled' ? pending.publishAt : new Date(Date.now() + 86400000),
          $unset: { lease: 1 },
        },
      )
    }
    return true
  }
  if (j.kind === 'publication') {
    const batch = await Subscriber.find({
      active: true,
      createdAt: { $lte: article.publishAt || article.createdAt },
      ...(j.cursor ? { _id: { $gt: j.cursor } } : {}),
    })
      .sort({ _id: 1 })
      .limit(40)
    for (const sub of batch)
      await enqueue('notice:' + article.id + ':' + sub.id, 'notice', article.id, new Date(), sub.id)
    if (batch.length === 40) {
      await Job.updateOne(
        { _id: j._id, lease: j.lease },
        { cursor: batch.at(-1)!.id, status: 'pending', due: new Date(), $unset: { lease: 1 } },
      )
      return false
    }
    return true
  }
  const sub = await Subscriber.findOne({ _id: j.recipient, active: true })
  if (!sub) return true
  const unsub = digest('unsubscribe:' + sub.id)
  const custom = await Setting.findOne({ key: 'template-publication' })
  await mail(
    sub.email,
    custom?.value?.subject || article.title,
    (custom?.value?.intro ? custom.value.intro + '\n' : '') +
      (article.summary || '') +
      '\n' +
      origins.blog +
      '/posts/' +
      article.slug +
      '\nUnsubscribe: ' +
      origins.blog +
      '/newsletter/unsubscribe?token=' +
      unsub,
    'publication',
  )
  return true
}
export async function drain() {
  for (let n = 0; n < 3; n++) {
    const lease = token(),
      j = await Job.findOneAndUpdate(
        { status: 'pending', due: { $lte: new Date() } },
        {
          $set: { status: 'processing', lease, due: new Date(Date.now() + 300000) },
          $inc: { tries: 1 },
        },
        { sort: { due: 1 }, returnDocument: 'after' },
      )
    if (!j) break
    try {
      if (await deliver(j))
        await Job.updateOne(
          { _id: j._id, lease },
          {
            status: 'done',
            $unset: { lease: 1 },
            ...(['system', 'contact', 'contact-confirm'].includes(j.kind)
              ? { ref: 'delivered', expires: new Date(Date.now() + 30 * 86400000) }
              : {}),
          },
        )
    } catch (e) {
      const quota = (e as { status?: number }).status === 429
      await Job.updateOne(
        { _id: j._id, lease },
        {
          status: (e as { deliveryUnknown?: boolean }).deliveryUnknown
            ? 'review'
            : quota || j.tries < 5
              ? 'pending'
              : 'failed',
          due: new Date(Date.now() + (quota ? 3600000 : 60000 * 2 ** Math.min(j.tries, 5))),
          $unset: { lease: 1 },
        },
      )
    }
  }
}
let last = 0,
  active = false
export function wake() {
  if (active || Date.now() - last < 60000) return
  last = Date.now()
  active = true
  void (async () => {
    await Job.updateMany(
      { status: 'processing', kind: 'publication', due: { $lt: new Date() } },
      { status: 'pending' },
    )
    await Job.updateMany(
      { status: 'processing', kind: { $ne: 'publication' }, due: { $lt: new Date() } },
      { status: 'review' },
    )
    await drain()
  })()
    .catch(() => {})
    .finally(() => {
      active = false
    })
}

export function systemMail(
  key: string,
  to: string,
  subject: string,
  body: string,
  template: string,
) {
  return enqueue(key, 'system', seal(JSON.stringify({ to, subject, body, template })))
}
