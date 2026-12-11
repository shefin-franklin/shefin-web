import { UserRound, ShieldCheck, Monitor, PanelsTopLeft, Bell, LockKeyhole } from 'lucide-react'
import Security, { Notices } from './Security'
import { useEffect } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { loginLink } from '@shefin/auth-client'
import { api, origins } from '@shefin/api-client'
import { Sidebar, Loading, Form, Field, Title, useData, Feedback, NotFound } from '@shefin/ui'
import type { Identity } from '@shefin/types'
const accountLinks = {
  profile: UserRound,
  security: ShieldCheck,
  sessions: Monitor,
  apps: PanelsTopLeft,
  notifications: Bell,
  privacy: LockKeyhole,
}
function Sessions() {
  const q =
    useData<
      { _id: string; agent?: string; createdAt: string; expires: string; current: boolean }[]
    >('/auth/sessions')
  return (
    <>
      <h2>Active sessions</h2>
      {q.isPending && <Loading label="Loading sessions…" />}
      {q.error && <Feedback error={q.error} />}
      {q.data?.map((s) => (
        <div className="listitem" key={s._id}>
          <span>
            <strong>{s.current ? 'This session' : 'Other session'}</strong>
            <br />
            {s.agent || 'Unknown device'}
            <br />
            Signed in {new Date(s.createdAt).toLocaleString()}
            <br />
            Expires {new Date(s.expires).toLocaleString()}
          </span>
          <Form
            label={s.current ? 'Sign out here' : 'Revoke'}
            submit={() =>
              s.current ? api('/auth/logout', 'POST') : api('/auth/sessions/' + s._id, 'DELETE')
            }
            after={() => (s.current ? location.assign('/login') : q.refetch())}
          >
            {null}
          </Form>
        </div>
      ))}
      <Form
        label="Sign out everywhere"
        submit={() => api('/auth/sessions/all', 'DELETE')}
        after={() => location.assign('/login')}
      >
        {null}
      </Form>
    </>
  )
}
function Apps() {
  const q = useData<{ name: string; origin: string }[]>('/auth/apps')
  return (
    <>
      <h2>Applications</h2>
      {q.data?.map((a) => (
        <a className="listitem" key={a.origin} href={a.origin}>
          {a.name} ↗
        </a>
      ))}
    </>
  )
}
export function Account() {
  const q = useData<Identity>('/auth/me'),
    seg = useLocation().pathname.split('/')[2] || 'profile'
  useEffect(() => {
    if ((q.error as { status?: number } | null)?.status === 401) location.replace(loginLink())
  }, [q.error])
  if (q.isPending) return <Loading label="Loading account…" />
  if (q.error)
    return (
      <>
        <Title title="Account" />
        <Feedback error={q.error} />
        <Link to="/login" className="button">
          Sign in
        </Link>
      </>
    )
  const u = q.data
  return (
    <>
      <div className="identity-account-heading">
        <Title kicker="Account" title={u.name}>
          {u.email}
        </Title>
      </div>
      <div className="sidebarLayout identity-account-layout">
        <Sidebar label="Account navigation">
          {Object.entries(accountLinks).map(([s, Icon]) => (
            <NavLink key={s} to={'/account/' + s}>
              <Icon size={16} aria-hidden="true" /> {s}
            </NavLink>
          ))}
          {u.role !== 'user' && <a href={origins.admin}>Administration</a>}
          <Form
            label="Sign out"
            submit={() => api('/auth/logout', 'POST')}
            after={() => location.assign('/login')}
          >
            {null}
          </Form>
        </Sidebar>
        <section className={seg === 'security' ? 'identity-security-section' : 'panel'}>
          {seg === 'profile' ? (
            <>
              <Form
                after={q.refetch}
                submit={(d) => api('/auth/profile', 'PATCH', Object.fromEntries(d))}
              >
                <Field name="name" label="Display name" value={u.name} />
                <Field name="username" label="Username" value={u.username} required={false} />
              </Form>
              <Form label="Upload profile photo" submit={(d) => api('/account/avatar', 'POST', d)}>
                <label>
                  Profile photograph
                  <input
                    name="file"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    required
                  />
                </label>
              </Form>
            </>
          ) : seg === 'security' ? (
            <Security />
          ) : seg === 'sessions' ? (
            <Sessions />
          ) : seg === 'apps' ? (
            <Apps />
          ) : seg === 'notifications' ? (
            <>
              <Notices />
              <Form
                submit={(d) => api('/auth/profile', 'PATCH', { newsletter: !!d.get('newsletter') })}
              >
                <label>
                  <input type="checkbox" name="newsletter" defaultChecked={u.newsletter} />
                  Allow publication notifications
                </label>
              </Form>
            </>
          ) : seg === 'privacy' ? (
            <div className="stack">
              <h2>Account data</h2>
              <a href={origins.portfolio + '/privacy'}>Read the privacy policy</a>
              <h3>Download your data</h3>
              <Form
                label="Export account data"
                submit={async () => {
                  const data = await api('/auth/export'),
                    url = URL.createObjectURL(
                      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
                    ),
                    a = document.createElement('a')
                  a.href = url
                  a.download = 'shefin-account.json'
                  a.click()
                  setTimeout(() => URL.revokeObjectURL(url), 1000)
                  return 'Export downloaded.'
                }}
              >
                {null}
              </Form>
              <h3>Delete your account</h3>
              <Form
                label="Delete account"
                submit={async (d) => {
                  if (!confirm('Permanently delete your account?')) return 'Cancelled.'
                  await api('/auth/account', 'DELETE', { password: d.get('password') })
                  location.assign('/login')
                }}
              >
                <Field
                  name="password"
                  type="password"
                  label="Confirm password for account deletion"
                />
              </Form>
            </div>
          ) : (
            <NotFound />
          )}
        </section>
      </div>
    </>
  )
}
