import { IdentityFrame } from './IdentityFrame'
import { finishSignIn } from '../sessionDestination'
import { GithubStart } from './AlternateLogin'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@shefin/api-client'
import { authPath, destinationParams } from '@shefin/auth-client'
import { Form, Field } from '@shefin/ui'
import type { Identity } from '@shefin/types'
export const authRoutes: Record<string, string> = {
  login: 'Sign in',
  register: 'Create an account',
  'verify-email': 'Verify your email',
  'forgot-password': 'Recover your account',
  'reset-password': 'Reset password',
  resend: 'Resend verification code',
  'verify-login': 'Sign in with MFA',
  'access-code': 'Sign in with an access code',
}
export function SignIn() {
  const location = useLocation()
  const route = location.pathname.slice(1) || 'login',
    navigate = useNavigate(),
    [p] = useSearchParams(),
    client = useQueryClient()
  const reset = new URLSearchParams(
    ['reset-password', 'verify-email'].includes(route) ? location.hash.slice(1) : '',
  )
  const resetCode = reset.get('code') || ''
  const login = route === 'login' || route === 'verify-login'
  const destination = destinationParams(p)
  const access = route === 'access-code'
  const verify = route === 'verify-email'
  const linkTo = (path: string) => authPath(path, destination)
  return (
    <IdentityFrame
      title={authRoutes[route]}
      description={
        verify
          ? 'Enter the six-digit code sent to your email.'
          : access
            ? 'Enter the one-time code provided by your administrator.'
            : login
              ? 'Sign in to your Shefin.dev account.'
              : undefined
      }
    >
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
              ...(login || access ? { code: body.code || undefined } : {}),
            },
          )
          if (login || access || (verify && typeof result === 'object' && result?.id)) {
            await client.invalidateQueries()
            await finishSignIn(destination)
          } else if (['register', 'resend', 'forgot-password'].includes(route)) {
            const params = new URLSearchParams(destination)
            params.set('email', String(body.email))
            navigate(
              authPath(route === 'forgot-password' ? '/reset-password' : '/verify-email', params),
            )
          } else navigate(linkTo('/login'), { replace: verify || route === 'reset-password' })
          return result
        }}
      >
        {route === 'register' && <Field name="name" label="Display name" />}
        <Field
          name="email"
          label="Email address"
          type="email"
          value={reset.get('email') || p.get('email') || ''}
        />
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
        {access && (
          <label>
            Access code
            <input
              name="accessCode"
              autoComplete="one-time-code"
              minLength={24}
              maxLength={24}
              required
            />
          </label>
        )}
        {(login || access || route === 'verify-email' || route === 'reset-password') && (
          <label>
            {login || access
              ? 'Authenticator or recovery code (if enabled)'
              : 'Six-digit email code'}
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern={login || access ? '[0-9]{6}|[a-zA-Z0-9_\\-]{16}' : '[0-9]{6}'}
              name="code"
              defaultValue={/^\d{6}$/.test(resetCode) ? resetCode : undefined}
              required={!login && !access}
            />
          </label>
        )}
      </Form>
      <div className="stack">
        {login ? (
          <>
            <GithubStart />
            <Link to={linkTo('/email-login')}>Sign in by email code</Link>
            <Link to={linkTo('/access-code')}>Use an administrator access code</Link>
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
    </IdentityFrame>
  )
}
