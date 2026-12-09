import { useState } from 'react'
import { api } from '@shefin/api-client'
import { Empty, Feedback, Form, useData } from '@shefin/ui'

interface Account {
  _id: string
  name: string
  email: string
  role: string
  suspended: boolean
  verified: boolean
}

export function UserDirectory({ picker = false }: { picker?: boolean }) {
  const [search, setSearch] = useState(''),
    [status, setStatus] = useState('all'),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState('')
  const query = useData<{ items: Account[]; more: boolean }>(
    '/admin/users/directory?' + new URLSearchParams({ q: search, status, page: String(page) }),
  )
  const [input, setInput] = useState('')
  const resetPage = () => {
    setPage(1)
    setSelected('')
  }
  return (
    <section className="stack">
      {!picker && <h2>Users</h2>}
      <div className="row">
        <label>
          Search by name or email
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                setSearch(input)
                resetPage()
              }
            }}
          />
        </label>
        <button
          type="button"
          onClick={() => {
            setSearch(input)
            resetPage()
          }}
        >
          Search accounts
        </button>
        <label>
          Account status
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              resetPage()
            }}
          >
            {['all', 'verified', 'unverified', 'active', 'suspended'].map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {query.isPending ? (
        <p role="status">Loading accounts…</p>
      ) : query.error ? (
        <Feedback error={query.error} retry={query.refetch} />
      ) : !query.data.items.length ? (
        <Empty>No matching accounts.</Empty>
      ) : picker ? (
        <label>
          Account
          <select
            required
            name="user"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Select an account</option>
            {query.data.items.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name} · {u.email}
              </option>
            ))}
          </select>
        </label>
      ) : (
        query.data.items.map((u) => (
          <article className="listitem" key={u._id}>
            <div>
              <strong>{u.name}</strong>
              <p>
                {u.email} · {u.role} · {u.suspended ? 'Suspended' : 'Active'} ·{' '}
                {u.verified ? 'Verified' : 'Unverified'}
              </p>
            </div>
            {u.role === 'user' && (
              <Form
                label={u.suspended ? 'Reactivate' : 'Suspend'}
                after={query.refetch}
                submit={() =>
                  confirm('Change access for ' + u.email + '?')
                    ? api('/admin/users/' + u._id, 'PATCH', { suspended: !u.suspended })
                    : Promise.resolve('Cancelled.')
                }
              >
                {null}
              </Form>
            )}
          </article>
        ))
      )}
      {picker && !query.data?.items.length && <input name="user" type="hidden" value="" />}
      <div className="actions">
        <button
          type="button"
          disabled={page === 1}
          onClick={() => {
            setPage(page - 1)
            setSelected('')
          }}
        >
          Previous
        </button>
        <span aria-live="polite">Page {page}</span>
        <button
          type="button"
          disabled={!query.data?.more}
          onClick={() => {
            setPage(page + 1)
            setSelected('')
          }}
        >
          Next
        </button>
      </div>
    </section>
  )
}
