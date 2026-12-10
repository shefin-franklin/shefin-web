import { Inbox } from './Inbox'
import { UserDirectory } from './UserDirectory'
import { useEffect, useState, lazy, Suspense } from 'react'
import { NavLink, Routes, Route, useParams } from 'react-router-dom'
import { api } from '@shefin/api-client'
import { loginLink } from '@shefin/auth-client'
import {
  Sidebar,
  Loading,
  Form,
  Field,
  Feedback,
  Title,
  Empty,
  useData,
  NotFound,
} from '@shefin/ui'
import type { Entry, Identity } from '@shefin/types'
const MediaLibrary = lazy(() => import('./MediaLibrary'))
const Editor = lazy(() => import('./Editor').then((m) => ({ default: m.Editor })))
const Analytics = lazy(() => import('./System').then((m) => ({ default: m.Analytics }))),
  System = lazy(() => import('./System').then((m) => ({ default: m.System }))),
  Access = lazy(() => import('./System').then((m) => ({ default: m.Access })))
const Delivery = lazy(() => import('./System').then((m) => ({ default: m.Delivery }))),
  Templates = lazy(() => import('./System').then((m) => ({ default: m.Templates }))),
  Usage = lazy(() => import('./System').then((m) => ({ default: m.Usage })))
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
function Overview() {
  const q = useData<Record<string, number>>('/admin/overview'),
    recent = useData<{
      newUsers: number
      events: { _id: string; action: string; createdAt: string }[]
    }>('/admin/dashboard')
  return (
    <>
      <h2>Overview</h2>
      <div className="metrics">
        {Object.entries(q.data || {}).map(([k, v]) => (
          <div className="panel" key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      {q.error && <Feedback error={q.error} />}
      <section className="section">
        <h2>Recent activity</h2>
        {recent.data && <p>{recent.data.newUsers} registrations in the last seven days.</p>}
        {recent.data?.events.map((a) => (
          <div className="listitem" key={a._id}>
            {a.action}
            <span>{new Date(a.createdAt).toLocaleString()}</span>
          </div>
        ))}
      </section>
    </>
  )
}
function Contents() {
  const { kind = 'posts' } = useParams()
  return <Entries key={kind} kind={kind} />
}
function Entries({ kind }: { kind: string }) {
  const [selected, select] = useState<string[]>([]),
    [copy, setCopy] = useState<Entry | null>(null),
    [edit, setEdit] = useState<Entry | 'new' | null>(null),
    [page, paginate] = useState(1),
    [search, find] = useState(''),
    q = useData<Entry[]>(
      '/admin/content/' + kind + '?page=' + page + '&q=' + encodeURIComponent(search),
    )
  return edit ? (
    <Suspense fallback={<Loading label="Loading editor…" />}>
      <Editor
        kind={kind}
        entry={edit === 'new' ? undefined : edit}
        initial={copy || undefined}
        done={() => {
          setEdit(null)
          setCopy(null)
          q.refetch()
        }}
      />
    </Suspense>
  ) : (
    <>
      <div className="sectionHead">
        <h2>{kind}</h2>
        <button className="button" onClick={() => setEdit('new')}>
          Create entry
        </button>
      </div>
      <label>
        Search entries
        <input
          type="search"
          value={search}
          onChange={(e) => {
            find(e.target.value)
            paginate(1)
          }}
        />
      </label>
      {q.error ? (
        <Feedback error={q.error} />
      ) : q.data?.length ? (
        q.data.map((e) => (
          <div className="listitem" key={e._id}>
            <label>
              <input
                aria-label={'Select ' + e.title}
                type="checkbox"
                checked={selected.includes(e._id)}
                onChange={(ev) =>
                  select(
                    ev.target.checked
                      ? [...selected, e._id]
                      : selected.filter((id) => id !== e._id),
                  )
                }
              />
            </label>
            <div>
              <small>{e.status}</small>
              <br />
              {e.title}
            </div>
            <div className="row">
              <button onClick={() => setEdit(e)}>Edit</button>
              <button
                onClick={() => {
                  setCopy({ ...e, title: e.title + ' (copy)', slug: '', status: 'draft' })
                  setEdit('new')
                }}
              >
                Duplicate
              </button>
              {e.status === 'trashed' && (
                <Form
                  label="Delete permanently"
                  submit={async () => {
                    if (!confirm('Permanently delete this trashed entry and its revisions?'))
                      return 'Cancelled.'
                    await api('/admin/content/' + kind + '/' + e._id, 'DELETE', {
                      confirm: 'DELETE',
                    })
                    q.refetch()
                  }}
                >
                  {null}
                </Form>
              )}
            </div>
          </div>
        ))
      ) : (
        <Empty>{q.isPending ? 'Loading entries…' : 'No entries yet.'}</Empty>
      )}
      {selected.length > 0 && (
        <Form
          label={'Update ' + selected.length + ' selected'}
          submit={async (d) => {
            if (!confirm('Apply this status to the selected entries?')) return 'Cancelled.'
            await api('/admin/content/' + kind + '/bulk', 'POST', {
              ids: selected,
              status: d.get('status'),
            })
            select([])
            q.refetch()
          }}
        >
          <label>
            Bulk status
            <select name="status">
              {['draft', 'review', 'published', 'archived', 'trashed'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </Form>
      )}
      <div className="actions">
        <button disabled={page <= 1} onClick={() => paginate(page - 1)}>
          Previous
        </button>
        <button disabled={q.data?.length !== 30} onClick={() => paginate(page + 1)}>
          Next
        </button>
      </div>
    </>
  )
}
type Row = Record<string, string | boolean | number>
function Records({ name }: { name: string }) {
  const q = useData<Row[]>('/admin/' + name)
  return (
    <>
      <h2>{name}</h2>
      {name === 'apps' && (
        <Form
          label="Register application"
          after={q.refetch}
          submit={(d) =>
            api('/admin/apps/' + encodeURIComponent(String(d.get('slug'))), 'PUT', {
              name: d.get('name'),
              origin: d.get('origin'),
              enabled: !!d.get('enabled'),
              description: d.get('description'),
              features: String(d.get('features') || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              requiredPermissions: String(d.get('permissions') || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              maintenance: !!d.get('maintenance'),
              visible: !!d.get('visible'),
            })
          }
        >
          <Field name="name" label="Application name" />
          <Field name="slug" label="Slug" />
          <Field name="origin" label="HTTPS origin" type="url" />
          <Field name="description" label="Description" required={false} />
          <Field name="features" label="Enabled features (comma-separated)" required={false} />
          <Field
            name="permissions"
            label="Required app grants (comma-separated)"
            required={false}
          />
          <label>
            <input type="checkbox" name="maintenance" />
            Maintenance
          </label>
          <label>
            <input type="checkbox" name="visible" defaultChecked />
            Visible in account directory
          </label>
          <label>
            <input type="checkbox" name="enabled" defaultChecked />
            Enabled
          </label>
        </Form>
      )}
      {q.isPending ? (
        <Loading label="Loading…" />
      ) : q.error ? (
        <Feedback error={q.error} />
      ) : q.data.length ? (
        q.data.map((r) => (
          <div className="panel" key={String(r._id)}>
            {Object.entries(r)
              .filter(([k]) => !['_id', '__v'].includes(k))
              .map(([k, v]) => (
                <p key={k}>
                  <b>{k} </b>
                  {String(v)}
                </p>
              ))}
            {(name === 'comments' || name === 'guestbook') && (
              <Form
                after={q.refetch}
                submit={(d) => api('/admin/' + name + '/' + r._id, 'PATCH', Object.fromEntries(d))}
              >
                <label>
                  Moderation
                  <select name="status" defaultValue={String(r.status)}>
                    <option>pending</option>
                    <option>approved</option>
                    <option>removed</option>
                  </select>
                </label>
              </Form>
            )}
          </div>
        ))
      ) : (
        <Empty>No records yet.</Empty>
      )}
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
      <Title kicker="Administration" title="Workspace" />
      <div className="sidebarLayout">
        <Sidebar label="Workspace navigation">
          <NavLink to="/" end>
            Overview
          </NavLink>
          {Object.entries({
            Portfolio: kinds.slice(0, 10),
            Journal: kinds.slice(10),
            Community: ['media', 'comments', 'guestbook', 'inbox', 'subscribers'],
            Administration: ['users', 'apps', 'roles', 'access', 'sessions'],
            Operations: [
              'analytics',
              'audit',
              'email-logs',
              'jobs',
              'system',
              'templates',
              'usage',
            ],
          }).map(([label, items]) => (
            <nav className="sidebarGroup" aria-label={label} key={label}>
              <h2>{label}</h2>
              {items.map((k) => (
                <NavLink key={k} to={kinds.includes(k) ? '/content/' + k : '/' + k}>
                  {k.replaceAll('-', ' ')}
                </NavLink>
              ))}
            </nav>
          ))}
        </Sidebar>
        <section>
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
