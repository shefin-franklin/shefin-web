import type { ClientSession, Types } from 'mongoose'
import {
  Assignment,
  Code,
  Comment,
  Guestbook,
  Interaction,
  Notification,
  Report,
  Session,
  User,
  WorkingDraft,
} from '../models/models.js'
import { fail } from '../middleware/core.js'

/** Remove private account data and keep moderated public threads readable. */
export async function deleteOrdinaryAccount(
  account: { _id: Types.ObjectId; email: string; password: string },
  session: ClientSession,
) {
  const user = account._id
  const deleted = await User.deleteOne(
    { _id: user, role: 'user', email: account.email, password: account.password },
    { session },
  )
  if (!deleted.deletedCount) fail(409, 'The account changed. Reload and try again.')
  await Session.deleteMany({ user }, { session })
  await Interaction.deleteMany({ user }, { session })
  await Report.deleteMany({ user }, { session })
  await Notification.deleteMany({ user }, { session })
  await WorkingDraft.deleteMany({ user }, { session })
  await Assignment.deleteMany({ user }, { session })
  const anonymize = { $unset: { user: 1 }, $set: { name: 'Deleted account' } }
  await Comment.updateMany({ user }, anonymize, { session })
  await Guestbook.updateMany({ user }, anonymize, { session })
  await Code.deleteMany(
    { $or: [{ email: account.email }, { purpose: 'change-' + user }] },
    { session },
  )
}
