import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Loading, Title, Form, Empty, Feedback, useData } from '@shefin/ui'
import { api } from '@shefin/api-client'
import { loginLink } from '@shefin/auth-client'
import type { Entry, Identity } from '@shefin/types'
import { ArticleList } from '../components/ArticleList'

/** Category follows are tied to the signed-in account. */
export function CategoryFollow({ category }: { category?: string }) {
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

export function FollowingFeed() {
  const [page, setPage] = useState(1)
  const q = useData<{ items: Entry[]; more: boolean }>('/following/posts?page=' + page)
  return (
    <div className="journal-browse">
      <Title title="Articles from followed categories" />
      {q.error ? (
        <Feedback error={q.error} retry={q.refetch} />
      ) : q.data ? (
        <>
          {q.data.items.length ? (
            <ArticleList entries={q.data.items} />
          ) : (
            <Empty>No articles on this page.</Empty>
          )}
          {page > 1 && <button onClick={() => setPage(page - 1)}>Previous page</button>}
          {q.data.more && <button onClick={() => setPage(page + 1)}>Next page</button>}
        </>
      ) : (
        <Loading label="Loading articles…" />
      )}
    </div>
  )
}

export function Library() {
  const q = useData<Entry[]>('/library/bookmark')
  return (
    <div className="journal-browse">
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
        <ArticleList entries={q.data} />
      ) : (
        <Empty>{q.isPending ? 'Loading…' : 'No bookmarks yet.'}</Empty>
      )}
    </div>
  )
}
