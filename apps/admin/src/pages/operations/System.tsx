import { Button } from '../../studio/ui/button'
import { Badge } from '../../studio/ui/badge'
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
      <div className="studio-operation-row">
        <h2>Service diagnostics</h2>
        <Button
          type="button"
          variant="outline"
          disabled={q.isFetching || settings.isFetching}
          onClick={() => {
            void q.refetch()
            void settings.refetch()
          }}
        >
          Refresh system status
        </Button>
      </div>
      {q.isPending && <StudioLoading label="Loading diagnostics…" />}
      {q.error && <Feedback error={q.error} retry={q.refetch} />}
      {q.data && (
        <div className="panel stack">
          {Object.entries(q.data).map(([k, v]) => (
            <div key={k} className="listitem">
              {k}
              <Badge variant={v ? 'secondary' : 'outline'}>
                {v ? 'Ready' : 'Configuration needed'}
              </Badge>
            </div>
          ))}
        </div>
      )}
      <h2>Public site settings</h2>
      {settings.isPending && <StudioLoading label="Loading public settings…" />}
      {settings.error && <Feedback error={settings.error} retry={settings.refetch} />}
      {settings.data &&
        ['maintenance', 'optionalPages', 'navigation', 'appearance'].map((k) => (
          <details className="panel" key={k}>
            <summary>
              {
                {
                  maintenance: 'Maintenance',
                  optionalPages: 'Optional pages',
                  navigation: 'Navigation',
                  appearance: 'Appearance',
                }[k]
              }
            </summary>
            <Form
              key={JSON.stringify(settings.data?.[k] ?? {})}
              after={settings.refetch}
              submit={(d) => {
                let value: unknown
                try {
                  value = JSON.parse(String(d.get('value')))
                } catch {
                  throw Error('Enter valid JSON before saving.')
                }
                if (!value || typeof value !== 'object' || Array.isArray(value))
                  throw Error('Settings must be a JSON object.')
                return api('/admin/settings/' + k, 'PUT', { value })
              }}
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
