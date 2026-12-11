import { Checkbox } from '../studio/ui/checkbox'
import { NativeSelect } from '../studio/ui/native-select'
import { Card, CardContent } from '../studio/ui/card'
import { api } from '@shefin/api-client'
import { Loading, Form, Field, Feedback, Empty, useData } from '@shefin/ui'
type Row = Record<string, string | boolean | number>
/** Reuse record browsing for collections that share the same admin list API. */
export function Records({ name }: { name: string }) {
  const q = useData<Row[]>('/admin/' + name)
  return (
    <>
      <h2>{name}</h2>
      {name === 'apps' && (
        <Form
          label="Register application"
          after={q.refetch}
          submit={(d) =>
            api('/admin/apps/' + encodeURIComponent(String(d.get('slug'))), 'PUT', {
              name: d.get('name'),
              origin: d.get('origin'),
              enabled: !!d.get('enabled'),
              description: d.get('description'),
              features: String(d.get('features') || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              requiredPermissions: String(d.get('permissions') || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              maintenance: !!d.get('maintenance'),
              visible: !!d.get('visible'),
            })
          }
        >
          <Field name="name" label="Application name" />
          <Field name="slug" label="Slug" />
          <Field name="origin" label="HTTPS origin" type="url" />
          <Field name="description" label="Description" required={false} />
          <Field name="features" label="Enabled features (comma-separated)" required={false} />
          <Field
            name="permissions"
            label="Required app grants (comma-separated)"
            required={false}
          />
          <label>
            <Checkbox name="maintenance" />
            Maintenance
          </label>
          <label>
            <Checkbox name="visible" defaultChecked />
            Visible in account directory
          </label>
          <label>
            <Checkbox name="enabled" defaultChecked />
            Enabled
          </label>
        </Form>
      )}
      {q.isPending ? (
        <Loading label="Loading…" />
      ) : q.error ? (
        <Feedback error={q.error} />
      ) : q.data.length ? (
        q.data.map((r) => (
          <Card key={String(r._id)}>
            <CardContent>
              <div>
                {Object.entries(r)
                  .filter(([k]) => !['_id', '__v'].includes(k))
                  .map(([k, v]) => (
                    <p key={k}>
                      <b>{k} </b>
                      {String(v)}
                    </p>
                  ))}
                {(name === 'comments' || name === 'guestbook') && (
                  <Form
                    after={q.refetch}
                    submit={(d) =>
                      api('/admin/' + name + '/' + r._id, 'PATCH', Object.fromEntries(d))
                    }
                  >
                    <label>
                      Moderation
                      <NativeSelect name="status" defaultValue={String(r.status)}>
                        <option>pending</option>
                        <option>approved</option>
                        <option>removed</option>
                      </NativeSelect>
                    </label>
                  </Form>
                )}
              </div>
            </CardContent>
          </Card>
        ))
      ) : (
        <Empty>No records yet.</Empty>
      )}
    </>
  )
}
