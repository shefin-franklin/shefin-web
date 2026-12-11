import { Checkbox } from '../studio/ui/checkbox'
import { Input } from '../studio/ui/input'
import { NativeSelect } from '../studio/ui/native-select'
import { Button } from '../studio/ui/button'
import { Attributes, valuesFrom } from '../components/Attributes'
import { useEffect, useRef, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import { Image } from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { api, origins } from '@shefin/api-client'
import type { Entry } from '@shefin/types'
import { Form, Field, useData } from '@shefin/ui'
/** Keep editing and publication controls inside the same entry workflow. */
export function Editor({
  kind,
  entry,
  initial,
  done,
}: {
  kind: string
  entry?: Entry
  initial?: Entry
  done: () => void
}) {
  const [preview, setPreview] = useState(false),
    [full, setFull] = useState(false),
    [body, setBody] = useState((initial || entry)?.body || ''),
    [dirty, mark] = useState(false),
    [saved, status] = useState(''),
    [revision, setRevision] = useState<Entry | null>(null),
    [version, setVersion] = useState(0)
  const panel = useRef<HTMLDivElement>(null),
    draftKey = '/admin/content/' + kind + '/working/' + (entry?._id || 'new'),
    baseline = revision || initial || entry,
    storage = useRef(false)
  const backup = useData<Record<string, string> | null>(draftKey)
  const revisions = useData<{ _id: string; snapshot: Entry; createdAt: string }[]>(
      '/admin/content/' + kind + '/' + entry?._id + '/revisions',
      !!entry,
    ),
    media = useData<{ url: string; title: string; alt: string }[]>('/admin/media')
  const editor = useEditor({
    extensions: [StarterKit, Markdown, Image, TableKit, TaskList, TaskItem],
    content: body,
    contentType: 'markdown',
    editorProps: {
      handleDrop: (view, event) => {
        const file = event.dataTransfer?.files[0]
        if (!file) return false
        event.preventDefault()
        const data = new FormData()
        data.set('file', file)
        data.set('folder', 'blog/content')
        void api<{ url: string }>('/admin/media', 'POST', data)
          .then((m) => {
            if (!view.isDestroyed) {
              const node = view.state.schema.nodes.image.create({ src: m.url, alt: file.name })
              view.dispatch(view.state.tr.replaceSelectionWith(node))
            }
          })
          .catch((e) => status(e.message))
        return true
      },
    },
    onUpdate: ({ editor }) => {
      setBody(editor.getMarkdown())
      mark(true)
    },
  })
  useEffect(() => {
    if (!dirty || !panel.current) return
    const timer = setTimeout(() => {
      const form = panel.current?.querySelector('form')
      if (form) {
        const data = Object.fromEntries(
          Array.from(new FormData(form).entries()).filter(([, v]) => typeof v === 'string'),
        )
        void api(draftKey, 'PUT', { ...data, body })
          .then(() => status('Draft saved to your account.'))
          .catch(() => status('Autosave unavailable. Save manually before leaving.'))
      }
    }, 900)
    return () => clearTimeout(timer)
  }, [dirty, body, draftKey, version])
  function restoreLocal() {
    const d = backup.data
    if (!d) return
    setRevision({
      ...entry,
      ...d,
      body: d.body,
      featured: d.featured === 'on',
      commentsEnabled: d.commentsEnabled === 'on',
      tags: String(d.tags || '').split(','),
      fields: {
        ...JSON.parse(d.fields || '{}'),
        ...Object.fromEntries(
          Object.entries(d)
            .filter(([k]) => k.startsWith('attr_'))
            .map(([k, v]) => [k.slice(5), v]),
        ),
      },
    } as Entry)
    editor?.commands.setContent(d.body, { contentType: 'markdown' })
    setBody(d.body)
    storage.current = true
  }
  const toolbar = (label: string, fn: () => unknown) => (
    <Button variant="outline" type="button" onClick={fn}>
      {label}
    </Button>
  )
  return (
    <div
      className={'panel ' + (full ? 'fullscreen' : '')}
      ref={panel}
      onChange={() => {
        mark(true)
        setVersion((v) => v + 1)
      }}
    >
      <div className="sectionHead">
        <h2>{entry ? 'Edit entry' : 'New entry'}</h2>
        <Button variant="outline" onClick={done}>
          Close
        </Button>
      </div>
      {backup.data && !storage.current && (
        <Button variant="outline" onClick={restoreLocal}>
          Recover autosaved draft
        </Button>
      )}
      <Form
        key={revision ? JSON.stringify(revision) : 'original'}
        label="Save entry"
        submit={async (d) => {
          const data = {
            ...valuesFrom(d),
            body,
            featured: !!d.get('featured'),
            commentsEnabled: !!d.get('commentsEnabled'),
            order: Number(d.get('order') || 0),
            tags: String(d.get('tags') || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            publishAt: d.get('publishAt')
              ? new Date(String(d.get('publishAt'))).toISOString()
              : undefined,
          }
          const result = await api(
            '/admin/content/' + kind + (entry ? '/' + entry._id : ''),
            entry ? 'PUT' : 'POST',
            data,
            entry ? { 'If-Match': String(entry.__v ?? 0) } : {},
          )
          await api(draftKey, 'DELETE')
          done()
          return result
        }}
      >
        <Field name="title" label="Title" value={baseline?.title} />
        <Field name="slug" label="Custom slug (optional)" value={baseline?.slug} required={false} />
        <Field
          name="summary"
          label="Summary"
          type="textarea"
          value={baseline?.summary}
          required={false}
        />
        <label>Body</label>
        <div className="row">
          {toolbar('Bold', () => editor?.chain().focus().toggleBold().run())}
          {toolbar('Italic', () => editor?.chain().focus().toggleItalic().run())}
          {toolbar('H2', () => editor?.chain().focus().toggleHeading({ level: 2 }).run())}
          {toolbar('List', () => editor?.chain().focus().toggleBulletList().run())}
          {toolbar('Tasks', () => editor?.chain().focus().toggleTaskList().run())}
          {toolbar('Quote', () => editor?.chain().focus().toggleBlockquote().run())}
          {toolbar('Code', () => editor?.chain().focus().toggleCodeBlock().run())}
          {toolbar('Table', () => editor?.chain().focus().insertTable({ rows: 2, cols: 2 }).run())}
          {toolbar('Link', () => {
            const url = prompt('Enter an HTTPS URL')
            if (url?.startsWith('https://')) editor?.chain().focus().setLink({ href: url }).run()
          })}
          {toolbar('Equation', () => editor?.chain().focus().insertContent('$$x^2$$').run())}
          {toolbar('Callout', () =>
            editor
              ?.chain()
              .focus()
              .insertContent('<blockquote><p><strong>Note</strong></p><p></p></blockquote>')
              .run(),
          )}
          {toolbar('Undo', () => editor?.commands.undo())}
          {toolbar('Redo', () => editor?.commands.redo())}
          {toolbar('Preview', () => setPreview(!preview))}
          {toolbar('Fullscreen', () => setFull(!full))}
        </div>
        {preview ? (
          <article
            className="reading"
            dangerouslySetInnerHTML={{
              __html: DOMPurify.sanitize(marked.parse(body, { async: false })),
            }}
          />
        ) : (
          <div className="editor">
            <EditorContent editor={editor} />
          </div>
        )}
        <small>
          {body.trim().split(/\s+/).filter(Boolean).length} words ·{' '}
          {Math.max(1, Math.ceil(body.split(/\s+/).length / 220))} min read
        </small>
        <label>
          Insert media
          <NativeSelect
            defaultValue=""
            onChange={(e) => {
              if (e.target.value)
                editor
                  ?.chain()
                  .focus()
                  .setImage({
                    src: e.target.value,
                    alt: media.data?.find((m) => m.url === e.target.value)?.alt,
                  })
                  .run()
              e.target.value = ''
            }}
          >
            <option value="">Choose an image</option>
            {media.data?.map((m) => (
              <option key={m.url} value={m.url}>
                {m.title}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label>
          Import Markdown
          <Input
            type="file"
            accept=".md,.txt"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (f && f.size <= 180000)
                editor?.commands.setContent(await f.text(), { contentType: 'markdown' })
            }}
          />
        </label>
        {toolbar('Export Markdown', () => {
          const a = document.createElement('a')
          a.href = URL.createObjectURL(new Blob([body]))
          a.download = (baseline?.slug || 'draft') + '.md'
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 1000)
        })}
        <label>
          Publication state
          <NativeSelect name="status" defaultValue={baseline?.status || 'draft'}>
            {['draft', 'review', 'scheduled', 'published', 'unlisted', 'archived', 'trashed'].map(
              (s) => (
                <option key={s}>{s}</option>
              ),
            )}
          </NativeSelect>
        </label>
        <label>
          Publication time
          <Input
            type="datetime-local"
            name="publishAt"
            defaultValue={
              baseline?.publishAt
                ? new Date(
                    Date.parse(baseline.publishAt) -
                      new Date(baseline.publishAt).getTimezoneOffset() * 60000,
                  )
                    .toISOString()
                    .slice(0, 16)
                : ''
            }
          />
        </label>
        {(['category', 'series', 'author', 'cover', 'alt', 'order'] as const).map((k) => (
          <Field
            key={k}
            name={k}
            label={
              {
                cover: 'Cover image URL',
                alt: 'Cover image description',
                order: 'Display order',
                category: 'Category',
                series: 'Series',
                author: 'Author',
              }[k]
            }
            value={String(baseline?.[k] || '')}
            required={false}
          />
        ))}
        <Field
          name="tags"
          label="Tags (comma-separated)"
          value={baseline?.tags.join(', ')}
          required={false}
        />
        <label>
          <Checkbox name="featured" defaultChecked={baseline?.featured} />
          Featured
        </label>
        <label>
          <Checkbox name="commentsEnabled" defaultChecked={baseline?.commentsEnabled ?? true} />
          Allow comments
        </label>
        <Attributes kind={kind} values={baseline?.fields || {}} />
        <p role="status">{saved}</p>
      </Form>
      {entry && (
        <>
          {kind === 'posts' && (
            <Form
              label="Create private preview link"
              submit={async () => {
                const t = await api<string>(
                  '/admin/content/posts/' + entry._id + '/preview',
                  'POST',
                )
                return origins.blog + '/preview/' + t
              }}
            >
              {null}
            </Form>
          )}
          {revisions.data?.map((r) => (
            <Button
              variant="outline"
              key={r._id}
              onClick={() => {
                setRevision(r.snapshot)
                editor?.commands.setContent(r.snapshot.body, { contentType: 'markdown' })
                setBody(r.snapshot.body)
              }}
            >
              Restore {new Date(r.createdAt).toLocaleString()}
            </Button>
          ))}
        </>
      )}
    </div>
  )
}
