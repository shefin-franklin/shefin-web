import { ArticleList } from '../components/ArticleList'
import { Neighbors } from '../components/ReaderTools'
import { enrichIllustrations } from '../utils/illustrations'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { marked } from 'marked'
import { Loading, Title, Form, Field, Feedback, useEntries, useData, NotFound } from '@shefin/ui'
import { api } from '@shefin/api-client'
import { loginLink } from '@shefin/auth-client'
import type { Entry, Identity } from '@shefin/types'
import DOMPurify from 'dompurify'
import Prism from 'prismjs'
import 'prismjs/components/prism-typescript'
import 'prismjs/themes/prism-tomorrow.css'
import renderMath from 'katex/contrib/auto-render'
import 'katex/dist/katex.min.css'

function Article({ entry: e }: { entry: Entry }) {
  const zoom = useRef<HTMLDialogElement>(null),
    [image, setImage] = useState({ src: '', alt: '' }),
    ref = useRef<HTMLDivElement>(null),
    [progress, setProgress] = useState(0),
    [size, setSize] = useState(16),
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
  const navigate = useNavigate()
  const { pathname, search, hash } = useLocation()
  const canonical = '/posts/' + encodeURIComponent(e.slug)
  useEffect(() => {
    if (pathname.startsWith('/posts/') && pathname !== canonical)
      void navigate(canonical + search + hash, { replace: true })
  }, [pathname, canonical, search, hash, navigate])
  const { html, toc } = useMemo(() => {
    const dom = document.createElement('div')
    dom.innerHTML = DOMPurify.sanitize(
      e.bodyFormat === 'html' ? e.body : marked.parse(e.body, { async: false }),
      {
        FORBID_TAGS: ['form', 'input', 'style', 'iframe'],
        FORBID_ATTR: ['style'],
      },
    )
    const toc = [...dom.querySelectorAll('h2,h3')].map((h, i) => {
      h.id = 'section-' + (i + 1)
      return { id: h.id, text: h.textContent }
    })
    return { html: dom.innerHTML, toc }
  }, [e.body, e.bodyFormat])
  useEffect(() => {
    document.title = (e.fields?.seoTitle || e.title) + ' · Shefin.dev'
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
  const authors = [e.author, e.fields?.coauthors].filter(Boolean).join(', ')
  const published = new Date(e.publishAt)
  const relatedArticles = related.data?.items.filter((item) => item._id !== e._id).slice(0, 3)
  return (
    <article className="reading journal-article" style={{ fontSize: size }}>
      <dialog ref={zoom} aria-label="Enlarged image">
        <button onClick={() => zoom.current?.close()}>Close image</button>
        {image.src && <img alt={image.alt} src={image.src} />}
      </dialog>
      <div className="progress" style={{ width: progress + '%' }} />
      <Link className="journal-back" to="/posts">
        ← All articles
      </Link>
      <Title kicker={e.category || 'Journal'} title={e.title}>
        {e.fields?.subtitle || e.summary}
      </Title>
      <div className="journal-article-meta">
        {authors && <span>{authors}</span>}
        {Number.isFinite(published.valueOf()) && (
          <time dateTime={e.publishAt}>
            {published.toLocaleDateString(undefined, { dateStyle: 'long' })}
          </time>
        )}
        <span>{Math.max(1, Math.ceil(e.body.trim().split(/\s+/).length / 220))} min read</span>
        {e.category && (
          <Link to={'/category/' + encodeURIComponent(e.category)}>Browse {e.category}</Link>
        )}
      </div>
      {e.cover && (
        <figure>
          <img src={e.cover} alt={e.alt} />
          <figcaption>{e.alt}</figcaption>
        </figure>
      )}
      <div className="actions journal-reader-tools" role="group" aria-label="Reading controls">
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
        <details className="journal-toc">
          <summary>On this page</summary>
          <ol>
            {toc.map((h) => (
              <li key={h.id}>
                <a href={'#' + h.id}>{h.text}</a>
              </li>
            ))}
          </ol>
        </details>
      )}
      <div className="journal-prose" ref={ref} dangerouslySetInnerHTML={{ __html: html }} />
      {e.tags.length > 0 && (
        <nav className="journal-article-tags" aria-label="Article tags">
          {e.tags.map((tag) => (
            <Link key={tag} to={'/tag/' + encodeURIComponent(tag)}>
              #{tag}
            </Link>
          ))}
        </nav>
      )}
      <div className="actions journal-engagement">
        {me.data ? (
          <>
            {[
              ['like', likes],
              ['bookmark', book],
            ].map(([k, list]) => {
              const active = (list as typeof book).data?.some((x) => x._id === e._id) || false
              return (
                <button
                  key={k === 'like' ? 'Like' : 'Bookmark'}
                  aria-pressed={active}
                  onClick={() => toggle(String(k), !active)}
                >
                  {active ? 'Remove ' : ''}
                  {k === 'like' ? 'Like' : 'Bookmark'}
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
      {!!relatedArticles?.length && (
        <section className="journal-section journal-results" aria-labelledby="related-articles">
          <h2 id="related-articles">Related articles</h2>
          <ArticleList entries={relatedArticles} />
        </section>
      )}
    </article>
  )
}

/** Preview tokens and public slugs use separate API paths and cache keys. */
export function Post() {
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
