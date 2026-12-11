import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { imageUrl } from '@shefin/utils'
import type { Entry } from '@shefin/types'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

/** A single link per article keeps keyboard navigation consistent with or without a cover. */
export function ArticleList({ entries }: { entries: Entry[] }) {
  return (
    <ul className="journal-entries">
      {entries.map((entry) => {
        const date = new Date(entry.publishAt)
        return (
          <li key={entry._id}>
            <Link className="journal-entry" to={'/posts/' + entry.slug}>
              <div className="journal-entry-copy">
                <div className="journal-meta">
                  {Number.isFinite(date.valueOf()) && (
                    <time dateTime={entry.publishAt}>{dateFormat.format(date)}</time>
                  )}
                  {entry.category && <span>{entry.category}</span>}
                </div>
                <h3>{entry.title}</h3>
                {entry.summary && <p>{entry.summary}</p>}
              </div>
              {entry.cover && (
                <img
                  src={imageUrl(entry.cover, 360)}
                  alt={entry.alt || ''}
                  loading="lazy"
                  width={160}
                  height={100}
                />
              )}
              <ArrowUpRight className="journal-entry-arrow" size={17} aria-hidden="true" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
