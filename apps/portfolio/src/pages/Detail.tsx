import { EntryBody } from '@shefin/ui'
import { useEffect } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Loading, Title, useData, Feedback, NotFound } from '@shefin/ui'
import { safeLink } from '@shefin/utils'
import type { Entry } from '@shefin/types'
export function Detail({ kind, fixed }: { kind: string; fixed?: string }) {
  const { slug } = useParams(),
    q = useData<Entry>('/content/' + kind + '/' + (fixed || slug))
  const navigate = useNavigate()
  const { search, hash } = useLocation()
  useEffect(() => {
    if (q.data && slug && q.data.slug !== slug)
      void navigate('/projects/' + encodeURIComponent(q.data.slug) + search + hash, {
        replace: true,
      })
  }, [q.data?.slug, slug, navigate, search, hash])
  if (q.isPending) return <Loading label="Loading…" />
  if (q.error)
    return (q.error as { status?: number }).status === 404 ? (
      <NotFound />
    ) : (
      <Feedback error={q.error} retry={q.refetch} />
    )
  const e = q.data
  return (
    <>
      <Title kicker={kind} title={e.title}>
        {e.summary}
      </Title>
      <article className="reading">
        {e.cover && <img src={e.cover} alt={e.alt} />}
        <EntryBody entry={e} />
        {Object.entries(e.fields || {})
          .filter(([k]) => !['screenshots', 'related'].includes(k))
          .map(([k, v]) => (
            <p key={k}>
              <strong>{k} </strong>
              {safeLink(v) ? <a href={v}>Open link ↗</a> : v}
            </p>
          ))}
        {(e.fields?.screenshots || '')
          .split(/\s+/)
          .filter((v) => safeLink(v))
          .map((v, i) => (
            <img loading="lazy" key={v} src={v} alt={e.title + ' screenshot ' + (i + 1)} />
          ))}
        {(e.fields?.related || '')
          .split(',')
          .map((v) => v.trim())
          .filter((v) => /^[a-z0-9-]+$/.test(v))
          .map((v) => (
            <Link className="listitem" key={v} to={'/projects/' + v}>
              {v.replaceAll('-', ' ')} ↗
            </Link>
          ))}
      </article>
    </>
  )
}
declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: Record<string, unknown>) => string
      remove: (id: string) => void
      reset: (id: string) => void
    }
  }
}
