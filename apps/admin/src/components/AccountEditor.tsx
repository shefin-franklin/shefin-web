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
}

/** The server enforces recent administrator sign-in before applying sensitive changes. */
export function AccountEditor({
  account,
  close,
  onSaved,
  restoreFocus,
}: {
  account: EditableAccount
  close: () => void
  onSaved: () => void
  restoreFocus: () => void
}) {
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
              <Dialog.Title>Edit user account</Dialog.Title>
              <Dialog.Description>{account.email}</Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" type="button" aria-label="Close account editor">
                <X aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </div>
          <Form
            label="Save account"
            submit={async (data) => {
              const verification = data.get('verification')
              const nextPassword = String(data.get('password') || '')
              await api('/admin/users/' + account._id, 'PATCH', {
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
              <NativeSelect name="verification" defaultValue="keep" aria-label="Email verification">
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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
