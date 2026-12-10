import { SearchBox } from '../components/ReaderTools'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Loading, Title, Cards, Empty, Feedback, useEntries } from '@shefin/ui'
import { CategoryFollow } from './Library'
import { Newsletter } from './Newsletter'

export function Browse() {
  const { pathname } = useLocation(),
    { slug } = useParams(),
    [params, set] = useSearchParams()
  const search = new URLSearchParams(params)
  const facet = pathname.split('/')[1]
  if (slug) search.set(facet, slug)
  const q = useEntries('posts', '?' + search.toString()),
    popular = useEntries('posts', '?sort=popular'),
    series = useEntries('series')
  const home = pathname === '/',
    title =
      slug ||
      { archive: 'Archive', posts: 'All articles', search: 'Search articles' }[facet] ||
      'The journal'
  return (
    <>
      <Title kicker="Shefin.dev / Journal" title={title}>
        {home
          ? 'Notes on computer science, software development and the things I’m learning.'
          : undefined}
      </Title>
      {facet === 'category' && slug && <CategoryFollow category={slug} />}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          const entries = Object.fromEntries(new FormData(e.currentTarget)) as Record<
            string,
            string
          >
          set(Object.fromEntries(Object.entries(entries).filter(([, v]) => v)))
        }}
      >
        <SearchBox initial={params.get('q') || ''} />
        <details>
          <summary>Filters</summary>
          <div className="row">
            {['category', 'tag', 'author', 'from', 'to'].map((k) => (
              <label key={k}>
                {k}
                <input
                  type={k === 'from' || k === 'to' ? 'date' : 'text'}
                  name={k}
                  defaultValue={params.get(k) || ''}
                />
              </label>
            ))}
          </div>
        </details>
        <label>
          Sort
          <select name="sort" defaultValue={params.get('sort') || 'latest'}>
            <option value="latest">Latest</option>
            <option value="popular">Most read</option>
            <option value="relevance">Relevance</option>
          </select>
        </label>
        <button>Search</button>
      </form>
      <section className="section">
        {' '}
        {home && q.data?.items.find((e) => e.featured) && (
          <article className="panel">
            <small>Featured article</small>
            <Cards items={q.data.items.filter((e) => e.featured).slice(0, 1)} prefix="/posts" />
          </article>
        )}
        <div className="sectionHead">
          <h2>{home ? 'Latest articles' : 'Articles'}</h2>
        </div>
        {q.isPending ? (
          <Loading label="Loading articles…" />
        ) : q.error ? (
          <Feedback error={q.error} retry={q.refetch} />
        ) : q.data.items.length ? (
          <Cards items={q.data.items} prefix="/posts" />
        ) : (
          <Empty>No articles match this view.</Empty>
        )}
        <div className="actions">
          {Number(params.get('page')) > 1 && (
            <button
              onClick={() => {
                params.set('page', String(Number(params.get('page')) - 1))
                set(params)
              }}
            >
              Previous
            </button>
          )}
          {q.data?.more && (
            <button
              onClick={() => {
                params.set('page', String(Number(params.get('page') || 1) + 1))
                set(params)
              }}
            >
              Next page
            </button>
          )}
        </div>
      </section>
      {home && popular.data?.items.some((e) => e.views > 0) && (
        <section>
          <h2>Most read</h2>
          <Cards
            items={popular.data.items.filter((e) => e.views > 0).slice(0, 3)}
            prefix="/posts"
          />
        </section>
      )}
      {home &&
        series.data?.items.map((s) => (
          <Link key={s._id} to={'/series/' + s.slug}>
            {s.title}
          </Link>
        ))}
      <Newsletter />
    </>
  )
}
