import { StudioLoading } from '../studio/StudioLoading'
import { Button } from '../studio/ui/button'
import { NativeSelect } from '../studio/ui/native-select'
import { Input } from '../studio/ui/input'
import { MediaReplacement } from '../components/MediaReplacement'
import { MediaUpload } from '../components/MediaUpload'
import { useState } from 'react'
import { api } from '@shefin/api-client'
import { Field, Form, useData, Feedback, Empty } from '@shefin/ui'
interface Asset {
  _id: string
  url: string
  folder: string
  bytes: number
  title: string
  alt: string
}
const folders = [
  'shared',
  'portfolio/profile',
  'portfolio/projects',
  'portfolio/resume',
  'blog/covers',
  'blog/content',
  'branding',
]
/** Manage assets separately from the entries that reference them. */
export default function MediaLibrary() {
  const [search, setSearch] = useState(''),
    [folder, setFolder] = useState(''),
    [notice, setNotice] = useState(''),
    q = useData<Asset[]>(
      '/admin/media?q=' + encodeURIComponent(search) + '&folder=' + encodeURIComponent(folder),
    )
  return (
    <div className="stack">
      <h2>Media library</h2>
      <MediaUpload folders={folders} onFinish={q.refetch} />
      <span role="status">{notice}</span>
      <div className="studio-filters">
        <label className="studio-filter-search">
          Search media
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label>
          Folder
          <NativeSelect value={folder} onChange={(e) => setFolder(e.target.value)}>
            <option value="">All folders</option>
            {folders.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </NativeSelect>
        </label>
      </div>
      {q.error ? (
        <Feedback error={q.error} />
      ) : q.isPending ? (
        <StudioLoading label="Loading media…" />
      ) : q.data?.length ? (
        <div className="cards">
          {q.data.map((a) => (
            <article className="card" key={a._id}>
              {a.url.endsWith('.pdf') ? (
                <a href={a.url}>Open PDF</a>
              ) : (
                <img src={a.url} alt={a.alt} />
              )}
              <h3>{a.title}</h3>
              <p>
                {a.folder} · {Math.ceil(a.bytes / 1024)} KB
              </p>
              <Button
                variant="outline"
                onClick={() =>
                  navigator.clipboard
                    .writeText(a.url)
                    .then(() => setNotice('URL copied.'))
                    .catch(() => setNotice(a.url))
                }
              >
                Copy URL
              </Button>
              <details>
                <summary>Edit asset</summary>
                <Form
                  after={q.refetch}
                  submit={(d) => api('/admin/media/' + a._id, 'PATCH', Object.fromEntries(d))}
                >
                  <Field name="title" value={a.title} />
                  <Field name="alt" value={a.alt} required={false} />
                </Form>
                <Form
                  label="Delete unused asset"
                  after={q.refetch}
                  submit={() =>
                    confirm('Permanently delete this asset?')
                      ? api('/admin/media/' + a._id, 'DELETE', { confirm: 'DELETE' })
                      : Promise.resolve('Cancelled.')
                  }
                >
                  {null}
                </Form>
              </details>
              {!a.folder?.startsWith('users/avatars/') && <MediaReplacement id={a._id} />}
            </article>
          ))}
        </div>
      ) : (
        <Empty>No matching assets.</Empty>
      )}
    </div>
  )
}
