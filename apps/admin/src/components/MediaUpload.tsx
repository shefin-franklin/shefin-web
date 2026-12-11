import { Button } from '../studio/ui/button'
import { NativeSelect } from '../studio/ui/native-select'
import { Input } from '../studio/ui/input'
import { useEffect, useRef, useState } from 'react'
import { apiBase } from '@shefin/api-client'

type Status = 'Queued' | 'Uploading' | 'Processing' | 'Saved' | 'Rejected' | 'Unconfirmed'
interface UploadFile {
  file: File
  status: Status
  percent?: number
  message?: string
}

function sendFile(
  file: File,
  folder: string,
  alt: string,
  signal: AbortSignal,
  update: (patch: Partial<UploadFile>) => void,
): Promise<void> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest(),
      body = new FormData()
    body.set('file', file)
    body.set('folder', folder)
    body.set('alt', alt)
    const abort = () => xhr.abort()
    signal.addEventListener('abort', abort, { once: true })
    const unknown = () =>
      update({
        status: 'Unconfirmed',
        message: 'Check the media library before uploading this file again.',
      })
    xhr.upload.onprogress = (e) =>
      update({
        status: 'Uploading',
        percent: e.lengthComputable ? Math.floor((e.loaded * 100) / e.total) : undefined,
      })
    xhr.upload.onload = () => update({ status: 'Processing', percent: 100 })
    xhr.onload = () => {
      if (
        xhr.status >= 200 &&
        xhr.status < 300 &&
        xhr.response?.success &&
        xhr.response.data?._id
      ) {
        update({ status: 'Saved', message: undefined })
        return
      }
      if (xhr.status >= 400 && xhr.status < 500 && xhr.response?.error?.message) {
        update({ status: 'Rejected', message: xhr.response.error.message })
        return
      }
      unknown()
    }
    xhr.onerror = xhr.ontimeout = xhr.onabort = unknown
    xhr.onloadend = () => {
      signal.removeEventListener('abort', abort)
      resolve()
    }
    xhr.open('POST', apiBase + '/admin/media')
    xhr.withCredentials = true
    xhr.setRequestHeader('X-Shefin-Request', '1')
    xhr.responseType = 'json'
    xhr.timeout = 90000
    xhr.send(body)
  })
}

/** Track each file independently so a rejected upload can be retried on its own. */
export function MediaUpload({ folders, onFinish }: { folders: string[]; onFinish: () => unknown }) {
  const [items, setItems] = useState<UploadFile[]>([]),
    [busy, setBusy] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      active.current?.abort()
    },
    [],
  )
  const pending = items.filter((i) => i.status === 'Queued' || i.status === 'Rejected')
  const retry = items.some((i) => i.status === 'Rejected')
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault()
        if (active.current || !pending.length) return
        const form = new FormData(e.currentTarget),
          folder = String(form.get('folder')),
          alt = String(form.get('alt') || '')
        const controller = new AbortController()
        active.current = controller
        setBusy(true)
        try {
          for (const [index, item] of items.entries()) {
            if (controller.signal.aborted) break
            if (item.status !== 'Queued' && item.status !== 'Rejected') continue
            const update = (patch: Partial<UploadFile>) => {
              if (!controller.signal.aborted)
                setItems((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
            }
            update({ status: 'Uploading', percent: undefined, message: undefined })
            try {
              await sendFile(item.file, folder, alt, controller.signal, update)
            } catch {
              update({
                status: 'Unconfirmed',
                message: 'Check the media library before uploading this file again.',
              })
            }
          }
        } finally {
          active.current = null
          if (!controller.signal.aborted) {
            setBusy(false)
            onFinish()
          }
        }
      }}
    >
      <label>
        Files
        <Input
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          multiple
          required
          disabled={busy}
          onChange={(e) =>
            setItems(Array.from(e.target.files || [], (file) => ({ file, status: 'Queued' })))
          }
        />
      </label>
      <label>
        Destination
        <NativeSelect name="folder" disabled={busy}>
          {folders.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </NativeSelect>
      </label>
      <label>
        Image description
        <Input name="alt" maxLength={300} disabled={busy} />
      </label>
      {items.length > 0 && (
        <ul aria-label="Upload queue">
          {items.map((item, i) => (
            <li key={i}>
              <strong>{item.file.name}</strong> <span>{item.status}</span>
              {item.status === 'Uploading' && (
                <progress
                  aria-label={'Upload progress for ' + item.file.name}
                  max={100}
                  value={item.percent}
                />
              )}{' '}
              {item.status === 'Uploading' && item.percent !== undefined && item.percent + '%'}
              {item.message && <p>{item.message}</p>}
            </li>
          ))}
        </ul>
      )}
      <Button disabled={busy || !pending.length}>
        {busy ? 'Uploading…' : retry ? 'Retry rejected files' : 'Upload files'}
      </Button>
      {items.length > 0 && (
        <span role="status">
          {items.filter((i) => i.status === 'Saved').length} of {items.length} files saved.
        </span>
      )}
    </form>
  )
}
