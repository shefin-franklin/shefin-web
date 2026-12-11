import { Checkbox } from '../studio/ui/checkbox'
import { NativeSelect } from '../studio/ui/native-select'
import { Input } from '../studio/ui/input'
import { Button } from '../studio/ui/button'
import { useState, lazy, Suspense } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { api } from '@shefin/api-client'
import { Loading, Form, Feedback, Empty, useData } from '@shefin/ui'
import type { Entry } from '@shefin/types'
const Editor = lazy(() => import('./Editor').then((m) => ({ default: m.Editor })))
/** Remount the editor list when switching content kinds. */
export function Contents() {
  const { kind = 'posts' } = useParams()
  return <Entries key={kind} kind={kind} />
}
function Entries({ kind }: { kind: string }) {
  const [params, setParams] = useSearchParams()
  const creating = params.get('create') === '1'
  const [selected, select] = useState<string[]>([]),
    [copy, setCopy] = useState<Entry | null>(null),
    [edit, setEdit] = useState<Entry | 'new' | null>(null),
    [page, paginate] = useState(1),
    [search, find] = useState(''),
    q = useData<Entry[]>(
      '/admin/content/' + kind + '?page=' + page + '&q=' + encodeURIComponent(search),
    )
  return edit || creating ? (
    <Suspense fallback={<Loading label="Loading editor…" />}>
      <Editor
        kind={kind}
        entry={edit === 'new' || !edit ? undefined : edit}
        initial={copy || undefined}
        done={() => {
          if (creating) setParams({}, { replace: true })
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
      <label>
        Search entries
        <Input
          type="search"
          value={search}
          onChange={(e) => {
            find(e.target.value)
            paginate(1)
          }}
        />
      </label>
      {q.error ? (
        <Feedback error={q.error} />
      ) : q.data?.length ? (
        q.data.map((e) => (
          <div className="listitem" key={e._id}>
            <label>
              <Checkbox
                aria-label={'Select ' + e.title}

                checked={selected.includes(e._id)}
                onCheckedChange={(checked) =>
                  select(
                    checked === true ? [...selected, e._id] : selected.filter((id) => id !== e._id),
                  )
                }
              />
            </label>
            <div>
              <small>{e.status}</small>
              <br />
              {e.title}
            </div>
            <div className="row">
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
        <Empty>{q.isPending ? 'Loading entries…' : 'No entries yet.'}</Empty>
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
      <div className="actions">
        <Button variant="outline" disabled={page <= 1} onClick={() => paginate(page - 1)}>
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
    </>
  )
}
