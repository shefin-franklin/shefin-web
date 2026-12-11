import { Dialog } from 'radix-ui'
import { X } from 'lucide-react'
import { api } from '@shefin/api-client'
import { Field, Form } from '@shefin/ui'
import { Button } from '../studio/ui/button'
import { NativeSelect } from '../studio/ui/native-select'

export function CreateAccount({
  close,
  onCreated,
}: {
  close: () => void
  onCreated: (account: {
    _id: string
    email: string
    name: string
    verified: boolean
    temporaryUntil?: string
  }) => void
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
        <Dialog.Content className="studio-account-dialog">
          <div className="studio-account-dialog-header">
            <div>
              <Dialog.Title>Create account</Dialog.Title>
              <Dialog.Description>
                Create a reader account and choose how to verify its email.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button size="icon" variant="ghost" aria-label="Close create account">
                <X aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </div>
          <Form
            label="Create account"
            submit={async (data) => {
              const hours = Number(data.get('duration'))
              const name = String(data.get('name')).trim()
              const email = String(data.get('email')).trim().toLowerCase()
              const verified = data.get('verified') === 'on'
              const result = await api<{ id: string; temporaryUntil?: string }>(
                '/admin/users',
                'POST',
                {
                  name,
                  email,
                  verified,
                  ...(hours && { temporaryHours: hours }),
                },
              )
              onCreated({
                _id: result.id,
                name,
                email,
                verified,
                temporaryUntil: result.temporaryUntil,
              })
            }}
          >
            <Field name="name" label="Display name" />
            <Field name="email" label="Email address" type="email" />
            <label>
              Account duration
              <NativeSelect name="duration">
                <option value="0">Permanent</option>
                <option value="24">Temporary · 1 day</option>
                <option value="72">Temporary · 3 days</option>
                <option value="168">Temporary · 7 days</option>
              </NativeSelect>
            </label>
            <label className="studio-account-check">
              <input type="checkbox" name="verified" />
              Mark email as verified
            </label>
            <p className="text-sm text-muted-foreground">
              Temporary accounts sign in with one-time access codes. If the email is unverified,
              send a verification link from the account’s Email tab.
            </p>
          </Form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
