import { useState } from 'react'
import { Dialog } from 'radix-ui'
import { X } from 'lucide-react'
import { Field, Form } from '@shefin/ui'
import { api } from '@shefin/api-client'
import { Button } from '../studio/ui/button'
import { Input } from '../studio/ui/input'
import { NativeSelect } from '../studio/ui/native-select'

interface EditableAccount {
  _id: string
  name: string
  email: string
  verified: boolean
  suspended: boolean
}

/** The server enforces recent administrator sign-in before applying sensitive changes. */
export function AccountEditor({
  account,
  close,
  onSaved,
  onDeleted,
  restoreFocus,
}: {
  account: EditableAccount
  close: () => void
  onSaved: () => void
  onDeleted: () => void
  restoreFocus: () => void
}) {
  const [section, setSection] = useState<'profile' | 'email' | 'sessions' | 'delete'>('profile')
  const [emailAction, setEmailAction] = useState('message')
  const endpoint = '/admin/users/' + account._id
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="studio-dialog-overlay" />
        <Dialog.Content
          className="studio-account-dialog"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            restoreFocus()
          }}
        >
          <div className="studio-account-dialog-header">
            <div>
              <Dialog.Title>Manage user account</Dialog.Title>
              <Dialog.Description>{account.email}</Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" type="button" aria-label="Close account editor">
                <X aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </div>
          <div className="studio-account-sections" role="group" aria-label="Account tools">
            {(['profile', 'email', 'sessions', 'delete'] as const).map((item) => (
              <Button
                key={item}
                type="button"
                variant={section === item ? 'secondary' : 'ghost'}
                aria-pressed={section === item}
                onClick={() => setSection(item)}
              >
                {
                  {
                    profile: 'Profile',
                    email: 'Email',
                    sessions: 'Sessions',
                    delete: 'Delete account',
                  }[item]
                }
              </Button>
            ))}
          </div>
          {section === 'profile' && (
            <Form
              label="Save account"
              submit={async (data) => {
                const verification = data.get('verification')
                const nextPassword = String(data.get('password') || '')
                await api(endpoint, 'PATCH', {
                  name: data.get('name'),
                  email: data.get('email'),
                  ...(nextPassword && { password: nextPassword }),
                  ...(verification !== 'keep' && { verified: verification === 'verified' }),
                })
              }}
              after={onSaved}
            >
              <Field name="name" label="Display name" value={account.name} />
              <Field name="email" label="Email address" type="email" value={account.email} />
              <label>
                Email verification
                <NativeSelect
                  name="verification"
                  defaultValue="keep"
                  aria-label="Email verification"
                >
                  <option value="keep">
                    {account.verified ? 'Currently verified' : 'Currently unverified'}
                  </option>
                  <option value="verified">Mark as verified</option>
                  <option value="unverified">Mark as unverified</option>
                </NativeSelect>
              </label>
              <label>
                New password (optional)
                <Input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                />
              </label>
              <p className="text-sm text-muted-foreground">
                A new email starts unverified unless explicitly marked verified. Changes to sign-in
                details revoke the user’s active sessions.
              </p>
            </Form>
          )}
          {section === 'email' && (
            <Form
              label="Send email"
              submit={(data) =>
                api(endpoint + '/email', 'POST', {
                  action: emailAction,
                  ...(emailAction === 'message' && {
                    subject: data.get('subject'),
                    message: data.get('message'),
                  }),
                })
              }
            >
              <label>
                Email type
                <NativeSelect
                  value={emailAction}
                  onChange={(event) => setEmailAction(event.target.value)}
                >
                  <option value="message">Write a message</option>
                  <option value="verify" disabled={account.verified || account.suspended}>
                    Send verification code
                  </option>
                  <option value="reset" disabled={!account.verified || account.suspended}>
                    Send password reset link
                  </option>
                </NativeSelect>
              </label>
              {emailAction === 'message' && (
                <>
                  <label>
                    Subject
                    <Input name="subject" required maxLength={120} />
                  </label>
                  <label>
                    Message
                    <textarea name="message" required maxLength={4000} rows={5} />
                  </label>
                </>
              )}
            </Form>
          )}
          {section === 'sessions' && (
            <Form label="Sign out all devices" submit={() => api(endpoint + '/sessions', 'DELETE')}>
              <p>
                End this account’s active sessions. The user can sign in again with their current
                credentials.
              </p>
            </Form>
          )}
          {section === 'delete' && (
            <Form
              label="Permanently delete account"
              actionsClassName="studio-account-delete"
              after={onDeleted}
              submit={(data) => api(endpoint, 'DELETE', { email: data.get('confirmation') })}
            >
              <p>
                Deleting this account ends its sessions and removes private account data. Existing
                public comments and guestbook entries will be anonymized.
              </p>
              <Field name="confirmation" label="Type the account email to confirm" type="email" />
            </Form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
