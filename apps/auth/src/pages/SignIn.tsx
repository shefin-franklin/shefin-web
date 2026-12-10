import { GithubStart } from './AlternateLogin'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@shefin/api-client'
import { returnTo } from '@shefin/auth-client'
import { Form, Field, Title } from '@shefin/ui'
export const authRoutes: Record<string, string> = {
  login: 'Sign in',
  register: 'Create an account',
  'verify-email': 'Verify your email',
  'forgot-password': 'Recover your account',
  'reset-password': 'Reset password',
  resend: 'Resend verification code',
  'verify-login': 'Sign in with MFA',
}
export function SignIn() {
  const route = useLocation().pathname.slice(1) || 'login',
    navigate = useNavigate(),
    [p] = useSearchParams(),
    client = useQueryClient()
  const login = route === 'login' || route === 'verify-login'
  return (
    <div className="authbox">
      <Title kicker="Shefin.dev / Identity" title={authRoutes[route]}>
        {login ? 'One account for the Shefin.dev ecosystem.' : undefined}
      </Title>
      <div className="panel">
        <Form
          key={route}
          label={authRoutes[route]}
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
