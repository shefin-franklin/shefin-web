import { UserDirectory } from '../UserDirectory'
import { api } from '@shefin/api-client'
import { Form, Field } from '@shefin/ui'

/** Use the directory picker when attaching roles to existing accounts. */
export function Access() {
  return (
    <div className="stack">
      <h2>Access management</h2>
      <Form
        label="Save custom role"
        submit={(d) =>
          api('/admin/roles/' + d.get('slug'), 'PUT', {
            name: d.get('name'),
            permissions: String(d.get('permissions'))
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean),
          })
        }
      >
        <Field name="slug" label="Role slug (custom- prefix)" />
        <Field name="name" label="Role name" />
        <Field name="permissions" label="Permissions (comma-separated)" />
      </Form>
      <Form
        label="Assign permissions"
        submit={(d) => {
          if (!d.get('user')) throw Error('Select an account first.')
          return api('/admin/assignments/' + d.get('user'), 'PUT', {
            app: d.get('app'),
            role: d.get('role'),
            permissions: String(d.get('permissions'))
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean),
          })
        }}
      >
        <UserDirectory picker />
        <Field name="app" label="Registered app slug or global" value="global" />
        <Field name="role" label="Global role" required={false} />
        <Field
          name="permissions"
          label="Application permissions (comma-separated)"
          required={false}
        />
      </Form>
    </div>
  )
}
