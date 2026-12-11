import { useState } from 'react'
import { NativeSelect } from '../../studio/ui/native-select'
import { StudioLoading } from '../../studio/StudioLoading'
import { api } from '@shefin/api-client'
import { Form, Field, Feedback, useData } from '@shefin/ui'

const messageTypes = {
  welcome: 'Welcome',
  login: 'Sign-in code',
  password: 'Password change',
  contact: 'Contact',
  publication: 'Publication',
}

interface Template {
  key: string
  value: { subject: string; intro: string }
}

/** Load the selected message's saved copy before editing it. */
export function Templates() {
  const [type, setType] = useState<keyof typeof messageTypes>('welcome')
  const templates = useData<Template[]>('/admin/templates')
  const existing = templates.data?.find(({ key }) => key === 'template-' + type)?.value
  return (
    <section className="panel stack" aria-label="Template editor">
      <label>
        Message type
        <NativeSelect
          aria-label="Message type"
          value={type}
          onChange={(event) => setType(event.target.value as keyof typeof messageTypes)}
        >
          {Object.entries(messageTypes).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </label>
      {templates.isPending ? (
        <StudioLoading label="Loading templates…" />
      ) : templates.error ? (
        <Feedback error={templates.error} retry={templates.refetch} />
      ) : (
        <Form
          key={type}
          label="Save template"
          after={templates.refetch}
          submit={(d) =>
            api('/admin/templates/' + type, 'PUT', {
              subject: d.get('subject'),
              intro: d.get('intro'),
            })
          }
        >
          <Field name="subject" label="Subject" value={existing?.subject} />
          <Field
            name="intro"
            label="Introductory text"
            type="textarea"
            value={existing?.intro}
            required={false}
          />
        </Form>
      )}
    </section>
  )
}
