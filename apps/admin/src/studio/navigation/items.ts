import { Activity, BookOpen, BriefcaseBusiness, MessagesSquare, ShieldCheck } from 'lucide-react'

// Portfolio and journal pages share the /content/:kind editor route.
const contentPages = (...pages: string[]) => pages.map((page) => '/content/' + page)

/** Sidebar order and route membership for the expanded navigation and the icon rail. */
export const workspaceGroups = [
  {
    label: 'Portfolio',
    icon: BriefcaseBusiness,
    pages: contentPages(
      'profile',
      'pages',
      'projects',
      'skills',
      'education',
      'experience',
      'certifications',
      'achievements',
      'resume',
      'links',
    ),
  },
  {
    label: 'Journal',
    icon: BookOpen,
    pages: contentPages('posts', 'categories', 'tags', 'series'),
  },
  {
    label: 'Community',
    icon: MessagesSquare,
    pages: ['/media', '/comments', '/guestbook', '/inbox', '/subscribers'],
  },
  {
    label: 'Administration',
    icon: ShieldCheck,
    pages: ['/users', '/apps', '/roles', '/access', '/sessions'],
  },
  {
    label: 'Operations',
    icon: Activity,
    pages: ['/analytics', '/audit', '/email-logs', '/jobs', '/system', '/templates', '/usage'],
  },
]

// Keep the display and search labels in sync with the route slugs.
export const pageLabel = (path: string) =>
  path.slice(path.lastIndexOf('/') + 1).replaceAll('-', ' ')
