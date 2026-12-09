import { useSearchParams } from 'react-router-dom'
import { api } from '@shefin/api-client'
import type { Inquiry } from '@shefin/types'
import { Empty, Feedback, Field, Form, useData } from '@shefin/ui'

const statuses = ['unread', 'read', 'archived', 'starred', 'spam']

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
        className="row"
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
          <input type="search" name="q" defaultValue={params.get('q') || ''} maxLength={120} />
        </label>
        <label>
          Filter by status
          <select name="status" defaultValue={params.get('status') || ''}>
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Inquiry category
          <input name="category" maxLength={60} defaultValue={params.get('category') || ''} />
        </label>
        <button>Apply filters</button>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.form?.reset()
            setParams({})
          }}
        >
          Clear filters
        </button>
      </form>
      <button type="button" onClick={() => inbox.refetch()}>
        Refresh inbox
      </button>
      {inbox.isPending ? (
        <p role="status">Loading inquiries…</p>
      ) : inbox.error ? (
        <Feedback error={inbox.error} retry={inbox.refetch} />
      ) : inbox.data.items.length ? (
        inbox.data.items.map((m) => (
          <details key={m._id} className="panel">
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
                <select name="status" defaultValue={m.status}>
                  {statuses.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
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
              submit={(d) => api('/admin/inbox/' + m._id + '/reply', 'POST', Object.fromEntries(d))}
            >
              <Field name="message" label="Reply" type="textarea" />
            </Form>
          </details>
        ))
      ) : (
        <Empty>{params.size ? 'No matching inquiries.' : 'Your inbox is empty.'}</Empty>
      )}
      <div className="actions">
        <button disabled={page === 1} onClick={() => go(page - 1)}>
          Previous
        </button>
        <span aria-live="polite">Page {page}</span>
        <button disabled={!inbox.data?.more} onClick={() => go(page + 1)}>
          Next
        </button>
      </div>
    </section>
  )
}
