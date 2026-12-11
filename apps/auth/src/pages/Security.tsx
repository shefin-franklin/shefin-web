import { GithubStart } from './AlternateLogin'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Clock3, Github, KeyRound, Mail, Monitor, ShieldCheck } from 'lucide-react'
import { Empty, Feedback, Form, Field, Loading, useData } from '@shefin/ui'
import { api } from '@shefin/api-client'

function SecuritySection({
  title,
  children,
  icon: Icon,
  status,
}: {
  title: string
  children: ReactNode
  icon: typeof ShieldCheck
  status?: string
}) {
  return (
    <details className="identity-security-card">
      <summary>
        <Icon aria-hidden="true" size={18} />
        <h3>{title}</h3>
        {status && <span className="identity-security-status">{status}</span>}
        <ChevronDown className="identity-security-chevron" aria-hidden="true" size={16} />
      </summary>
      <div className="identity-security-content">{children}</div>
    </details>
  )
}

export default function Security() {
  const [uri, setUri] = useState(''),
    [codes, setCodes] = useState<string[]>([])
  const me = useData<{ githubLinked: boolean; mfaEnrolled?: boolean; mfaEnabled?: boolean }>(
    '/auth/me',
  )
  const github = useData<{ enabled: boolean }>('/auth/github/status')
  const activity =
    useData<{ _id: string; action: string; createdAt: string }[]>('/account/activity')
  const enrolled = !!me.data?.mfaEnrolled || codes.length > 0
  const authenticatorStatus =
    me.data?.mfaEnabled === false ? 'Disabled' : enrolled ? 'Enabled' : 'Not set up'

  return (
    <div className="identity-security">
      <div className="identity-security-heading">
        <h2>Account security</h2>
        <Link to="/account/sessions" className="identity-security-sessions">
          <Monitor size={16} aria-hidden="true" /> Manage sessions
        </Link>
      </div>

      <SecuritySection title="Authenticator" status={authenticatorStatus} icon={ShieldCheck}>
        {codes.length ? (
          <>
            <p>Save these single-use recovery codes securely. Sign in again after saving them.</p>
            <pre className="identity-security-secret">{codes.join('\n')}</pre>
            <Link to="/login">Sign in again</Link>
          </>
        ) : enrolled ? (
          <p>
            {me.data?.mfaEnabled === false
              ? 'Your authenticator is set up. The site has paused verification.'
              : 'Your account is protected by an authenticator. Keep your recovery codes somewhere safe.'}
          </p>
        ) : uri ? (
          <>
            <p>Add this setup key to your authenticator, then enter its six-digit code.</p>
            <code className="identity-security-secret">
              {new URL(uri).searchParams.get('secret')}
            </code>
            <Form
              label="Activate MFA"
              submit={async (d) => {
                setCodes(await api<string[]>('/account/mfa/confirm', 'POST', Object.fromEntries(d)))
                setUri('')
              }}
            >
              <label>
                Current password
                <input name="password" type="password" autoComplete="current-password" required />
              </label>
              <label>
                Authenticator code
                <input
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                />
              </label>
            </Form>
            <button type="button" onClick={() => setUri('')}>
              Restart setup
            </button>
          </>
        ) : (
          <Form
            label="Start enrollment"
            submit={async (d) => {
              setUri(await api<string>('/account/mfa/enroll', 'POST', Object.fromEntries(d)))
            }}
          >
            <label>
              Current password
              <input name="password" type="password" autoComplete="current-password" required />
            </label>
          </Form>
        )}
      </SecuritySection>

      <SecuritySection title="Password" icon={KeyRound}>
        <Form
          label="Change password"
          submit={(d) => api('/auth/password', 'POST', Object.fromEntries(d))}
          after={() => location.assign('/login')}
        >
          <label>
            Current password
            <input name="current" type="password" autoComplete="current-password" required />
          </label>
          <label>
            New password (12 characters minimum)
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
            />
          </label>
        </Form>
      </SecuritySection>

      <SecuritySection
        title="GitHub sign-in"
        icon={Github}
        status={me.data?.githubLinked ? 'Linked' : github.data?.enabled ? 'Not linked' : undefined}
      >
        {me.data?.githubLinked ? (
          <Form
            label="Unlink GitHub"
            after={me.refetch}
            submit={(d) => api('/auth/github/link', 'DELETE', Object.fromEntries(d))}
          >
            <Field name="password" label="Confirm password to unlink GitHub" type="password" />
          </Form>
        ) : github.isPending ? (
          <Loading label="Checking GitHub sign-in…" />
        ) : github.error ? (
          <Feedback error={github.error} retry={github.refetch} />
        ) : github.data?.enabled ? (
          <GithubStart link />
        ) : (
          <p>GitHub sign-in is unavailable.</p>
        )}
      </SecuritySection>

      <SecuritySection title="Change email address" icon={Mail}>
        <div className="identity-security-email">
          <div>
            <h4>Send a verification code</h4>
            <Form
              label="Verify new address"
              submit={(d) => api('/account/email/request', 'POST', Object.fromEntries(d))}
            >
              <Field name="password" label="Current password" type="password" />
              <Field name="email" type="email" label="New email address" />
            </Form>
          </div>
          <div>
            <h4>Confirm the new address</h4>
            <Form
              label="Confirm email change"
              submit={(d) => api('/account/email/confirm', 'POST', Object.fromEntries(d))}
              after={() => location.assign('/login')}
            >
              <Field name="password" label="Current password" type="password" />
              <label>
                Code sent to new address
                <input name="code" inputMode="numeric" autoComplete="one-time-code" required />
              </label>
            </Form>
          </div>
        </div>
      </SecuritySection>

      <SecuritySection title="Recent activity" icon={Clock3}>
        {activity.isPending ? (
          <Loading label="Loading security activity…" />
        ) : activity.error ? (
          <Feedback error={activity.error} retry={activity.refetch} />
        ) : activity.data.length ? (
          <ul className="identity-security-activity">
            {activity.data.map((item) => (
              <li key={item._id}>
                <span>{item.action.replaceAll(/[._-]/g, ' ')}</span>
                <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No recent security activity.</Empty>
        )}
      </SecuritySection>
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
