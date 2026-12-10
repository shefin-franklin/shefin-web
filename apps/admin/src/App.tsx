import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from './studio/ui/sidebar'
import { Button } from './studio/ui/button'
import { Input } from './studio/ui/input'
import { WorkspaceShell } from './studio/WorkspaceShell'
import {
  LayoutDashboard,
  BriefcaseBusiness,
  BookOpen,
  MessagesSquare,
  ShieldCheck,
  Activity,
  Search,
} from 'lucide-react'
import { Overview } from './pages/Overview'
import { Contents } from './pages/Contents'
import { Records } from './pages/Records'
import { Inbox } from './pages/Inbox'
import { UserDirectory } from './pages/UserDirectory'
import { useEffect, useState, lazy } from 'react'
import { NavLink, Routes, Route, useLocation } from 'react-router-dom'
import { loginLink } from '@shefin/auth-client'
import { Loading, Feedback, Title, useData, NotFound } from '@shefin/ui'
import type { Identity } from '@shefin/types'
const MediaLibrary = lazy(() => import('./pages/MediaLibrary'))

const Analytics = lazy(() => import('./pages/System').then((m) => ({ default: m.Analytics }))),
  System = lazy(() => import('./pages/System').then((m) => ({ default: m.System }))),
  Access = lazy(() => import('./pages/System').then((m) => ({ default: m.Access })))
const Delivery = lazy(() => import('./pages/System').then((m) => ({ default: m.Delivery }))),
  Templates = lazy(() => import('./pages/System').then((m) => ({ default: m.Templates }))),
  Usage = lazy(() => import('./pages/System').then((m) => ({ default: m.Usage })))
const kinds = [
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
  'posts',
  'categories',
  'tags',
  'series',
]
const navigation = {
  Portfolio: kinds.slice(0, 10),
  Journal: kinds.slice(10),
  Community: ['media', 'comments', 'guestbook', 'inbox', 'subscribers'],
  Administration: ['users', 'apps', 'roles', 'access', 'sessions'],
  Operations: ['analytics', 'audit', 'email-logs', 'jobs', 'system', 'templates', 'usage'],
}
const groupIcons = {
  Portfolio: BriefcaseBusiness,
  Journal: BookOpen,
  Community: MessagesSquare,
  Administration: ShieldCheck,
  Operations: Activity,
}
function WorkspaceLinks() {
  const [filter, setFilter] = useState('')
  const { pathname } = useLocation()
  const query = filter.trim().toLowerCase()
  const matches = Object.entries(navigation)
    .map(([group, items]): [string, string[]] => [
      group,
      items.filter(
        (item) => group.toLowerCase().includes(query) || item.replaceAll('-', ' ').includes(query),
      ),
    ])
    .filter(([, items]) => items.length)
  return (
    <>
      <div className="railSearchBox">
        <Search size={16} aria-hidden="true" />
        <Input
          className="pl-8"
          type="search"
          aria-label="Find a workspace page"
          placeholder="Find a page…"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      </div>
      {'overview'.includes(query) && (
        <SidebarMenuButton asChild isActive={pathname === '/'}>
          <NavLink to="/" end>
            <LayoutDashboard size={16} aria-hidden="true" /> Overview
          </NavLink>
        </SidebarMenuButton>
      )}
      {matches.map(([label, items]) => {
        const Icon = groupIcons[label as keyof typeof groupIcons]
        return (
          <SidebarGroup key={label}>
            <nav aria-label={label} className="flex flex-col items-stretch gap-0">
              <SidebarGroupLabel>
                <Icon aria-hidden="true" />
                {label}
              </SidebarGroupLabel>
              <SidebarMenu>
                {items.map((k) => {
                  const to = kinds.includes(k) ? '/content/' + k : '/' + k
                  return (
                    <SidebarMenuItem key={k}>
                      <SidebarMenuButton asChild isActive={pathname === to}>
                        <NavLink to={to}>{k.replaceAll('-', ' ')}</NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </nav>
          </SidebarGroup>
        )
      })}
      {!matches.length && !'overview'.includes(query) && <p role="status">No matching pages.</p>}
    </>
  )
}
export default function App() {
  const me = useData<Identity>('/auth/me')
  useEffect(() => {
    if ((me.error as { status?: number } | null)?.status === 401) location.replace(loginLink())
  }, [me.error])
  if (me.isPending) return <Loading label="Checking access…" />
  if (!me.data || (me.data.mfaEnabled !== false && !me.data.mfa) || me.data.role === 'user')
    return (
      <>
        <Title kicker="Administration" title="Administrator sign-in">
          Use your privileged account and authenticator to access the dashboard.
        </Title>
        <Button asChild>
          <a href={loginLink()}>Sign in securely</a>
        </Button>
        {me.error && (me.error as { status?: number }).status !== 401 && (
          <Feedback error={me.error} />
        )}
      </>
    )
  return (
    <WorkspaceShell name={me.data.name || 'Administrator'} links={<WorkspaceLinks />}>
      <h1 className="studio-heading">Workspace</h1>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="/jobs" element={<Delivery />} />
        <Route path="/templates" element={<Templates />} />
        <Route path="/usage" element={<Usage />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/media" element={<MediaLibrary />} />
        <Route path="/system" element={<System />} />
        <Route path="/users" element={<UserDirectory />} />
        <Route path="/access" element={<Access />} />
        <Route path="/content/:kind" element={<Contents />} />
        <Route path="/inbox" element={<Inbox />} />
        {[
          'comments',
          'subscribers',
          'apps',
          'audit',
          'email-logs',
          'guestbook',
          'roles',
          'sessions',
        ].map((n) => (
          <Route path={'/' + n} key={n} element={<Records key={n} name={n} />} />
        ))}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </WorkspaceShell>
  )
}
