import { Notification, User } from '../models/models.js'
import { origins } from '../middleware/core.js'
export async function securityEvent(user: InstanceType<typeof User>, message: string) {
  await Notification.create({
    user: user._id,
    app: 'auth',
    category: 'security',
    message,
    url: origins.auth + '/account/security',
    expires: new Date(Date.now() + 90 * 86400000),
  })
}
