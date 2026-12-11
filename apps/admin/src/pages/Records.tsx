import { StudioLoading } from '../studio/StudioLoading'
import { Checkbox } from '../studio/ui/checkbox'
import { NativeSelect } from '../studio/ui/native-select'
import { Badge } from '../studio/ui/badge'
import { Card, CardContent } from '../studio/ui/card'
import { useSearchParams } from 'react-router-dom'
import { api } from '@shefin/api-client'
import { Form, Field, Feedback, Empty, useData } from '@shefin/ui'
type Row = Record<string, string | boolean | number>
/** Reuse record browsing for collections that share the same admin list API. */
export function Records({ name }: { name: string }) {
  const [params, setParams] = useSearchParams()
  const requested = params.get('status') ?? ''
  const status =
    name === 'comments' && ['pending', 'approved', 'removed'].includes(requested) ? requested : ''
  const q = useData<Row[]>('/admin/' + name + (status ? '?' + new URLSearchParams({ status }) : ''))
  const moderation = name === 'comments' || name === 'guestbook'
  return (
    <section className="stack">
      {name === 'comments' ? (
        <div className="studio-filters">
          <label>
            Moderation status
            <NativeSelect
              aria-label="Moderation status"
              value={status}
              onChange={(event) =>
                setParams(event.target.value ? { status: event.target.value } : {})
              }
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="removed">Removed</option>
            </NativeSelect>
          </label>
        </div>
      ) : null}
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
        <StudioLoading label="Loading…" />
      ) : q.error ? (
        <Feedback error={q.error} />
      ) : q.data.length ? (
        q.data.map((r) => (
          <Card key={String(r._id)}>
            <CardContent>
              <div className="stack">
                {moderation ? (
                  <>
                    <div className="studio-operation-row">
                      <div>
                        <strong>{r.name || 'Unknown author'}</strong>
                        {r.createdAt && (
                          <time className="block" dateTime={String(r.createdAt)}>
                            {new Date(String(r.createdAt)).toLocaleString()}
                          </time>
                        )}
                      </div>
                      <Badge variant={r.status === 'removed' ? 'outline' : 'secondary'}>
                        {r.status}
                      </Badge>
                    </div>
                    <p className="studio-moderation-body">{r.body || r.message}</p>
                  </>
                ) : name === 'sessions' ? (
                  <div>
                    <strong>{r.agent || 'Unknown device'}</strong>
                    <p>Account {r.user}</p>
                    <p>{r.mfa ? 'MFA verified' : 'MFA not verified'}</p>
                    <time dateTime={String(r.expires)}>
                      Expires {new Date(String(r.expires)).toLocaleString()}
                    </time>
                    <Form
                      label="Revoke session"
                      after={q.refetch}
                      submit={() =>
                        confirm('Sign this device out?')
                          ? api('/admin/sessions/' + r._id, 'DELETE')
                          : Promise.resolve('Cancelled.')
                      }
                    >
                      {null}
                    </Form>
                  </div>
                ) : (
                  Object.entries(r)
                    .filter(([k]) => !['_id', '__v'].includes(k))
                    .map(([k, v]) => (
                      <p key={k}>
                        <b>{k} </b>
                        {String(v)}
                      </p>
                    ))
                )}
                {moderation && (
                  <Form
                    label="Save moderation"
                    after={q.refetch}
                    submit={(d) =>
                      api('/admin/' + name + '/' + r._id, 'PATCH', Object.fromEntries(d))
                    }
                  >
                    <label>
                      Moderation
                      <NativeSelect
                        key={String(r.status)}
                        name="status"
                        defaultValue={String(r.status)}
                        aria-label="Moderation"
                      >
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
        <Empty>{status ? 'No comments match this status.' : 'No records yet.'}</Empty>
      )}
    </section>
  )
}
