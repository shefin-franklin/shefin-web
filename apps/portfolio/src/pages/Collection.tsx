import { EntryBody } from '@shefin/ui'
import { useSearchParams } from 'react-router-dom'
import { Loading, Title, Empty, Cards, useEntries, Feedback } from '@shefin/ui'
import { api } from '@shefin/api-client'
import { safeLink } from '@shefin/utils'
import { useOwner } from '../hooks/useOwner'
export function Collection({ kind, title }: { kind: string; title: string }) {
  const [params, setParams] = useSearchParams(),
    q = useEntries(kind, '?' + params.toString()),
    p = useOwner()
  return (
    <>
      <Title kicker="Portfolio" title={title} />
      {kind === 'projects' && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            setParams(
              new URLSearchParams(
                new FormData(e.currentTarget) as unknown as Record<string, string>,
              ),
            )
          }}
        >
          <label>
            Search projects
            <input name="q" defaultValue={params.get('q') || ''} />
          </label>
          <label>
            Category
            <input name="category" defaultValue={params.get('category') || ''} />
          </label>
          <label>
            Sort
            <select name="sort" defaultValue={params.get('sort') || 'latest'}>
              <option value="latest">Latest</option>
              <option value="title">Title</option>
            </select>
          </label>
          <button>Search</button>
        </form>
      )}
      <section className="section">
        {q.isPending ? (
          <Loading label="Loading…" />
        ) : q.error ? (
          <Feedback error={q.error} retry={q.refetch} />
        ) : q.data.items.length ? (
          kind === 'projects' ? (
            <Cards items={q.data.items} prefix="/projects" />
          ) : (
            q.data.items.map((e) => (
              <article className="panel" key={e._id}>
                <h2>{e.title}</h2>
                <p>{e.summary}</p>
                <EntryBody entry={e} />
                {safeLink(e.fields?.url) && (
                  <a
                    className="textlink"
                    href={e.fields.url}
                    onClick={() => {
                      if (kind === 'resume')
                        void api('/analytics', 'POST', { kind: 'resume', target: e.slug }).catch(
                          () => {},
                        )
                    }}
                  >
                    {kind === 'resume' ? 'Download PDF' : 'Open link'} ↗
                  </a>
                )}
              </article>
            ))
          )
        ) : (
          <Empty>
            {kind === 'education'
              ? p.degree + ' · ' + p.institution + ' · ' + p.year
              : 'No published entries yet.'}
          </Empty>
        )}
        {q.data?.more && (
          <button
            onClick={() => {
              params.set('page', String(Number(params.get('page') || 1) + 1))
              setParams(params)
            }}
          >
            Next page
          </button>
        )}
        {kind === 'resume' && <button onClick={() => window.print()}>Print résumé</button>}
      </section>
    </>
  )
}
