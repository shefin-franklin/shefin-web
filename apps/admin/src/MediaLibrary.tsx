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
export default function MediaLibrary() {
  const [search, setSearch] = useState(''),
    [folder, setFolder] = useState(''),
    [progress, setProgress] = useState(''),
    q = useData<Asset[]>(
      '/admin/media?q=' + encodeURIComponent(search) + '&folder=' + encodeURIComponent(folder),
    )
  return (
    <div className="stack">
      <h2>Media library</h2>
      <Form
        label="Upload files"
        after={q.refetch}
        submit={async (d) => {
          const files = d.getAll('files').filter((f): f is File => f instanceof File && f.size > 0)
          if (!files.length) throw Error('Choose one or more files.')
          for (const [i, f] of files.entries()) {
            setProgress('Uploading ' + (i + 1) + ' of ' + files.length)
            const form = new FormData()
            form.set('file', f)
            form.set('folder', String(d.get('folder')))
            form.set('alt', String(d.get('alt') || ''))
            await api('/admin/media', 'POST', form)
            await q.refetch()
          }
          setProgress('')
          return files.length + ' file(s) uploaded.'
        }}
      >
        <label>
          Files
          <input
            name="files"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            multiple
            required
          />
        </label>
        <label>
          Destination
          <select name="folder">
            {folders.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <Field name="alt" label="Image description" required={false} />
      </Form>
      <span role="status">{progress}</span>
      <div className="row">
        <label>
          Search media
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label>
          Folder
          <select value={folder} onChange={(e) => setFolder(e.target.value)}>
            <option value="">All folders</option>
            {folders.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
      </div>
      {q.error ? (
        <Feedback error={q.error} />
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
              <button
                onClick={() =>
                  navigator.clipboard
                    .writeText(a.url)
                    .then(() => setProgress('URL copied.'))
                    .catch(() => setProgress(a.url))
                }
              >
                Copy URL
              </button>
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
            </article>
          ))}
        </div>
      ) : (
        <Empty>{q.isPending ? 'Loading media…' : 'No matching assets.'}</Empty>
      )}
    </div>
  )
}
