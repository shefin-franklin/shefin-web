import swagger from 'swagger-ui-express'
import type { Express } from 'express'
import { z } from 'zod'
import { entry, contact } from '../../../../packages/validation/src/index.js'
const groups: Record<string, string[]> = {
  Identity: [
    'POST /auth/register',
    'POST /auth/verify-email',
    'POST /auth/resend',
    'POST /auth/login',
    'POST /auth/access-code',
    'POST /auth/email-login',
    'POST /auth/email-login/confirm',
    'GET /auth/github/status',
    'POST /auth/github/start',
    'POST /auth/github/complete',
    'DELETE /auth/github/link',
    'POST /auth/logout',
    'POST /auth/forgot-password',
    'POST /auth/reset-password',
    'GET /auth/me',
    'GET /auth/sessions',
    'DELETE /auth/sessions/{id}',
    'PATCH /auth/profile',
    'POST /auth/password',
    'GET /auth/export',
    'POST /account/mfa/enroll',
    'POST /account/mfa/confirm',
    'POST /account/email/request',
    'POST /account/email/confirm',
    'POST /account/avatar',
    'DELETE /auth/account',
  ],
  Content: [
    'GET /content/{kind}',
    'GET /content/{kind}/{slug}',
    'GET /preview/{token}',
    'GET /posts/{id}/comments',
    'POST /posts/{id}/comments',
    'PUT /posts/{id}/{action}',
    'GET /library/{kind}',
    'GET /following/categories',
    'PUT /following/categories',
    'GET /following/posts',
    'GET /feed/{site}',
    'GET /guestbook',
    'POST /guestbook',
  ],
  Communications: [
    'POST /contact',
    'POST /newsletter',
    'POST /newsletter/{action}',
    'GET /notifications',
    'PATCH /notifications',
  ],
  Administration: [
    'GET /admin/overview',
    'GET /admin/content/{kind}',
    'POST /admin/content/{kind}',
    'PUT /admin/content/{kind}/{id}',
    'DELETE /admin/content/{kind}/{id}',
    'GET /admin/content/{kind}/{id}/revisions',
    'GET /admin/users',
    'POST /admin/users',
    'POST /admin/users/{id}/access-code',
    'GET /admin/users/directory',
    'PATCH /admin/users/{id}',
    'DELETE /admin/users/{id}',
    'DELETE /admin/users/{id}/sessions',
    'POST /admin/users/{id}/email',
    'GET /admin/media',
    'POST /admin/media',
    'GET /admin/media/{id}/usage',
    'POST /admin/media/{id}/replace',
    'GET /admin/comments',
    'PATCH /admin/comments/{id}',
    'GET /admin/inbox',
    'GET /admin/inbox/search',
    'PATCH /admin/inbox/{id}',
    'POST /admin/inbox/{id}/reply',
    'PUT /admin/apps/{slug}',
    'PUT /admin/roles/{slug}',
    'PUT /admin/assignments/{id}',
    'GET /admin/audit',
    'GET /admin/email-logs',
    'GET /admin/diagnostics',
    'GET /admin/analytics',
    'GET /admin/jobs',
    'POST /admin/jobs/{id}/retry',
    'GET /admin/templates',
    'PUT /admin/templates/{id}',
    'GET /admin/usage',
    'GET /admin/export/{kind}',
  ],
  Platform: ['GET /health', 'GET /apps/{slug}/me', 'POST /analytics', 'GET /settings/public'],
}
const paths: Record<string, Record<string, unknown>> = {}
for (const [tag, endpoints] of Object.entries(groups))
  for (const route of endpoints) {
    const [method, path] = route.split(' ')
    const secured =
        tag === 'Administration' ||
        path.startsWith('/account') ||
        path === '/auth/me' ||
        path.startsWith('/following/') ||
        path === '/auth/github/link',
      schema =
        path === '/contact'
          ? 'Contact'
          : path.startsWith('/admin/content/') && ['POST', 'PUT'].includes(method)
            ? 'Entry'
            : path === '/admin/users/{id}' && method === 'PATCH'
              ? 'AccountUpdate'
              : undefined
    paths[path] ??= {}
    paths[path][method.toLowerCase()] = {
      tags: [tag],
      summary: method + ' ' + path,
      parameters: [
        ...(path === '/admin/export/{kind}'
          ? [
              {
                in: 'query',
                name: 'format',
                schema: { type: 'string', enum: ['file'] },
                description:
                  'Download a JSON file for content or inquiries, or a CSV file for active subscribers.',
              },
            ]
          : []),
        ...(path === '/admin/users/directory'
          ? [
              { in: 'query', name: 'page', schema: { type: 'integer', minimum: 1, default: 1 } },
              {
                in: 'query',
                name: 'sort',
                schema: { type: 'string', enum: ['newest', 'oldest'], default: 'newest' },
              },
              {
                in: 'query',
                name: 'q',
                description: 'Literal name or email search',
                schema: { type: 'string', maxLength: 120 },
              },
              {
                in: 'query',
                name: 'status',
                schema: {
                  type: 'string',
                  enum: ['all', 'verified', 'unverified', 'active', 'suspended'],
                },
              },
            ]
          : []),
        ...(['/admin/audit', '/admin/email-logs'].includes(path)
          ? [
              {
                in: 'query',
                name: 'page',
                description: 'Return a page of 25 records in an items/more envelope.',
                schema: { type: 'integer', minimum: 1, maximum: 1000 },
              },
              {
                in: 'query',
                name: 'q',
                description:
                  path === '/admin/audit'
                    ? 'Literal audit action search'
                    : 'Literal message type search',
                schema: { type: 'string', maxLength: 80 },
              },
              ...(path === '/admin/email-logs'
                ? [
                    {
                      in: 'query',
                      name: 'status',
                      schema: { type: 'string', enum: ['accepted', 'failed', 'unknown'] },
                    },
                  ]
                : []),
            ]
          : []),
        ...Array.from(path.matchAll(/\{(\w+)\}/g), (m) => ({
          name: m[1],
          in: 'path',
          required: true,
          schema: { type: 'string' },
        })),
        ...(!['GET', 'HEAD'].includes(method)
          ? [
              {
                name: 'X-Shefin-Request',
                in: 'header',
                required: true,
                schema: { type: 'string', enum: ['1'] },
              },
            ]
          : []),
      ],
      ...(secured ? { security: [{ session: [] }] } : {}),
      ...(schema
        ? {
            requestBody: {
              required: true,
              content: {
                'application/json': { schema: { $ref: '#/components/schemas/' + schema } },
              },
            },
          }
        : {}),
      responses: {
        200:
          path === '/admin/export/{kind}'
            ? {
                description:
                  'Complete snapshot. Returns the data envelope by default and an attachment with format=file.',
                content: { 'application/json': {}, 'text/csv': { schema: { type: 'string' } } },
              }
            : { description: 'Success envelope with data' },
        400: { description: 'Invalid input' },
        401: { description: 'Sign-in required' },
        403: { description: 'Origin, MFA or permission rejected' },
        429: { description: 'Rate or quota limit reached' },
      },
    }
  }
export const spec = {
  openapi: '3.1.0',
  info: { title: 'Shefin.dev platform API', version: '1.0.0' },
  servers: [{ url: '/api/v1' }],
  paths,
  components: {
    securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: '__Host-shefin' } },
    schemas: {
      Entry: z.toJSONSchema(entry, { io: 'input', unrepresentable: 'any' }),
      Contact: z.toJSONSchema(contact),
      AccountUpdate: {
        type: 'object',
        additionalProperties: false,
        minProperties: 1,
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 100 },
          email: { type: 'string', format: 'email', maxLength: 254 },
          password: {
            type: 'string',
            format: 'password',
            minLength: 12,
            maxLength: 128,
            writeOnly: true,
          },
          verified: { type: 'boolean' },
          suspended: { type: 'boolean' },
        },
        description:
          'Edit an ordinary account after recent sign-in. Credential and verification changes require an administrator.',
      },
    },
  },
}
export function mountDocs(app: Express) {
  app.get('/api/v1/openapi.json', (_req, res) => res.json(spec))
  app.use(
    '/docs',
    swagger.serve,
    swagger.setup(spec, { swaggerOptions: { supportedSubmitMethods: [] } }),
  )
}
