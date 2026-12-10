import { api } from '@shefin/api-client'
import { Loading, Form, Field, Feedback, Empty, useData } from '@shefin/ui'
type Row = Record<string, string | boolean | number>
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
            <input type="checkbox" name="maintenance" />
            Maintenance
          </label>
          <label>
            <input type="checkbox" name="visible" defaultChecked />
            Visible in account directory
          </label>
          <label>
            <input type="checkbox" name="enabled" defaultChecked />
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
          <div className="panel" key={String(r._id)}>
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
                submit={(d) => api('/admin/' + name + '/' + r._id, 'PATCH', Object.fromEntries(d))}
              >
                <label>
                  Moderation
                  <select name="status" defaultValue={String(r.status)}>
                    <option>pending</option>
                    <option>approved</option>
                    <option>removed</option>
                  </select>
                </label>
              </Form>
            )}
          </div>
        ))
      ) : (
        <Empty>No records yet.</Empty>
      )}
    </>
  )
}
