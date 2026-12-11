import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '@shefin/ui'
/** Debounce suggestions independently of search form submission. */
export function SearchBox({ initial }: { initial: string }) {
  const [text, set] = useState(initial),
    [query, debounce] = useState(initial)
  useEffect(() => {
    const t = setTimeout(() => debounce(text.trim()), 300)
    return () => clearTimeout(t)
  }, [text])
  const q = useData<{ title: string; slug: string }[]>(
    '/suggestions?q=' + encodeURIComponent(query),
    query.length >= 2,
  )
  return (
    <label>
      Search articles
      <input
        name="q"
        type="search"
        placeholder="Search the journal"
        value={text}
        list="suggested-titles"
        onChange={(e) => set(e.target.value)}
      />
      <datalist id="suggested-titles">
        {q.data?.map((s) => (
          <option key={s.slug} value={s.title} />
        ))}
      </datalist>
    </label>
  )
}
export function Neighbors({ id }: { id: string }) {
  const q = useData<Record<'previous' | 'next', { title: string; slug: string } | null>>(
      '/posts/' + id + '/neighbors',
    ),
    counts = useData<{ reactions: number; comments: number; views: number }>(
      '/posts/' + id + '/counts',
    )
  return (
    <>
      <p className="journal-engagement">
        {counts.data &&
          counts.data.views +
            ' views · ' +
            counts.data.reactions +
            ' reactions · ' +
            counts.data.comments +
            ' comments'}
      </p>
      <div className="row journal-neighbors">
        {Object.entries(q.data || {}).map(
          ([k, v]) =>
            v && (
              <Link key={k} className="card" to={'/posts/' + v.slug}>
                <small>{k} article</small>
                <h3>{v.title}</h3>
              </Link>
            ),
        )}
      </div>
    </>
  )
}
