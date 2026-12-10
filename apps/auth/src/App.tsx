import { AlternateLogin, GithubStart } from './AlternateLogin'
import Security, { Notices } from './Security'
import { useEffect } from 'react'
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api, origins } from '@shefin/api-client'
import { returnTo } from '@shefin/auth-client'
import { Form, Field, Title, useData, Feedback, NotFound } from '@shefin/ui'
import type { Identity } from '@shefin/types'
const names: Record<string, string> = {
  login: 'Sign in',
  register: 'Create an account',
  'verify-email': 'Verify your email',
  'forgot-password': 'Recover your account',
  'reset-password': 'Reset password',
  resend: 'Resend verification code',
  'verify-login': 'Sign in with MFA',
}
function Gate() {
  const route = useLocation().pathname.slice(1) || 'login',
    navigate = useNavigate(),
    [p] = useSearchParams(),
    client = useQueryClient()
  const login = route === 'login' || route === 'verify-login'
  return (
    <div className="authbox">
      <Title kicker="Shefin.dev / Identity" title={names[route]}>
        {login ? 'One account for the Shefin.dev ecosystem.' : undefined}
      </Title>
      <div className="panel">
        <Form
          key={route}
          label={names[route]}
          submit={async (d) => {
            const body = Object.fromEntries(d)
            const result = await api('/auth/' + (login ? 'login' : route), 'POST', {
              ...body,
              ...(login ? { remember: !!d.get('remember'), code: body.code || undefined } : {}),
            })
            if (login) {
              await client.invalidateQueries()
              const apps = await api<{ origin: string }[]>('/auth/apps')
              location.assign(
                returnTo(
                  p.get('returnTo'),
                  apps.map((a) => a.origin),
                ),
              )
            } else if (['register', 'resend', 'forgot-password'].includes(route)) {
              navigate(
                '/' +
                  (route === 'forgot-password' ? 'reset-password' : 'verify-email') +
                  '?email=' +
                  encodeURIComponent(String(body.email)),
              )
            } else navigate('/login')
            return result
          }}
        >
          {route === 'register' && <Field name="name" label="Display name" />}
          <Field name="email" label="Email address" type="email" value={p.get('email') || ''} />
          {(login || route === 'register' || route === 'reset-password') && (
            <label>
              Password
              <input
                type="password"
                name="password"
                required
                minLength={login ? 1 : 12}
                maxLength={128}
                autoComplete={login ? 'current-password' : 'new-password'}
              />
            </label>
          )}
          {(login || route === 'verify-email' || route === 'reset-password') && (
            <label>
              {login ? 'Authenticator or recovery code (if enabled)' : 'Six-digit email code'}
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern={login ? '[0-9]{6}|[a-zA-Z0-9_\\-]{16}' : '[0-9]{6}'}
                name="code"
                required={!login}
              />
            </label>
          )}
          {login && (
            <label>
              <input type="checkbox" name="remember" />
              Remember this device
            </label>
          )}
        </Form>
        <div className="stack">
          {login ? (
            <>
              <GithubStart />
              <Link to={'/email-login?' + p.toString()}>Sign in by email code</Link>
              <Link to="/register">Create an account</Link>
              <Link to="/forgot-password">Forgot password?</Link>
            </>
          ) : (
            <Link to="/login">Back to sign in</Link>
          )}
          {route === 'verify-email' && <Link to="/resend">Resend verification code</Link>}
        </div>
      </div>
    </div>
  )
}
function Sessions() {
  const q = useData<{ _id: string; agent: string; createdAt: string }[]>('/auth/sessions')
  return (
    <>
      <h2>Active sessions</h2>
      {q.data?.map((s) => (
        <div className="listitem" key={s._id}>
          <span>
            {s.agent}
            <br />
            {new Date(s.createdAt).toLocaleString()}
          </span>
          <Form
            label="Revoke"
            submit={() => api('/auth/sessions/' + s._id, 'DELETE')}
            after={q.refetch}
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
function Account() {
  const q = useData<Identity>('/auth/me'),
    seg = useLocation().pathname.split('/')[2] || 'profile'
  useEffect(() => {
    if ((q.error as { status?: number } | null)?.status === 401)
      location.replace('/login?returnTo=' + encodeURIComponent(location.href))
  }, [q.error])
  if (q.isPending) return <p>Loading account…</p>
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
      <Title kicker="Account" title={u.name}>
        {u.email}
      </Title>
      <div className="sidebarLayout">
        <aside className="sidebar" aria-label="Account navigation">
          <h2 className="sidebarLabel">My account</h2>
          {['profile', 'security', 'sessions', 'apps', 'notifications', 'privacy'].map((s) => (
            <NavLink key={s} to={'/account/' + s}>
              {s}
            </NavLink>
          ))}
          {u.role !== 'user' && <a href={origins.admin}>Administration ↗</a>}
          <Form
            label="Sign out"
            submit={() => api('/auth/logout', 'POST')}
            after={() => location.assign('/login')}
          >
            {null}
          </Form>
        </aside>
        <section className="panel">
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
            <>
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
            </>
          ) : (
            <NotFound />
          )}
        </section>
      </div>
    </>
  )
}
export default function App() {
  return (
    <Routes>
      {['/', ...Object.keys(names).map((k) => '/' + k)].map((p) => (
        <Route key={p} path={p} element={<Gate />} />
      ))}
      <Route path="/email-login" element={<AlternateLogin mode="email" />} />
      <Route path="/email-login/confirm" element={<AlternateLogin mode="confirm" />} />
      <Route path="/github/callback" element={<AlternateLogin mode="github" />} />
      <Route path="/account/*" element={<Account />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
