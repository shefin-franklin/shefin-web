import { SearchBox, Neighbors } from './ReaderTools'
import { enrichIllustrations } from './illustrations'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Routes, Route, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import Prism from 'prismjs'
import 'prismjs/components/prism-typescript'
import 'prismjs/themes/prism-tomorrow.css'
import renderMath from 'katex/contrib/auto-render'
import 'katex/dist/katex.min.css'
import {
  Loading,
  Title,
  Cards,
  Form,
  Field,
  Subscribe,
  Empty,
  Feedback,
  useEntries,
  useData,
  NotFound,
} from '@shefin/ui'
import { api } from '@shefin/api-client'
import { loginLink } from '@shefin/auth-client'
import type { Entry, Identity } from '@shefin/types'
function Newsletter() {
  return (
    <section className="section">
      <div className="panel">
        <small>Newsletter</small>
        <h2>New articles by email</h2>
        <Subscribe />
      </div>
    </section>
  )
}
function CategoryFollow({ category }: { category?: string }) {
  const me = useData<Identity>('/auth/me')
  const follows = useData<string[]>('/following/categories', !!me.data)
  if (!me.data) return category ? <a href={loginLink()}>Sign in to follow this category</a> : null
  if (follows.error) return <Feedback error={follows.error} retry={follows.refetch} />
  if (!follows.data) return null
  if (!category)
    return (
      <section>
        <h2>Followed categories</h2>
        {!!follows.data.length && (
          <Link to="/following">Read articles from followed categories</Link>
        )}
        {follows.data.length ? (
          <ul>
            {follows.data.map((name) => (
              <li key={name}>
                <Link to={'/category/' + encodeURIComponent(name)}>{name}</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p>You haven’t followed any categories yet.</p>
        )}
      </section>
    )
  const enabled = !follows.data.includes(category)
  return (
    <Form
      label={enabled ? 'Follow category' : 'Unfollow category'}
      after={follows.refetch}
      submit={() => api('/following/categories', 'PUT', { category, enabled })}
    >
      {null}
    </Form>
  )
}
function FollowingFeed() {
  const [page, setPage] = useState(1)
  const q = useData<{ items: Entry[]; more: boolean }>('/following/posts?page=' + page)
  return (
    <>
      <Title title="Articles from followed categories" />
      {q.error ? (
        <Feedback error={q.error} retry={q.refetch} />
      ) : q.data ? (
        <>
          {q.data.items.length ? (
            <Cards items={q.data.items} prefix="/posts" />
          ) : (
            <Empty>No articles on this page.</Empty>
          )}
          {page > 1 && <button onClick={() => setPage(page - 1)}>Previous page</button>}
          {q.data.more && <button onClick={() => setPage(page + 1)}>Next page</button>}
        </>
      ) : (
        <Loading label="Loading articles…" />
      )}
    </>
  )
}
function Browse() {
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
function Article({ entry: e }: { entry: Entry }) {
  const zoom = useRef<HTMLDialogElement>(null),
    [image, setImage] = useState({ src: '', alt: '' }),
    ref = useRef<HTMLDivElement>(null),
    [progress, setProgress] = useState(0),
    [size, setSize] = useState(18),
    [notice, msg] = useState(''),
    [reply, setReply] = useState(''),
    me = useData<Identity>('/auth/me'),
    client = useQueryClient(),
    comments = useData<{ _id: string; name: string; body: string; depth: number; user: string }[]>(
      '/posts/' + e._id + '/comments',
    ),
    book = useData<Entry[]>('/library/bookmark', !!me.data),
    likes = useData<Entry[]>('/library/like', !!me.data),
    related = useEntries('posts', '?category=' + encodeURIComponent(e.category || ''))
  const { html, toc } = useMemo(() => {
    const dom = document.createElement('div')
    dom.innerHTML = DOMPurify.sanitize(marked.parse(e.body, { async: false }), {
      FORBID_TAGS: ['form', 'input', 'style', 'iframe'],
      FORBID_ATTR: ['style'],
    })
    const toc = [...dom.querySelectorAll('h2,h3')].map((h, i) => {
      h.id = 'section-' + (i + 1)
      return { id: h.id, text: h.textContent }
    })
    return { html: dom.innerHTML, toc }
  }, [e.body])
  useEffect(() => {
    document.title = (e.fields?.seoTitle || e.title) + ' · Shefin.dev'
    if (location.pathname !== '/posts/' + e.slug && !location.pathname.startsWith('/preview/'))
      history.replaceState(null, '', '/posts/' + e.slug)
    const update = () =>
      setProgress(
        Math.min(
          100,
          (100 * scrollY) / Math.max(1, document.documentElement.scrollHeight - innerHeight),
        ),
      )
    update()
    addEventListener('scroll', update, { passive: true })
    if (!location.pathname.startsWith('/preview/'))
      void api('/posts/' + e._id + '/view', 'POST').catch(() => {})
    return () => removeEventListener('scroll', update)
  }, [e])
  useEffect(() => {
    if (ref.current) {
      Prism.highlightAllUnder(ref.current)
      renderMath(ref.current, { throwOnError: false })
      const cleanup = enrichIllustrations(ref.current, (img) => {
        setImage({ src: img.src, alt: img.alt })
        zoom.current?.showModal()
      })
      const buttons = [...ref.current.querySelectorAll('pre')].map((pre) => {
        const b = document.createElement('button')
        b.textContent = 'Copy code'
        b.onclick = () =>
          navigator.clipboard
            .writeText(pre.textContent || '')
            .then(() => msg('Code copied.'))
            .catch(() => msg('Clipboard unavailable.'))
        pre.after(b)
        return b
      })
      return () => {
        cleanup()
        buttons.forEach((b) => b.remove())
      }
    }
  }, [html])
  useEffect(() => {
    if (me.data) void api('/posts/' + e._id + '/history', 'PUT', { enabled: true }).catch(() => {})
  }, [me.data, e._id])
  async function toggle(kind: string, enabled: boolean) {
    try {
      await api('/posts/' + e._id + '/' + kind, 'PUT', { enabled })
      await client.invalidateQueries({ queryKey: ['/library/' + kind] })
    } catch (err) {
      msg((err as Error).message)
    }
  }
  return (
    <article className="reading" style={{ fontSize: size }}>
      <dialog ref={zoom} aria-label="Enlarged image">
        <button onClick={() => zoom.current?.close()}>Close image</button>
        {image.src && <img alt={image.alt} src={image.src} />}
      </dialog>
      <div className="progress" style={{ width: progress + '%' }} />
      <Title kicker={e.category || 'Journal'} title={e.title}>
        {e.fields?.subtitle || e.summary}
      </Title>
      {e.category && (
        <Link to={'/category/' + encodeURIComponent(e.category)}>Browse {e.category}</Link>
      )}
      <p>
        {[e.author, e.fields?.coauthors].filter(Boolean).join(', ')} ·{' '}
        {new Date(e.publishAt).toLocaleDateString()} ·{' '}
        {Math.max(1, Math.ceil(e.body.split(/\s+/).length / 220))} min read
      </p>
      {e.cover && (
        <figure>
          <img src={e.cover} alt={e.alt} />
          <figcaption>{e.alt}</figcaption>
        </figure>
      )}
      <div className="actions">
        <button onClick={() => setSize(size === 22 ? 16 : size + 2)}>Text size</button>
        <button
          onClick={() =>
            navigator.clipboard
              .writeText(location.href)
              .then(() => msg('Article link copied.'))
              .catch(() => msg('Clipboard unavailable.'))
          }
        >
          Copy link
        </button>
        <button onClick={() => window.print()}>Print</button>
      </div>
      {toc.length > 0 && (
        <details>
          <summary>On this page</summary>
          {toc.map((h) => (
            <p key={h.id}>
              <a href={'#' + h.id}>{h.text}</a>
            </p>
          ))}
        </details>
      )}
      <div ref={ref} dangerouslySetInnerHTML={{ __html: html }} />
      {e.tags.map((t) => (
        <Link key={t} to={'/tag/' + encodeURIComponent(t)}>
          #{t}{' '}
        </Link>
      ))}
      <div className="actions">
        {me.data ? (
          <>
            {[
              ['like', likes],
              ['bookmark', book],
            ].map(([k, list]) => {
              const active = (list as typeof book).data?.some((x) => x._id === e._id) || false
              return (
                <button
                  key={String(k)}
                  aria-pressed={active}
                  onClick={() => toggle(String(k), !active)}
                >
                  {active ? 'Remove ' : ''}
                  {String(k)}
                </button>
              )
            })}
          </>
        ) : (
          <a href={loginLink()}>Sign in to bookmark or react</a>
        )}
      </div>
      <p role="status">{notice}</p>
      <Neighbors id={e._id} />
      <h2>Comments</h2>
      {comments.data?.map((c) => (
        <div className="panel" style={{ marginLeft: c.depth * 12 }} key={c._id}>
          <b>{c.name}</b>
          <p>{c.body}</p>
          {me.data && (
            <div className="row">
              <Form
                label="Report"
                submit={() => {
                  const reason = prompt('Reason for reporting this comment')
                  return reason
                    ? api('/comments/' + c._id + '/report', 'POST', { reason })
                    : Promise.resolve('Cancelled.')
                }}
              >
                {null}
              </Form>
              {me.data.id === c.user && (
                <>
                  <Form
                    label="Edit comment"
                    submit={async () => {
                      const body = prompt('Edit your comment', c.body)
                      if (!body) return 'Cancelled.'
                      await api('/comments/' + c._id, 'PATCH', { body })
                      await comments.refetch()
                      return 'Changes submitted for moderation.'
                    }}
                  >
                    {null}
                  </Form>
                  <Form
                    label="Remove"
                    submit={async () => {
                      if (!confirm('Remove your comment?')) return 'Cancelled.'
                      await api('/comments/' + c._id, 'DELETE')
                      await comments.refetch()
                    }}
                  >
                    {null}
                  </Form>
                </>
              )}
            </div>
          )}
          {me.data && c.depth < 3 && <button onClick={() => setReply(c._id)}>Reply</button>}
        </div>
      ))}
      {e.commentsEnabled && me.data && (
        <Form
          label={reply ? 'Submit reply' : 'Submit comment'}
          submit={(d) =>
            api('/posts/' + e._id + '/comments', 'POST', {
              body: d.get('body'),
              ...(reply ? { parent: reply } : {}),
            })
          }
        >
          <Field name="body" label="Comment" type="textarea" />
          {reply && (
            <button type="button" onClick={() => setReply('')}>
              Cancel reply
            </button>
          )}
        </Form>
      )}
      {related.data?.items
        .filter((x) => x._id !== e._id)
        .slice(0, 3)
        .map((x) => (
          <Link className="listitem" to={'/posts/' + x.slug} key={x._id}>
            {x.title} ↗
          </Link>
        ))}
    </article>
  )
}
function Post() {
  const { slug, token } = useParams(),
    q = useData<Entry>(
      token ? '/preview/' + token : '/content/posts/' + encodeURIComponent(slug || ''),
    )
  return q.isPending ? (
    <Loading label="Loading article…" />
  ) : q.error ? (
    (q.error as { status?: number }).status === 404 ? (
      <NotFound />
    ) : (
      <Feedback error={q.error} retry={q.refetch} />
    )
  ) : (
    <Article entry={q.data} />
  )
}
function Library() {
  const q = useData<Entry[]>('/library/bookmark')
  return (
    <>
      <Title title="Bookmarks" />
      <CategoryFollow />
      {q.error ? (
        <>
          <Feedback error={q.error} />
          <a className="button" href={loginLink()}>
            Sign in
          </a>
        </>
      ) : q.data?.length ? (
        <Cards items={q.data} prefix="/posts" />
      ) : (
        <Empty>{q.isPending ? 'Loading…' : 'No bookmarks yet.'}</Empty>
      )}
    </>
  )
}
function Subscription() {
  const { action } = useParams(),
    [p] = useSearchParams()
  return (
    <>
      <Title title={action === 'verify' ? 'Confirm subscription' : 'Unsubscribe'} />
      <Form
        label="Confirm"
        submit={() => api('/newsletter/' + action, 'POST', { token: p.get('token') })}
      >
        {null}
      </Form>
    </>
  )
}
export default function App() {
  return (
    <Routes>
      {[
        '/',
        '/posts',
        '/archive',
        '/search',
        '/tag/:slug',
        '/series/:slug',
        '/author/:slug',
        '/category/:slug',
      ].map((p) => (
        <Route key={p} path={p} element={<Browse />} />
      ))}
      <Route path="/posts/:slug" element={<Post />} />
      <Route path="/preview/:token" element={<Post />} />
      <Route path="/following" element={<FollowingFeed />} />
      <Route path="/bookmarks" element={<Library />} />
      <Route path="/newsletter/:action" element={<Subscription />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
