import { StudioLoading } from '../studio/StudioLoading'
import { Card, CardContent } from '../studio/ui/card'
import { Button } from '../studio/ui/button'
import { NativeSelect } from '../studio/ui/native-select'
import { Input } from '../studio/ui/input'
import { useSearchParams } from 'react-router-dom'
import { api } from '@shefin/api-client'
import type { Inquiry } from '@shefin/types'
import { Empty, Feedback, Field, Form, useData } from '@shefin/ui'

const statuses = ['unread', 'read', 'archived', 'starred', 'spam']

/** Keep inquiry review and status updates in the inbox. */
export function Inbox() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const inbox = useData<{ items: Inquiry[]; more: boolean }>('/admin/inbox/search?' + params)
  function go(n: number) {
    const next = new URLSearchParams(params)
    next.set('page', String(n))
    setParams(next)
  }
  return (
    <section className="stack">
      <h2>Contact inbox</h2>
      <form
        className="studio-filters"
        key={[params.get('q'), params.get('status'), params.get('category')].join('|')}
        onSubmit={(e) => {
          e.preventDefault()
          const next = new URLSearchParams()
          for (const [k, v] of new FormData(e.currentTarget)) {
            if (String(v).trim()) next.set(k, String(v).trim())
          }
          setParams(next)
        }}
      >
        <label>
          Search inquiries
          <Input type="search" name="q" defaultValue={params.get('q') || ''} maxLength={120} />
        </label>
        <label>
          Filter by status
          <NativeSelect name="status" defaultValue={params.get('status') || ''}>
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
        </label>
        <label>
          Inquiry category
          <Input name="category" maxLength={60} defaultValue={params.get('category') || ''} />
        </label>
        <div className="studio-filter-actions">
          <Button>Apply filters</Button>
          <Button
            variant="outline"
            type="button"
            onClick={(e) => {
              e.currentTarget.form?.reset()
              setParams({})
            }}
          >
            Clear filters
          </Button>
        </div>
      </form>
      <Button variant="outline" type="button" onClick={() => inbox.refetch()}>
        Refresh inbox
      </Button>
      {inbox.isPending ? (
        <StudioLoading label="Loading inquiries…" />
      ) : inbox.error ? (
        <Feedback error={inbox.error} retry={inbox.refetch} />
      ) : inbox.data.items.length ? (
        inbox.data.items.map((m) => (
          <Card key={m._id}>
            <CardContent>
              <details>
                <summary>
                  {m.subject} · {m.status}
                </summary>
                <p>
                  {m.name} · {m.email}
                </p>
                <p>
                  {m.category} · {new Date(m.createdAt).toLocaleString()}
                </p>
                <p style={{ whiteSpace: 'pre-wrap' }}>{m.message}</p>
                <Form
                  key={m.__v}
                  after={inbox.refetch}
                  submit={async (d) => {
                    const notes = String(d.get('notes') || ''),
                      status = String(d.get('status'))
                    const changes = {
                      ...(notes !== (m.notes || '') ? { notes } : {}),
                      ...(status !== m.status ? { status } : {}),
                    }
                    if (!Object.keys(changes).length) return 'No changes to save.'
                    await api('/admin/inbox/' + m._id, 'PATCH', changes, {
                      'If-Match': String(m.__v ?? 0),
                    })
                    return 'Inquiry updated.'
                  }}
                >
                  <label>
                    Status
                    <NativeSelect name="status" defaultValue={m.status}>
                      {statuses.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </NativeSelect>
                  </label>
                  <Field
                    name="notes"
                    label="Internal notes"
                    type="textarea"
                    value={m.notes || ''}
                    required={false}
                  />
                </Form>
                <Form
                  label="Send reply"
                  submit={(d) =>
                    api('/admin/inbox/' + m._id + '/reply', 'POST', Object.fromEntries(d))
                  }
                >
                  <Field name="message" label="Reply" type="textarea" />
                </Form>
              </details>
            </CardContent>
          </Card>
        ))
      ) : (
        <Empty>{params.size ? 'No matching inquiries.' : 'Your inbox is empty.'}</Empty>
      )}
      <div className="actions">
        <Button variant="outline" disabled={page === 1} onClick={() => go(page - 1)}>
          Previous
        </Button>
        <span aria-live="polite">Page {page}</span>
        <Button variant="outline" disabled={!inbox.data?.more} onClick={() => go(page + 1)}>
          Next
        </Button>
      </div>
    </section>
  )
}
