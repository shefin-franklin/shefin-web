import { NativeSelect } from '../../studio/ui/native-select'
import { api } from '@shefin/api-client'
import { Form, Field } from '@shefin/ui'

/** Template edits update the selected message type only. */
export function Templates() {
  return (
    <section className="panel" aria-label="Template editor">
      <Form
        label="Save template"
        submit={(d) =>
          api('/admin/templates/' + d.get('template'), 'PUT', {
            subject: d.get('subject'),
            intro: d.get('intro'),
          })
        }
      >
        <label>
          Message
          <NativeSelect name="template">
            {['welcome', 'login', 'password', 'publication'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </NativeSelect>
        </label>
        <Field name="subject" label="Subject" />
        <Field name="intro" label="Introductory text" required={false} />
      </Form>
    </section>
  )
}
