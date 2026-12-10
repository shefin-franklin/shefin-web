import { GithubStart } from './AlternateLogin'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@shefin/api-client'
import { authPath, destinationParams, returnTo } from '@shefin/auth-client'
import { Form, Field, Title } from '@shefin/ui'
import type { Identity } from '@shefin/types'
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
  const destination = destinationParams(p)
  const verify = route === 'verify-email'
  const linkTo = (path: string) => authPath(path, destination)
  return (
    <div className="authbox identity-entry">
      <Title kicker="Shefin.dev / Identity" title={authRoutes[route]}>
        {verify
          ? 'Enter the six-digit code we sent to your email to finish signing up.'
          : login
            ? 'Sign in to your Shefin.dev account.'
            : undefined}
      </Title>
      <div className="panel">
        <Form
          key={route}
          label={authRoutes[route]}
          submit={async (d) => {
            const body = Object.fromEntries(d)
            const result = await api<Identity | string>(
              '/auth/' + (login ? 'login' : route),
              'POST',
              {
                ...body,
                ...(login ? { code: body.code || undefined } : {}),
              },
            )
            if (login || (verify && typeof result === 'object' && result?.id)) {
              await client.invalidateQueries()
              const apps = await api<{ origin: string }[]>('/auth/apps')
              location.assign(
                returnTo(
                  destination,
                  apps.map((a) => a.origin),
                ),
              )
            } else if (['register', 'resend', 'forgot-password'].includes(route)) {
              const params = new URLSearchParams(destination)
              params.set('email', String(body.email))
              navigate(
                authPath(route === 'forgot-password' ? '/reset-password' : '/verify-email', params),
              )
            } else navigate(linkTo('/login'))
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
        </Form>
        <div className="stack">
          {login ? (
            <>
              <GithubStart />
              <Link to={linkTo('/email-login')}>Sign in by email code</Link>
              <Link to={linkTo('/register')}>Create an account</Link>
              <Link to={linkTo('/forgot-password')}>Forgot password?</Link>
            </>
          ) : (
            <Link to={linkTo('/login')}>Back to sign in</Link>
          )}
          {route === 'verify-email' && (
            <Link to={authPath('/resend', p)}>Resend verification code</Link>
          )}
        </div>
      </div>
    </div>
  )
}
