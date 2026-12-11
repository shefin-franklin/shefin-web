import { StudioLoading } from '../../studio/StudioLoading'
import { NativeSelect } from '../../studio/ui/native-select'
import { api, apiBase } from '@shefin/api-client'
import { Form, Field, useData, Feedback } from '@shefin/ui'

/** Load diagnostics and editable public settings independently. */
export function System() {
  const q = useData<Record<string, boolean>>('/admin/diagnostics'),
    settings = useData<Record<string, unknown>>('/settings/public')
  return (
    <div className="stack">
      <h2>Service diagnostics</h2>
      {q.isPending && <StudioLoading label="Loading diagnostics…" />}
      {q.error && <Feedback error={q.error} retry={q.refetch} />}
      {q.data && (
        <div className="panel stack">
          {Object.entries(q.data).map(([k, v]) => (
            <div key={k} className="listitem">
              {k}
              <b>{v ? 'Ready' : 'Configuration needed'}</b>
            </div>
          ))}
        </div>
      )}
      <h2>Public site settings</h2>
      {settings.isPending && <StudioLoading label="Loading public settings…" />}
      {settings.error && <Feedback error={settings.error} retry={settings.refetch} />}
      {settings.data &&
        ['maintenance', 'optionalPages', 'navigation', 'appearance'].map((k) => (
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
      <h2>Data export</h2>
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
