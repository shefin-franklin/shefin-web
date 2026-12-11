import { Search } from 'lucide-react'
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
  const page = Math.min(1000, Math.max(1, Math.trunc(Number(params.get('page'))) || 1))
  const hasFilters = [...params.keys()].some((key) => key !== 'page')
  function goToPage(nextPage: number) {
    const next = new URLSearchParams(params)
    if (nextPage === 1) next.delete('page')
    else next.set('page', String(nextPage))
    set(next)
  }
  const q = useEntries('posts', '?' + search.toString()),
    popular = useEntries('posts', '?sort=popular', home),
    series = useEntries('series', '', home),
    categories = useEntries('categories', '', true)
  const title =
    categories.data?.items.find((entry) => facet === 'category' && entry.slug === slug)?.title ||
    slug ||
    { archive: 'Archive', posts: 'All articles', search: 'Search articles' }[facet] ||
    'The journal'
  const featured = home && !params.size ? q.data?.items.find((entry) => entry.featured) : undefined
  const entries = q.data?.items.filter((entry) => entry._id !== featured?._id) ?? []
  return (
    <div className={home ? 'journal-browse journal-home' : 'journal-browse'}>
      <Title title={title}>
        {home
          ? 'Notes on computer science, software development and the things I’m learning.'
          : undefined}
      </Title>
      <div className="journal-layout">
        <div className="journal-main">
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
              set(
                Object.fromEntries(
                  Object.entries(entries).filter(
                    ([key, value]) => value && !(key === 'sort' && value === 'latest'),
                  ),
                ),
              )
            }}
          >
            <div className="journal-search-controls">
              <SearchBox initial={params.get('q') || ''} />
              <label>
                Sort
                <select name="sort" defaultValue={params.get('sort') || 'latest'}>
                  <option value="latest">Latest</option>
                  <option value="popular">Most read</option>
                  <option value="relevance">Relevance</option>
                </select>
              </label>
              <button type="submit" className="button">
                <Search size={15} aria-hidden="true" /> Search
              </button>
            </div>
            <div className="journal-search-options">
              <details>
                <summary>Filters</summary>
                <div className="journal-filter-fields">
                  {['category', 'tag', 'author', 'from', 'to'].map((key) => (
                    <label key={key}>
                      {key}
                      <input
                        type={key === 'from' || key === 'to' ? 'date' : 'text'}
                        name={key}
                        defaultValue={params.get(key) || ''}
                      />
                    </label>
                  ))}
                </div>
              </details>
              {hasFilters && (
                <button type="button" onClick={() => set({})}>
                  Clear filters
                </button>
              )}
            </div>
          </form>
          {featured && (
            <section aria-labelledby="featured-article" className="journal-featured">
              <h2 id="featured-article">Featured article</h2>
              <ArticleList entries={[featured]} />
            </section>
          )}
          <section className="journal-section journal-results" aria-labelledby="journal-results">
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
            {(page > 1 || q.data?.more) && (
              <nav className="journal-pagination" aria-label="Article pagination">
                <span aria-live="polite">Page {page}</span>
                <div className="actions">
                  <button type="button" disabled={page === 1} onClick={() => goToPage(page - 1)}>
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!q.data?.more || page >= 1000}
                    onClick={() => goToPage(page + 1)}
                  >
                    Next page
                  </button>
                </div>
              </nav>
            )}
          </section>
        </div>
        <aside className="journal-rail" aria-label="More from the journal">
          {Boolean(categories.data?.items.length) && (
            <nav
              className="journal-section journal-results journal-topics"
              aria-label="Journal topics"
            >
              <h2>Topics</h2>
              <Link to="/posts" aria-current={facet === 'posts' ? 'page' : undefined}>
                All articles
              </Link>
              {categories.data?.items.slice(0, 8).map((category) => (
                <Link
                  key={category._id}
                  to={'/category/' + encodeURIComponent(category.slug)}
                  aria-current={facet === 'category' && slug === category.slug ? 'page' : undefined}
                >
                  {category.title}
                </Link>
              ))}
            </nav>
          )}
          {home && popular.data?.items.some((e) => e.views > 0) && (
            <section className="journal-section journal-results">
              <h2>Most read</h2>
              <ArticleList entries={popular.data.items.filter((e) => e.views > 0).slice(0, 3)} />
            </section>
          )}
          {home && Boolean(series.data?.items.length) && (
            <section className="journal-section journal-results">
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
        </aside>
      </div>
    </div>
  )
}
