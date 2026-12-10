import { useSearchParams, Link } from 'react-router-dom'
import { api } from '@shefin/api-client'
import { returnTo } from '@shefin/auth-client'
import { Field, Form, Title, useData } from '@shefin/ui'

export function GithubStart({ link = false }: { link?: boolean }) {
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
          'githubReturn',
          link
            ? location.origin + '/account/security'
            : new URLSearchParams(location.search).get('returnTo') || '',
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
  if (mode === 'github' && (!p.get('code') || !p.get('state')))
    return (
      <div className="authbox">
        <Title title="GitHub sign-in was interrupted" />
        <Link to="/login">Back to sign in</Link>
      </div>
    )
  return (
    <div className="authbox">
      <Title
        title={
          mode === 'github'
            ? 'Finish GitHub sign-in'
            : mode === 'email'
              ? 'Sign in by email'
              : 'Enter your sign-in code'
        }
      />
      <Form
        key={mode}
        label={mode === 'email' ? 'Send sign-in code' : 'Continue'}
        submit={async (d) => {
          const body = Object.fromEntries(d)
          if (mode === 'email') {
            await api('/auth/email-login', 'POST', body)
            location.assign(
              '/email-login/confirm?' +
                new URLSearchParams({
                  email: String(body.email),
                  returnTo: p.get('returnTo') || '',
                }),
            )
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
          const apps = await api<{ origin: string }[]>('/auth/apps')
          const target =
            mode === 'github' ? sessionStorage.getItem('githubReturn') : p.get('returnTo')
          if (mode === 'github') sessionStorage.removeItem('githubReturn')
          location.replace(
            returnTo(
              target,
              apps.map((a) => a.origin),
            ),
          )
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
      {mode === 'confirm' && (
        <Link to={'/email-login?' + p.toString()}>Request another sign-in code</Link>
      )}
      <Link to={'/login?' + new URLSearchParams({ returnTo: p.get('returnTo') || '' })}>
        Back to sign in
      </Link>
    </div>
  )
}
