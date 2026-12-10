import { Role } from '../models/models.js'
export const permissions = [
  'portfolio:manage',
  'projects:manage',
  'blog:manage',
  'blog:create',
  'blog:update-own',
  'comments:moderate',
  'users:manage',
  'apps:manage',
  'roles:manage',
  'media:manage',
  'contact:manage',
  'newsletter:manage',
  'analytics:read',
  'audit:read',
  'settings:manage',
  'overview:read',
] as const
export async function grants(role: string) {
  if (role === 'admin') return [...permissions]
  if (role === 'author') return ['blog:create', 'blog:update-own']
  if (role === 'editor')
    return ['portfolio:manage', 'projects:manage', 'blog:manage', 'media:manage']
  if (role === 'moderator') return ['comments:moderate']
  if (role === 'user') return []
  return (await Role.findOne({ slug: role }))?.permissions || []
}
export function requirement(path: string) {
  const [, module, kind] = path.split('/')
  if (module === 'content')
    return kind === 'projects'
      ? 'projects:manage'
      : ['posts', 'categories', 'tags', 'series'].includes(kind)
        ? 'blog:manage'
        : 'portfolio:manage'
  return (
    {
      overview: 'overview:read',
      dashboard: 'overview:read',
      usage: 'settings:manage',
      templates: 'settings:manage',
      comments: 'comments:moderate',
      guestbook: 'comments:moderate',
      users: 'users:manage',
      apps: 'apps:manage',
      roles: 'roles:manage',
      assignments: 'roles:manage',
      media: 'media:manage',
      inbox: 'contact:manage',
      subscribers: 'newsletter:manage',
      analytics: 'analytics:read',
      audit: 'audit:read',
      'email-logs': 'audit:read',
      diagnostics: 'settings:manage',
      jobs: 'settings:manage',
      sessions: 'users:manage',
      settings: 'settings:manage',
      export:
        kind === 'subscribers'
          ? 'newsletter:manage'
          : kind === 'inbox'
            ? 'contact:manage'
            : 'settings:manage',
    } as Record<string, string>
  )[module]
}
