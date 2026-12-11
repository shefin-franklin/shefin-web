import { origins } from '@shefin/api-client'
import type { Entry } from '@shefin/types'
import { EntryBody } from './EntryBody'
import { Empty, Feedback, Loading, Title, useData } from './index'

/** Read the same published policy on each app, with links to the canonical account controls. */
export function PolicyPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const policy = useData<Entry>('/content/pages/' + kind)
  const privacy = kind === 'privacy'
  const missing = (policy.error as { status?: number } | null)?.status === 404
  return (
    <div className="policy-page">
      <Title title={policy.data?.title || (privacy ? 'Privacy policy' : 'Terms of use')}>
        {policy.data?.summary}
      </Title>
      {policy.isPending ? (
        <Loading label="Loading policy…" />
      ) : missing ? (
        <Empty>This policy is currently unavailable.</Empty>
      ) : policy.error ? (
        <Feedback error={policy.error} retry={policy.refetch} />
      ) : (
        <article className="panel policy-body">
          {policy.data.bodyFormat === 'html' ? (
            <EntryBody entry={policy.data} />
          ) : (
            policy.data.body
              .trim()
              .split(/\n\s*\n/)
              .filter(Boolean)
              .map((paragraph, index) => <p key={index}>{paragraph}</p>)
          )}
        </article>
      )}
      <nav className="policy-links" aria-label="Policy links">
        {privacy && (
          <a className="button" href={origins.auth + '/account/privacy'}>
            Manage account data
          </a>
        )}
        <a href={origins.portfolio + '/contact'}>Contact</a>
        <a href={origins.portfolio + (privacy ? '/terms' : '/privacy')}>
          {privacy ? 'Terms of use' : 'Privacy policy'}
        </a>
      </nav>
    </div>
  )
}
