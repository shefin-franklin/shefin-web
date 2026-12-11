import { IdentityFrame } from './IdentityFrame'
import { finishSignIn } from '../sessionDestination'
import { useSearchParams, Link } from 'react-router-dom'
import { api } from '@shefin/api-client'
import { authPath, destinationParams } from '@shefin/auth-client'
import { Field, Form, useData } from '@shefin/ui'

export function GithubStart({ link = false }: { link?: boolean }) {
  const [params] = useSearchParams()
  const status = useData<{ enabled: boolean }>('/auth/github/status')
  if (!status.data?.enabled) return null
  return (
    <Form
      label={link ? 'Link GitHub account' : 'Sign in with GitHub'}
      submit={async (d) => {
        const url = await api<string>('/auth/github/start', 'POST', {
          link,
          password: d.get('password') || undefined,
        })
        sessionStorage.setItem(
          'githubDestination',
          link
            ? new URLSearchParams({ app: 'auth', next: '/account/security' }).toString()
            : destinationParams(params).toString(),
        )
        location.assign(url)
      }}
    >
      {link ? (
        <Field name="password" type="password" label="Confirm password to link GitHub" />
      ) : null}
    </Form>
  )
}
export function AlternateLogin({ mode }: { mode: 'email' | 'confirm' | 'github' }) {
  const [p] = useSearchParams()
  const destination = destinationParams(p)
  const githubDestination =
    mode === 'github'
      ? new URLSearchParams(sessionStorage.getItem('githubDestination') || '')
      : null
  const next = githubDestination?.size ? destinationParams(githubDestination) : destination
  if (mode === 'github' && (!p.get('code') || !p.get('state')))
    return (
      <IdentityFrame title="GitHub sign-in was interrupted">
        <Link to={authPath('/login', next)}>Back to sign in</Link>
      </IdentityFrame>
    )
  return (
    <IdentityFrame
      title={
        mode === 'github'
          ? 'Finish GitHub sign-in'
          : mode === 'email'
            ? 'Sign in by email'
            : 'Enter your sign-in code'
      }
    >
      <Form
        key={mode}
        label={mode === 'email' ? 'Send sign-in code' : 'Continue'}
        submit={async (d) => {
          const body = Object.fromEntries(d)
          if (mode === 'email') {
            await api('/auth/email-login', 'POST', body)
            const params = new URLSearchParams(destination)
            params.set('email', String(body.email))
            location.assign(authPath('/email-login/confirm', params))
            return
          }
          if (mode === 'github') {
            await api('/auth/github/complete', 'POST', {
              authorizationCode: p.get('code'),
              state: p.get('state'),
              code: body.code || undefined,
            })
          } else
            await api('/auth/email-login/confirm', 'POST', {
              ...body,
              code: body.code || undefined,
            })
          if (mode === 'github') sessionStorage.removeItem('githubDestination')
          await finishSignIn(next)
        }}
      >
        {mode !== 'github' && (
          <Field name="email" type="email" label="Email address" value={p.get('email') || ''} />
        )}
        {mode === 'confirm' && <Field name="otp" label="Six-digit sign-in code" />}
        {mode !== 'email' && (
          <Field name="code" label="Authenticator or recovery code (if enabled)" required={false} />
        )}
      </Form>
      <div className="stack">
        {mode === 'confirm' && (
          <Link to={authPath('/email-login', p)}>Request another sign-in code</Link>
        )}
        <Link to={authPath('/login', next)}>Back to sign in</Link>
      </div>
    </IdentityFrame>
  )
}
