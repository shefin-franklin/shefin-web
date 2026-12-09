import { GithubStart } from './AlternateLogin'
import { useState } from 'react'
import { Form, Field, useData } from '@shefin/ui'
import { api } from '@shefin/api-client'
export default function Security() {
  const [uri, setUri] = useState(''),
    [codes, setCodes] = useState<string[]>([])
  const me = useData<{ githubLinked: boolean }>('/auth/me')
  const activity =
    useData<{ _id: string; action: string; createdAt: string }[]>('/account/activity')
  return (
    <div className="stack">
      <h2>Account security</h2>
      {me.data?.githubLinked ? (
        <Form
          label="Unlink GitHub"
          after={me.refetch}
          submit={(d) => api('/auth/github/link', 'DELETE', Object.fromEntries(d))}
        >
          <Field name="password" label="Confirm password to unlink GitHub" type="password" />
        </Form>
      ) : (
        <GithubStart link />
      )}
      <Form
        label="Change password"
        submit={(d) => api('/auth/password', 'POST', Object.fromEntries(d))}
        after={() => location.assign('/login')}
      >
        <Field name="current" type="password" label="Current password" />
        <Field name="password" type="password" label="New password (12 characters minimum)" />
      </Form>
      <details>
        <summary>Set up an authenticator</summary>
        {!uri ? (
          <Form
            label="Start enrollment"
            submit={async (d) => {
              setUri(await api<string>('/account/mfa/enroll', 'POST', Object.fromEntries(d)))
              return 'Add the secret to your authenticator.'
            }}
          >
            <Field name="password" label="Current password" type="password" />
          </Form>
        ) : codes.length ? (
          <>
            <p>Save these single-use recovery codes securely. Sign in again after saving them.</p>
            <pre>{codes.join('\n')}</pre>
            <a href="/login">Sign in</a>
          </>
        ) : (
          <>
            <p>Enter this secret in your authenticator.</p>
            <code>{new URL(uri).searchParams.get('secret')}</code>
            <Form
              label="Activate MFA"
              submit={async (d) => {
                setCodes(await api<string[]>('/account/mfa/confirm', 'POST', Object.fromEntries(d)))
                return 'MFA activated.'
              }}
            >
              <Field name="password" label="Current password" type="password" />
              <Field name="code" label="Authenticator code" />
            </Form>
          </>
        )}
      </details>
      <details>
        <summary>Change email address</summary>
        <Form
          label="Verify new address"
          submit={(d) => api('/account/email/request', 'POST', Object.fromEntries(d))}
        >
          <Field name="password" label="Current password" type="password" />
          <Field name="email" type="email" label="New email address" />
        </Form>
        <Form
          label="Confirm email change"
          submit={(d) => api('/account/email/confirm', 'POST', Object.fromEntries(d))}
          after={() => location.assign('/login')}
        >
          <Field name="password" label="Current password" type="password" />
          <Field name="code" label="Code sent to new address" />
        </Form>
      </details>
      <details>
        <summary>Recent activity</summary>
        {activity.data?.map((a) => (
          <p key={a._id}>
            {a.action} · {new Date(a.createdAt).toLocaleString()}
          </p>
        ))}
      </details>
    </div>
  )
}
export function Notices() {
  const q =
    useData<{ _id: string; message: string; read: boolean; createdAt: string }[]>('/notifications')
  return (
    <div>
      <h2>Notifications</h2>
      {q.data?.map((n) => (
        <p key={n._id}>
          {!n.read && <b>New · </b>}
          {n.message}
        </p>
      ))}
      <Form
        label="Mark all as read"
        after={q.refetch}
        submit={() => api('/notifications', 'PATCH')}
      >
        {null}
      </Form>
    </div>
  )
}
