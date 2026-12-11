import { Router } from 'express'
import { githubAuth } from './github-auth.js'
import { limit, origins } from '../middleware/core.js'
import * as controller from '../controllers/auth.js'
export const auth = Router()
auth.get('/me', controller.currentUser)
auth.use((req, _res, next) =>
  req.get('origin') === origins.auth
    ? next()
    : next(Object.assign(new Error('Use the identity application.'), { status: 403 })),
)
auth.use(limit('auth', 60))
auth.post('/register', limit('register', 8), controller.register)
for (const [route, purpose] of [
  ['resend', 'verify'],
  ['forgot-password', 'reset'],
  ['email-login', 'login'],
])
  auth.post('/' + route, limit(route, 10), controller.requestCode(purpose))
auth.post('/verify-email', controller.verifyEmail)
auth.post('/reset-password', controller.resetPassword)
auth.post('/login', limit('password-login', 20), controller.passwordLogin)
auth.post('/access-code', limit('access-code', 10), controller.accessCodeLogin)
auth.post('/email-login/confirm', limit('email-confirm', 20), controller.confirmEmailLogin)
auth.use('/github', githubAuth)
auth.post('/logout', controller.logout)
auth.get('/sessions', controller.listSessions)
auth.delete('/sessions/:id', controller.revokeSessions)
auth.patch('/profile', controller.updateProfile)
auth.post('/password', controller.changePassword)
auth.get('/apps', controller.listApplications)
auth.get('/export', controller.exportAccount)
auth.delete('/account', controller.deleteAccount)
