import { StudioLoading } from '../studio/StudioLoading'
import { Checkbox } from '../studio/ui/checkbox'
import { NativeSelect } from '../studio/ui/native-select'
import { Input } from '../studio/ui/input'
import { Button } from '../studio/ui/button'
import { useState, lazy, Suspense } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { api } from '@shefin/api-client'
import { Form, Feedback, Empty, useData } from '@shefin/ui'
import type { Entry } from '@shefin/types'
const Editor = lazy(() => import('./Editor').then((m) => ({ default: m.Editor })))
const statusOptions = {
  draft: 'Draft',
  review: 'In review',
  upcoming: 'Upcoming scheduled',
  scheduled: 'All scheduled',
  published: 'Published',
  unlisted: 'Unlisted',
  archived: 'Archived',
  trashed: 'Trashed',
}

/** Remount the editor list when switching content kinds. */
export function Contents() {
  const { kind = 'posts' } = useParams()
  const [params] = useSearchParams()
  const requested = params.get('status') ?? ''
  const status = Object.hasOwn(statusOptions, requested) ? requested : ''
  return <Entries key={kind + ':' + status} kind={kind} status={status} />
}
function Entries({ kind, status }: { kind: string; status: string }) {
  const [params, setParams] = useSearchParams()
  const creating = params.get('create') === '1'
  const [selected, select] = useState<string[]>([]),
    [copy, setCopy] = useState<Entry | null>(null),
    [edit, setEdit] = useState<Entry | 'new' | null>(null),
    [page, paginate] = useState(1),
    [search, find] = useState(''),
    q = useData<Entry[]>(
      '/admin/content/' +
        kind +
        '?' +
        new URLSearchParams({ page: String(page), q: search, ...(status && { status }) }),
    )
  return edit || creating ? (
    <Suspense fallback={<StudioLoading label="Loading editor…" />}>
      <Editor
        kind={kind}
        entry={edit === 'new' || !edit ? undefined : edit}
        initial={copy || undefined}
        done={() => {
          if (creating) {
            const next = new URLSearchParams(params)
            next.delete('create')
            setParams(next, { replace: true })
          }
          setEdit(null)
          setCopy(null)
          q.refetch()
        }}
      />
    </Suspense>
  ) : (
    <>
      <div className="sectionHead">
        <h2>{kind}</h2>
        <Button onClick={() => setEdit('new')}>Create entry</Button>
      </div>
      <div className="studio-filters">
        <label className="studio-filter-search">
          Search entries
          <Input
            type="search"
            value={search}
            maxLength={160}
            onChange={(e) => {
              find(e.target.value)
              select([])
              paginate(1)
            }}
          />
        </label>
        <label>
          Publication status
          <NativeSelect
            aria-label="Publication status"
            value={status}
            onChange={(event) => {
              const next = new URLSearchParams(params)
              if (event.target.value) next.set('status', event.target.value)
              else next.delete('status')
              setParams(next)
            }}
          >
            <option value="">All statuses</option>
            {Object.entries(statusOptions).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </label>
      </div>
      {q.error ? (
        <Feedback error={q.error} />
      ) : q.isPending ? (
        <StudioLoading label="Loading entries…" />
      ) : q.data?.length ? (
        q.data.map((e) => (
          <div className="listitem studio-entry-row" key={e._id}>
            <label className="studio-entry-selection">
              <Checkbox
                aria-label={'Select ' + e.title}
                checked={selected.includes(e._id)}
                onCheckedChange={(checked) =>
                  select(
                    checked === true ? [...selected, e._id] : selected.filter((id) => id !== e._id),
                  )
                }
              />
              <span className="studio-entry-label">
                <strong>{e.title}</strong>
                <small>{e.status}</small>
              </span>
            </label>
            <div className="studio-entry-actions">
              <Button variant="outline" onClick={() => setEdit(e)}>
                Edit
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setCopy({ ...e, title: e.title + ' (copy)', slug: '', status: 'draft' })
                  setEdit('new')
                }}
              >
                Duplicate
              </Button>
              {e.status === 'trashed' && (
                <Form
                  label="Delete permanently"
                  submit={async () => {
                    if (!confirm('Permanently delete this trashed entry and its revisions?'))
                      return 'Cancelled.'
                    await api('/admin/content/' + kind + '/' + e._id, 'DELETE', {
                      confirm: 'DELETE',
                    })
                    q.refetch()
                  }}
                >
                  {null}
                </Form>
              )}
            </div>
          </div>
        ))
      ) : (
        <Empty>{status || search ? 'No matching entries.' : 'No entries yet.'}</Empty>
      )}
      {selected.length > 0 && (
        <Form
          label={'Update ' + selected.length + ' selected'}
          submit={async (d) => {
            if (!confirm('Apply this status to the selected entries?')) return 'Cancelled.'
            await api('/admin/content/' + kind + '/bulk', 'POST', {
              ids: selected,
              status: d.get('status'),
            })
            select([])
            q.refetch()
          }}
        >
          <label>
            Bulk status
            <NativeSelect name="status">
              {['draft', 'review', 'published', 'archived', 'trashed'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </label>
        </Form>
      )}
      <div className="studio-entry-pagination" role="group" aria-label="Entry pagination">
        <span aria-live="polite">Page {page}</span>
        <div className="studio-entry-actions">
          <Button
            variant="outline"
            disabled={page <= 1 || q.isPending}
            onClick={() => paginate(page - 1)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={q.data?.length !== 30}
            onClick={() => paginate(page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </>
  )
}
