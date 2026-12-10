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
import { NavLink, Routes, Route } from 'react-router-dom'
import { loginLink } from '@shefin/auth-client'
import { Sidebar, Loading, Feedback, Title, useData, NotFound } from '@shefin/ui'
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
        <input
          className="rail-search"
          type="search"
          aria-label="Find a workspace page"
          placeholder="Find a page…"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      </div>
      {'overview'.includes(query) && (
        <NavLink to="/" end>
          <LayoutDashboard size={16} aria-hidden="true" /> Overview
        </NavLink>
      )}
      {matches.map(([label, items]) => {
        const Icon = groupIcons[label as keyof typeof groupIcons]
        return (
          <nav className="sidebarGroup" aria-label={label} key={label}>
            <h2>
              <Icon size={15} aria-hidden="true" />
              {label}
            </h2>
            {items.map((k) => (
              <NavLink key={k} to={kinds.includes(k) ? '/content/' + k : '/' + k}>
                {k.replaceAll('-', ' ')}
              </NavLink>
            ))}
          </nav>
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
        <a className="button" href={loginLink()}>
          Sign in securely
        </a>
        {me.error && (me.error as { status?: number }).status !== 401 && (
          <Feedback error={me.error} />
        )}
      </>
    )
  return (
    <>
      <div className="sidebarLayout">
        <Sidebar label="Workspace navigation">
          <WorkspaceLinks />
        </Sidebar>
        <section className="workspace-content">
          <Title title="Workspace" />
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
        </section>
      </div>
    </>
  )
}
