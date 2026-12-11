import { RefreshCw, Search } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Empty, Feedback, useData } from '@shefin/ui'
import { StudioLoading } from '../../studio/StudioLoading'
import { Badge } from '../../studio/ui/badge'
import { Button } from '../../studio/ui/button'
import { Input } from '../../studio/ui/input'
import { NativeSelect } from '../../studio/ui/native-select'

type LogEntry = {
  _id: string
  createdAt: string
  action?: string
  user?: string
  target?: string
  kind?: string
  status?: string
  providerStatus?: number
}

const displayLabel = (value: string) => value.replace(/[._-]/g, ' ')

/** Filters are applied by the API before pagination, including records beyond the newest page. */
export function OperationsLog({ kind }: { kind: 'audit' | 'email-logs' }) {
  const [params, setParams] = useSearchParams()
  const mail = kind === 'email-logs'
  const search = params.get('q') ?? ''
  const requested = params.get('status') ?? ''
  const status = mail && ['accepted', 'failed', 'unknown'].includes(requested) ? requested : ''
  const page = Math.min(1000, Math.max(1, Math.trunc(Number(params.get('page'))) || 1))
  const query = useData<{ items: LogEntry[]; more: boolean }>(
    '/admin/' +
      kind +
      '?' +
      new URLSearchParams({
        page: String(page),
        ...(search && { q: search }),
        ...(status && { status }),
      }),
  )
  function go(nextPage: number) {
    const next = new URLSearchParams(params)
    next.set('page', String(nextPage))
    setParams(next)
  }

  return (
    <section className="stack">
      <form
        key={search + '|' + status}
        className="studio-filters"
        onSubmit={(event) => {
          event.preventDefault()
          const fields = new FormData(event.currentTarget)
          const q = String(fields.get('q') || '').trim()
          const status = String(fields.get('status') || '')
          setParams({ ...(q && { q }), ...(status && { status }) })
        }}
      >
        <label className="studio-filter-search">
          {mail ? 'Message type' : 'Audit action'}
          <Input name="q" type="search" defaultValue={search} maxLength={80} />
        </label>
        {mail && (
          <label>
            Delivery status
            <NativeSelect name="status" defaultValue={status} aria-label="Delivery status">
              <option value="">All statuses</option>
              <option value="accepted">Accepted</option>
              <option value="failed">Failed</option>
              <option value="unknown">Unknown</option>
            </NativeSelect>
          </label>
        )}
        <div className="studio-filter-actions">
          <Button type="submit">
            <Search aria-hidden="true" /> Apply filters
          </Button>
          {(search || status) && (
            <Button type="button" variant="ghost" onClick={() => setParams({})}>
              Clear filters
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw aria-hidden="true" /> Refresh
          </Button>
        </div>
      </form>
      {query.isPending ? (
        <StudioLoading label="Loading activity…" />
      ) : query.error ? (
        <Feedback error={query.error} retry={query.refetch} />
      ) : query.data.items.length ? (
        <ul
          className="studio-operation-list"
          aria-label={mail ? 'Email deliveries' : 'Audit events'}
        >
          {query.data.items.map((entry) => (
            <li className="panel studio-operation-row" key={entry._id}>
              <div>
                <strong className="capitalize">
                  {displayLabel((mail ? entry.kind : entry.action) || 'Unknown')}
                </strong>
                {mail
                  ? entry.providerStatus !== undefined && (
                      <small>Provider response {entry.providerStatus}</small>
                    )
                  : (entry.user || entry.target) && (
                      <small>
                        {[
                          entry.user && 'Actor ' + entry.user,
                          entry.target && 'Target ' + entry.target,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    )}
              </div>
              <div className="studio-operation-meta">
                {mail && (
                  <Badge variant={entry.status === 'failed' ? 'destructive' : 'secondary'}>
                    {entry.status ?? 'Unknown'}
                  </Badge>
                )}
                <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No matching records.</Empty>
      )}
      <div className="actions" aria-label="Log pagination">
        <Button type="button" variant="outline" disabled={page <= 1} onClick={() => go(page - 1)}>
          Previous
        </Button>
        <span aria-live="polite">Page {page}</span>
        <Button
          type="button"
          variant="outline"
          disabled={page >= 1000 || !query.data?.more}
          onClick={() => go(page + 1)}
        >
          Next
        </Button>
      </div>
    </section>
  )
}
