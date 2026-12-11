import { z } from 'zod'
export const email = z.email().max(254).trim().toLowerCase()
export const password = z.string().min(12).max(128)
export const kinds = [
  'profile',
  'projects',
  'skills',
  'education',
  'experience',
  'certifications',
  'achievements',
  'resume',
  'links',
  'pages',
  'posts',
  'categories',
  'tags',
  'series',
] as const
export const kind = z.enum(kinds)
export const state = z.enum([
  'draft',
  'review',
  'scheduled',
  'published',
  'unlisted',
  'archived',
  'trashed',
])
export const entry = z
  .object({
    title: z.string().trim().min(1).max(200),
    slug: z.string().max(100).optional(),
    summary: z.string().max(2000).default(''),
    body: z.string().max(180000).default(''),
    bodyFormat: z.enum(['markdown', 'html']).default('markdown'),
    status: state.default('draft'),
    publishAt: z.coerce.date().optional(),
    tags: z.array(z.string().max(60)).max(30).default([]),
    category: z.string().max(100).default(''),
    series: z.string().max(100).default(''),
    author: z.string().max(100).default(''),
    featured: z.boolean().default(false),
    cover: z.union([z.url({ protocol: /^https$/ }), z.literal('')]).default(''),
    alt: z.string().max(300).default(''),
    order: z.number().int().default(0),
    fields: z
      .record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,59}$/), z.string().max(4000))
      .refine((v) => Object.keys(v).length <= 50)
      .default({}),
    commentsEnabled: z.boolean().default(true),
  })
  .strict()
  .refine((v) => v.status !== 'scheduled' || !!v.publishAt, 'Set the scheduled publication time.')
export const contact = z.object({
  name: z.string().trim().min(1).max(100),
  email,
  subject: z.string().trim().min(1).max(200),
  message: z.string().trim().min(5).max(6000),
  category: z.string().max(60),
  token: z.string().max(4096),
})
