import DOMPurify from 'dompurify'
import type { Entry } from '@shefin/types'

/** Render the editor’s HTML format alongside existing plain-text portfolio entries. */
export function EntryBody({ entry }: { entry: Pick<Entry, 'body' | 'bodyFormat'> }) {
  if (!entry.body) return null
  if (entry.bodyFormat !== 'html') return <p style={{ whiteSpace: 'pre-wrap' }}>{entry.body}</p>
  return (
    <div
      dangerouslySetInnerHTML={{
        __html: DOMPurify.sanitize(entry.body, {
          FORBID_TAGS: ['form', 'input', 'style', 'iframe'],
          FORBID_ATTR: ['style'],
        }),
      }}
    />
  )
}
