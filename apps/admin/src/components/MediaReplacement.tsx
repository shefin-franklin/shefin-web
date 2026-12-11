import { StudioLoading } from '../studio/StudioLoading'
import { Button } from '../studio/ui/button'
import { NativeSelect } from '../studio/ui/native-select'
import { useState } from 'react'
import { api } from '@shefin/api-client'
import { Feedback, Field, Form, useData } from '@shefin/ui'
interface Usage {
  _id: string
  title: string
  kind: string
  status: string
  __v: number
}
/** Replace an individual content reference through the media library. */
export function MediaReplacement({ id }: { id: string }) {
  const [open, setOpen] = useState(false),
    [page, setPage] = useState(1),
    [notice, setNotice] = useState('')
  const base = '/admin/media/' + id
  const usage = useData<{ items: Usage[]; more: boolean }>(base + '/usage?page=' + page, open)
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Replace in content</summary>
      <p role="status">{notice}</p>
      {usage.error ? (
        <Feedback error={usage.error} retry={usage.refetch} />
      ) : usage.data ? (
        <>
          {usage.data.items.length ? (
            <Form
              label="Replace in selected entry"
              submit={async (data) => {
                const entry = usage.data?.items.find((item) => item._id === data.get('entry'))
                if (!entry) throw Error('Refresh the entry list and choose an entry.')
                const replacementUrl = String(data.get('replacementUrl')).trim()
                if (!confirm('Replace this asset in “' + entry.title + '”?')) return 'Cancelled.'
                await api(base + '/replace', 'POST', {
                  entry: entry._id,
                  version: entry.__v,
                  replacementUrl,
                })
                setNotice('Asset replaced in “' + entry.title + '”.')
                await usage.refetch()
              }}
            >
              <label>
                Content entry
                <NativeSelect name="entry" required>
                  {usage.data.items.map((item) => (
                    <option key={item._id} value={item._id}>
                      {item.title} ({item.kind}, {item.status})
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <Field name="replacementUrl" label="Replacement library URL" type="url" />
            </Form>
          ) : (
            <p>No matching entries on this page.</p>
          )}
          <Button variant="outline" onClick={() => usage.refetch()}>
            Refresh entries
          </Button>
          {page > 1 && (
            <Button variant="outline" onClick={() => setPage(page - 1)}>
              Previous entries
            </Button>
          )}
          {usage.data.more && (
            <Button variant="outline" onClick={() => setPage(page + 1)}>
              Next entries
            </Button>
          )}
        </>
      ) : (
        <StudioLoading label="Loading entries…" />
      )}
    </details>
  )
}
