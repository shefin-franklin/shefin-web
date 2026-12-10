import { NativeSelect } from '../studio/ui/native-select'
import { UserDirectory } from './UserDirectory'
import { useState } from 'react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'
import { api, apiBase } from '@shefin/api-client'
import { Form, Field, useData, Feedback, Empty } from '@shefin/ui'
export function Analytics() {
  const [days, set] = useState('30'),
    [dimension, setDimension] = useState('views'),
    q = useData<{ _id: string; views: number }[]>(
      '/admin/analytics?days=' + days + '&dimension=' + dimension,
    )
  return (
    <>
      <h2>Traffic</h2>
      <label>
        Metric
        <NativeSelect value={dimension} onChange={(e) => setDimension(e.target.value)}>
          {[
            ['views', 'Daily views'],
            ['source', 'Referring sources'],
            ['device', 'Device categories'],
            ['project', 'Project views'],
            ['article', 'Journal views'],
            ['resume', 'Résumé downloads'],
          ].map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label>
        Date range
        <NativeSelect value={days} onChange={(e) => set(e.target.value)}>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
        </NativeSelect>
      </label>
      {q.error ? (
        <Feedback error={q.error} />
      ) : q.data?.length ? (
        <>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={q.data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="_id" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Line dataKey="views" stroke="var(--chart-2)" />
            </LineChart>
          </ResponsiveContainer>
          <details>
            <summary>View totals</summary>
            {q.data.map((d) => (
              <p key={d._id}>
                {d._id} · {d.views} views
              </p>
            ))}
          </details>
        </>
      ) : (
        <Empty>No recorded views in this range.</Empty>
      )}
    </>
  )
}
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
export function System() {
  const q = useData<Record<string, boolean>>('/admin/diagnostics'),
    settings = useData<Record<string, unknown>>('/settings/public')
  return (
    <div className="stack">
      <h2>System settings</h2>
      {Object.entries(q.data || {}).map(([k, v]) => (
        <div key={k} className="listitem">
          {k}
          <b>{v ? 'Ready' : 'Configuration needed'}</b>
        </div>
      ))}
      {['maintenance', 'optionalPages', 'navigation', 'appearance'].map((k) => (
        <details key={k}>
          <summary>{k}</summary>
          <Form
            after={settings.refetch}
            submit={(d) =>
              api('/admin/settings/' + k, 'PUT', { value: JSON.parse(String(d.get('value'))) })
            }
          >
            <Field
              name="value"
              label="Settings (JSON)"
              type="textarea"
              value={JSON.stringify(settings.data?.[k] || {}, null, 2)}
            />
          </Form>
        </details>
      ))}
      <Form
        label="Download export"
        submit={async (d) => {
          const kind = String(d.get('kind'))
          const response = await fetch(
            apiBase + '/admin/export/' + encodeURIComponent(kind) + '?format=file',
            { credentials: 'include' },
          )
          if (!response.ok) {
            const error = await response.json().catch(() => null)
            throw Error(error?.error?.message || 'Unable to download the export.')
          }
          const file = await response.blob()
          const a = document.createElement('a')
          a.href = URL.createObjectURL(file)
          a.download = 'shefin-' + kind + (kind === 'subscribers' ? '.csv' : '.json')
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 1000)
          return 'Export downloaded.'
        }}
      >
        <label>
          Export data
          <NativeSelect name="kind">
            <option>content</option>
            <option>subscribers</option>
            <option>inbox</option>
          </NativeSelect>
        </label>
      </Form>
    </div>
  )
}
export function Delivery() {
  const jobs =
    useData<{ _id: string; kind: string; status: string; tries: number; due: string }[]>(
      '/admin/jobs',
    )
  return (
    <div>
      <h2>Delivery queue</h2>
      {jobs.data?.map((j) => (
        <div className="listitem" key={j._id}>
          <span>
            {j.kind} · {j.status} · {j.tries} attempts
          </span>
          {['failed', 'review'].includes(j.status) && (
            <Form
              label="Retry delivery"
              after={jobs.refetch}
              submit={() =>
                confirm(
                  'Check the provider delivery log. Retry only if the message was not delivered. Continue?',
                )
                  ? api('/admin/jobs/' + j._id + '/retry', 'POST', { confirm: 'RETRY' })
                  : Promise.resolve('Cancelled.')
              }
            >
              {null}
            </Form>
          )}
        </div>
      ))}
    </div>
  )
}
export function Templates() {
  return (
    <>
      <h2>Email templates</h2>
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
    </>
  )
}
export function Usage() {
  const q = useData<{
    budgets: { _id: string; count: number }[]
    media: Record<string, number> | null
  }>('/admin/usage')
  return (
    <>
      <h2>Service usage</h2>
      {q.error ? (
        <Feedback error={q.error} />
      ) : (
        <>
          {q.data?.media &&
            Object.entries(q.data.media).map(([k, v]) => (
              <p key={k}>
                Cloudinary {k} · {v}
              </p>
            ))}
          {q.data?.budgets
            .filter((b) => !b._id.startsWith('otp:'))
            .map((b) => (
              <div className="listitem" key={b._id}>
                {b._id}
                <b>{b.count}</b>
              </div>
            ))}
        </>
      )}
    </>
  )
}
