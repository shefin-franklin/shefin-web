import { lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import { NotFound } from '@shefin/ui'
import { Overview } from './pages/Overview'
import { Contents } from './pages/Contents'
import { Records } from './pages/Records'
import { OperationsLog } from './pages/operations/OperationsLog'
import { Inbox } from './pages/Inbox'
import { UserDirectory } from './pages/UserDirectory'

const MediaLibrary = lazy(() => import('./pages/MediaLibrary'))

const Analytics = lazy(() =>
  import('./pages/operations/Analytics').then((module) => ({ default: module.Analytics })),
)
const Access = lazy(() =>
  import('./pages/operations/Access').then((module) => ({ default: module.Access })),
)
const System = lazy(() =>
  import('./pages/operations/System').then((module) => ({ default: module.System })),
)
const Delivery = lazy(() =>
  import('./pages/operations/Delivery').then((module) => ({ default: module.Delivery })),
)
const Templates = lazy(() =>
  import('./pages/operations/Templates').then((module) => ({ default: module.Templates })),
)
const Usage = lazy(() =>
  import('./pages/operations/Usage').then((module) => ({ default: module.Usage })),
)

/** Dashboard routes are mounted only after the workspace access check. */
export function WorkspaceRoutes() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="/jobs" element={<Delivery />} />
      <Route path="/audit" element={<OperationsLog key="audit" kind="audit" />} />
      <Route path="/email-logs" element={<OperationsLog key="email-logs" kind="email-logs" />} />
      <Route path="/templates" element={<Templates />} />
      <Route path="/usage" element={<Usage />} />
      <Route path="/analytics" element={<Analytics />} />
      <Route path="/media" element={<MediaLibrary />} />
      <Route path="/system" element={<System />} />
      <Route path="/users" element={<UserDirectory />} />
      <Route path="/access" element={<Access />} />
      <Route path="/content/:kind" element={<Contents />} />
      <Route path="/inbox" element={<Inbox />} />
      {['comments', 'subscribers', 'apps', 'guestbook', 'roles', 'sessions'].map((n) => (
        <Route path={'/' + n} key={n} element={<Records key={n} name={n} />} />
      ))}
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
