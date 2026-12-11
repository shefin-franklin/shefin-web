import { CreateAccount } from '../components/CreateAccount'
import { AccountEditor } from '../components/AccountEditor'
import type { Identity } from '@shefin/types'
import { StudioLoading } from '../studio/StudioLoading'
import { NativeSelect } from '../studio/ui/native-select'
import { Button } from '../studio/ui/button'
import { Input } from '../studio/ui/input'
import { Search } from 'lucide-react'
import { Badge } from '../studio/ui/badge'
import { useRef, useState } from 'react'
import { api } from '@shefin/api-client'
import { Empty, Feedback, Form, useData } from '@shefin/ui'

interface Account {
  _id: string
  name: string
  email: string
  role: string
  suspended: boolean
  verified: boolean
  temporaryUntil?: string
  createdAt?: string
}

/** The directory also runs in picker mode for account assignment. */
export function UserDirectory({ picker = false }: { picker?: boolean }) {
  const [search, setSearch] = useState(''),
    [status, setStatus] = useState('all'),
    [sort, setSort] = useState('newest'),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<Account>(),
    [creating, setCreating] = useState(false),
    [newAccount, setNewAccount] = useState(false),
    [editing, setEditing] = useState<Account | null>(null),
    [notice, setNotice] = useState('')
  const editTrigger = useRef<HTMLButtonElement>(null)
  const actor = useData<Identity>('/auth/me', !picker)
  const query = useData<{ items: Account[]; more: boolean; total?: number }>(
    '/admin/users/directory?' +
      new URLSearchParams({ q: search, status, sort, page: String(page) }),
  )
  const [input, setInput] = useState('')
  const resetPage = () => {
    setPage(1)
    setSelected(undefined)
  }
  const applySearch = () => {
    setSearch(input.trim())
    resetPage()
  }
  const clearFilters = () => {
    setInput('')
    setSearch('')
    setStatus('all')
    setSort('newest')
    resetPage()
  }
  // Picker mode lives inside the role assignment form, so search has its own Enter handler.
  const Toolbar = picker ? 'div' : 'form'
  return (
    <section className="stack">
      {!picker && actor.data?.role === 'admin' && (
        <div className="studio-account-create">
          <Button
            type="button"
            onClick={(event) => {
              editTrigger.current = event.currentTarget
              setCreating(true)
            }}
          >
            Create account
          </Button>
        </div>
      )}
      {creating && (
        <CreateAccount
          close={() => setCreating(false)}
          onCreated={(account) => {
            setCreating(false)
            setNewAccount(true)
            setNotice('Account created.')
            setEditing({ ...account, role: 'user', suspended: false })
            void query.refetch()
          }}
        />
      )}
      {picker && <input type="hidden" name="user" value={selected?._id || ''} />}
      {editing && (
        <AccountEditor
          key={editing._id}
          account={editing}
          initialSection={newAccount ? (editing.verified ? 'access' : 'email') : 'profile'}
          close={() => setEditing(null)}
          restoreFocus={() => {
            if (editTrigger.current?.isConnected) editTrigger.current.focus()
          }}
          onDeleted={() => {
            setEditing(null)
            setNotice('Account deleted.')
            void query.refetch()
          }}
          onSaved={() => {
            setEditing(null)
            setNotice('Account updated.')
            void query.refetch()
          }}
        />
      )}
      {notice && <p role="status">{notice}</p>}
      <Toolbar
        className="studio-filters"
        onSubmit={(event) => {
          event.preventDefault()
          applySearch()
        }}
      >
        <label className="studio-filter-search">
          Search by name or email
          <Input
            type="search"
            placeholder="Name or email"
            maxLength={120}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (picker && event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                applySearch()
              }
            }}
          />
        </label>
        <label>
          Account status
          <NativeSelect
            aria-label="Account status"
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
        {!picker && (
          <label>
            Joined
            <NativeSelect
              aria-label="Joined"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value)
                resetPage()
              }}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </NativeSelect>
          </label>
        )}
        <div className="studio-filter-actions">
          <Button type={picker ? 'button' : 'submit'} onClick={picker ? applySearch : undefined}>
            <Search aria-hidden="true" /> Search accounts
          </Button>
          {(input || search || status !== 'all' || sort !== 'newest') && (
            <Button variant="ghost" type="button" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      </Toolbar>
      {!picker && query.data?.total !== undefined && (
        <p className="studio-result-count" role="status">
          {query.data.total.toLocaleString()}{' '}
          {query.data.total === 1 ? 'matching account' : 'matching accounts'}
        </p>
      )}
      {query.isPending ? (
        <StudioLoading label="Loading accounts…" />
      ) : query.error ? (
        <Feedback error={query.error} retry={query.refetch} />
      ) : !query.data.items.length ? (
        <Empty>No matching accounts.</Empty>
      ) : picker ? (
        <fieldset className="studio-account-picker">
          <legend>Account</legend>
          {selected && (
            <p className="studio-account-selection">
              Selected <strong>{selected.name}</strong> · {selected.email}
            </p>
          )}
          {query.data.items.map((u) => (
            <label className="studio-account-choice" key={u._id}>
              <input
                type="radio"
                name="account-choice"
                checked={selected?._id === u._id}
                disabled={!u.verified || u.suspended || !!u.temporaryUntil || u.role === 'admin'}
                onChange={() => setSelected(u)}
              />
              <span>
                <strong>{u.name}</strong>
                <small>{u.email}</small>
              </span>
              <Badge variant="outline">{u.temporaryUntil ? 'Temporary' : u.role}</Badge>
            </label>
          ))}
        </fieldset>
      ) : (
        query.data.items.map((u) => (
          <article className="listitem studio-account-row" key={u._id}>
            <div>
              <strong>{u.name}</strong>
              <p>{u.email}</p>
              <div className="studio-account-meta">
                <Badge variant="outline">{u.role}</Badge>
                <Badge variant={u.suspended ? 'destructive' : 'secondary'}>
                  {u.suspended ? 'Suspended' : 'Active'}
                </Badge>
                <Badge variant="outline">{u.verified ? 'Verified' : 'Unverified'}</Badge>
                {u.temporaryUntil && (
                  <Badge variant="outline">
                    {Date.parse(u.temporaryUntil) <= Date.now()
                      ? 'Expired'
                      : 'Temporary until ' + new Date(u.temporaryUntil).toLocaleDateString()}
                  </Badge>
                )}
                {u.createdAt && (
                  <time dateTime={u.createdAt}>
                    Joined {new Date(u.createdAt).toLocaleDateString()}
                  </time>
                )}
              </div>
            </div>
            {u.role === 'user' && (
              <div className="studio-account-actions">
                {actor.data?.role === 'admin' && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={(event) => {
                      editTrigger.current = event.currentTarget
                      setNewAccount(false)
                      setNotice('')
                      setEditing(u)
                    }}
                  >
                    Manage account
                  </Button>
                )}
                <Form
                  label={u.suspended ? 'Reactivate' : 'Suspend'}
                  after={query.refetch}
                  submit={() =>
                    confirm((u.suspended ? 'Reactivate ' : 'Suspend ') + u.email + '?')
                      ? api('/admin/users/' + u._id, 'PATCH', { suspended: !u.suspended })
                      : Promise.resolve('Cancelled.')
                  }
                >
                  {null}
                </Form>
              </div>
            )}
          </article>
        ))
      )}
      <div className="actions">
        <Button
          variant="outline"
          type="button"
          disabled={page === 1}
          onClick={() => {
            setPage(page - 1)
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
          }}
        >
          Next
        </Button>
      </div>
    </section>
  )
}
