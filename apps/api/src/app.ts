import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import compression from 'compression'
import { randomUUID } from 'node:crypto'
import pino from 'pino'
import { ZodError } from 'zod'
import { wake } from './jobs.js'
import { extra } from './extensions.js'
import { operations } from './operations.js'
import { accounts } from './accounts.js'
import { mountDocs } from './api-docs.js'
import { media } from './media.js'
import { auth } from './auth.js'
import { content, manage, visible, canonical } from './content.js'
import { services } from './services.js'
import { db, Content } from './models.js'
import { admin, trusted, limit, fail, origins } from './core.js'
export const log = pino({ level: process.env.LOG_LEVEL || 'info' })
export const app = express()
app.disable('x-powered-by')
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 0))
app.use(helmet(), compression(), cookieParser(), express.json({ limit: '256kb' }))
app.use((req, res, next) => {
  res.setHeader('X-Request-Id', randomUUID())
  res.setHeader('Cache-Control', 'private, no-store')
  res.vary('Origin')
  const start = Date.now()
  res.on('finish', () =>
    log.info({
      method: req.method,
      status: res.statusCode,
      ms: Date.now() - start,
      requestId: res.getHeader('X-Request-Id'),
    }),
  )
  next()
})
app.use(
  cors({
    origin: (o, cb) => {
      if (!o) return cb(null, false)
      trusted(o)
        .then((yes) => cb(null, yes))
        .catch(cb)
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'X-Shefin-Request', 'If-Match'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  }),
)
mountDocs(app)
app.use(limit('global', Number(process.env.API_RATE_LIMIT || 450)))
app.use(async (req, _res, next) => {
  const o = req.get('origin')
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    (!o || !(await trusted(o)) || req.get('X-Shefin-Request') !== '1')
  )
    fail(403, 'Request origin or security header rejected.')
  if (
    o &&
    !Object.values(origins).includes(o) &&
    req.path !== '/api/v1/auth/me' &&
    !/^\/api\/v1\/apps\/[a-z0-9-]+\/me$/.test(req.path) &&
    !req.path.startsWith('/api/v1/content/') &&
    req.path !== '/api/v1/health'
  )
    fail(403, 'Application scope denied.')
  next()
})
app.get('/api/v1/health', (_req, res) =>
  res
    .status(db.connection.readyState === 1 ? 200 : 503)
    .json({ ready: db.connection.readyState === 1 }),
)
app.use((_req, _res, next) => {
  if (db.connection.readyState === 1) wake()
  next()
})
app.use('/api/v1/admin', admin)
app.use('/api/v1/auth', auth)
app.use('/api/v1', content)
app.use('/api/v1', media)
app.use('/api/v1', operations)
app.use('/api/v1', accounts)
app.use('/api/v1', extra)
app.use('/api/v1/admin', manage)
app.use('/api/v1', services)
const xml = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
app.get('/api/v1/feed/:site', async (req, res) => {
  const blog = req.params.site === 'blog',
    rss = req.query.format === 'rss',
    home = blog ? origins.blog : origins.portfolio
  const rows = await Content.find({ kind: blog ? 'posts' : 'projects', ...visible() })
    .select('title slug kind summary updatedAt')
    .sort({ updatedAt: -1 })
    .limit(rss ? 50 : 1000)
  res
    .type('application/xml')
    .send(
      rss
        ? '<rss version="2.0"><channel><title>Shefin.dev Journal</title><link>' +
            home +
            '</link><description>Articles from Shefin.dev</description>' +
            rows
              .map(
                (d) =>
                  '<item><title>' +
                  xml(d.title) +
                  '</title><link>' +
                  canonical(d.kind, d.slug) +
                  '</link><guid>' +
                  canonical(d.kind, d.slug) +
                  '</guid><description>' +
                  xml(d.summary || '') +
                  '</description></item>',
              )
              .join('') +
            '</channel></rss>'
        : '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' +
            home +
            '/</loc></url>' +
            rows.map((d) => '<url><loc>' + canonical(d.kind, d.slug) + '</loc></url>').join('') +
            '</urlset>',
    )
})
app.use(() => fail(404, 'Endpoint unavailable.'))
app.use(((e, req, res, next) => {
  if (res.headersSent) return next(e)
  const validation =
      e instanceof ZodError || e.name === 'CastError' || e.name === 'ValidationError',
    status = validation
      ? 400
      : e.code === 11000 || e.name === 'VersionError'
        ? 409
        : e.code === 'LIMIT_FILE_SIZE'
          ? 413
          : e.status || 500
  res.status(status).json({
    success: false,
    error: {
      code: validation ? 'VALIDATION_ERROR' : 'HTTP_' + status,
      message: validation
        ? 'Check the submitted fields.'
        : status === 409
          ? 'This value is already in use or the record changed.'
          : status >= 500
            ? 'Service temporarily unavailable.'
            : e.message,
    },
    requestId: res.getHeader('X-Request-Id'),
  })
}) as express.ErrorRequestHandler)
