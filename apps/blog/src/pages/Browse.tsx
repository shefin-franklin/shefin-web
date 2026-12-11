import { ArticleList } from '../components/ArticleList'
import { SearchBox } from '../components/ReaderTools'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Loading, Title, Empty, Feedback, useEntries } from '@shefin/ui'
import { CategoryFollow } from './Library'
import { Newsletter } from './Newsletter'

/** URL parameters keep search, filters and pagination shareable. */
export function Browse() {
  const { pathname } = useLocation(),
    { slug } = useParams(),
    [params, set] = useSearchParams()
  const search = new URLSearchParams(params)
  const facet = pathname.split('/')[1]
  if (slug) search.set(facet, slug)
  const home = pathname === '/'
  const q = useEntries('posts', '?' + search.toString()),
    popular = useEntries('posts', '?sort=popular', home),
    series = useEntries('series', '', home)
  const title =
    slug ||
    { archive: 'Archive', posts: 'All articles', search: 'Search articles' }[facet] ||
    'The journal'
  const featured = home && !params.size ? q.data?.items.find((entry) => entry.featured) : undefined
  const entries = q.data?.items.filter((entry) => entry._id !== featured?._id) ?? []
  return (
    <div className="journal-browse">
      <Title title={title}>
        {home
          ? 'Notes on computer science, software development and the things I’m learning.'
          : undefined}
      </Title>
      {facet === 'category' && slug && <CategoryFollow category={slug} />}
      <form
        className="journal-search"
        key={pathname + params.toString()}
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
      {featured && (
        <section aria-labelledby="featured-article" className="journal-featured">
          <h2 id="featured-article">Featured article</h2>
          <ArticleList entries={[featured]} />
        </section>
      )}
      <section className="journal-section" aria-labelledby="journal-results">
        <h2 id="journal-results">{home ? 'Latest articles' : 'Articles'}</h2>
        {q.isPending ? (
          <Loading label="Loading articles…" />
        ) : q.error ? (
          <Feedback error={q.error} retry={q.refetch} />
        ) : entries.length ? (
          <ArticleList entries={entries} />
        ) : (
          <Empty>{featured ? 'No other articles yet.' : 'No articles match this view.'}</Empty>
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
        <section className="journal-section">
          <h2>Most read</h2>
          <ArticleList entries={popular.data.items.filter((e) => e.views > 0).slice(0, 3)} />
        </section>
      )}
      {home && Boolean(series.data?.items.length) && (
        <section className="journal-section">
          <h2>Series</h2>
          <ul className="journal-series">
            {series.data?.items.map((entry) => (
              <li key={entry._id}>
                <Link to={'/series/' + entry.slug}>{entry.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Newsletter />
    </div>
  )
}
