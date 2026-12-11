import { NativeSelect } from '../studio/ui/native-select'
import { Button } from '../studio/ui/button'
import { Input } from '../studio/ui/input'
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

/** The directory also runs in picker mode for account assignment. */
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
          <Input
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
        <Button
          variant="outline"
          type="button"
          onClick={() => {
            setSearch(input)
            resetPage()
          }}
        >
          Search accounts
        </Button>
        <label>
          Account status
          <NativeSelect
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
          </NativeSelect>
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
          <NativeSelect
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
          </NativeSelect>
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
        <Button
          variant="outline"
          type="button"
          disabled={page === 1}
          onClick={() => {
            setPage(page - 1)
            setSelected('')
          }}
        >
          Previous
        </Button>
        <span aria-live="polite">Page {page}</span>
        <Button
          variant="outline"
          type="button"
          disabled={!query.data?.more}
          onClick={() => {
            setPage(page + 1)
            setSelected('')
          }}
        >
          Next
        </Button>
      </div>
    </section>
  )
}
