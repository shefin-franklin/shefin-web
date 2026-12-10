import { Button } from './studio/ui/button'
import { WorkspaceShell } from './studio/WorkspaceShell'
import { Shield } from 'lucide-react'
import { Overview } from './pages/Overview'
import { Contents } from './pages/Contents'
import { Records } from './pages/Records'
import { Inbox } from './pages/Inbox'
import { UserDirectory } from './pages/UserDirectory'
import { useEffect, lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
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
export default function App() {
  const me = useData<Identity>('/auth/me')
  useEffect(() => {
    if ((me.error as { status?: number } | null)?.status === 401) location.replace(loginLink())
  }, [me.error])
  if (me.isPending) return <Loading label="Checking access…" />
  if (!me.data || (me.data.mfaEnabled !== false && !me.data.mfa) || me.data.role === 'user')
    return (
      <main className="studio-access">
        <div className="studio-access-card">
          <Shield aria-hidden="true" />
          <Title title="Administrator sign-in">
            Use your privileged account and authenticator to access the dashboard.
          </Title>
          <Button asChild>
            <a href={loginLink()}>Sign in securely</a>
          </Button>
          {me.error && (me.error as { status?: number }).status !== 401 && (
            <Feedback error={me.error} />
          )}
        </div>
      </main>
    )
  return (
    <WorkspaceShell user={me.data}>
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
