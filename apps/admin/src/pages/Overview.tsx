import { Card, CardHeader, CardDescription, CardTitle } from '../studio/ui/card'
import { Link } from 'react-router-dom'
import { BadgeCheck, BookOpen, Eye, FolderOpen, Mail, Users } from 'lucide-react'
import { Empty, Feedback, Loading } from '@shefin/ui'
import { useDashboard } from '../hooks/useDashboard'
import { ContentCharts } from '../components/ContentCharts'
import './overview.css'

const metrics = [
  { key: 'articles', label: 'Published articles', to: '/content/posts', Icon: BookOpen },
  { key: 'projects', label: 'Portfolio projects', to: '/content/projects', Icon: FolderOpen },
  { key: 'users', label: 'Accounts', to: '/users', Icon: Users },
  { key: 'verified', label: 'Verified accounts', to: '/users', Icon: BadgeCheck },
  { key: 'subscribers', label: 'Active subscribers', to: '/subscribers', Icon: Mail },
  { key: 'views', label: 'Article views', to: '/analytics', Icon: Eye },
]
const queues = [
  ['drafts', 'Article drafts', '/content/posts'],
  ['scheduled', 'Scheduled articles', '/content/posts'],
  ['comments', 'Pending comments', '/comments'],
  ['inquiries', 'Unread inquiries', '/inbox'],
]
const activity = [
  ['newUsers', 'Registrations'],
  ['posts', 'New articles'],
  ['comments', 'Comments'],
  ['subscribers', 'Subscriptions'],
  ['inquiries', 'Inquiries'],
] as const

export function Overview() {
  const { totals, week, posts, traffic, days, setDays } = useDashboard()
  const refreshing = totals.isFetching || week.isFetching || posts.isFetching || traffic.isFetching
  const weekly = week.data
  const peak = weekly ? Math.max(1, ...activity.map(([key]) => weekly[key])) : 1
  return (
    <div className="cms-overview">
      <header className="sectionHead">
        <h2>Overview</h2>
        <div className="actions">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => {
              void totals.refetch()
              void week.refetch()
              void posts.refetch()
              void traffic.refetch()
            }}
          >
            {refreshing ? 'Refreshing…' : 'Refresh overview'}
          </button>
          <Link className="button" to="/content/posts?create=1">
            New article
          </Link>
        </div>
      </header>
      {totals.error ? (
        <Feedback error={totals.error} />
      ) : !totals.data ? (
        <Loading label="Loading overview…" />
      ) : (
        <>
          <div className="cms-metrics">
            {metrics.map(({ key, label, to, Icon }) => (
              <Link className="studio-stat" key={key} to={to}>
                <Card>
                  <CardHeader>
                    <CardDescription>{label}</CardDescription>
                    <Icon size={20} aria-hidden="true" />
                    <CardTitle>{totals.data[key].toLocaleString()}</CardTitle>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </>
      )}
      {totals.data && (
        <section className="panel editorial-queue">
          <h3>Editorial queue</h3>
          <div className="queue-links">
            {queues.map(([key, label, to]) => (
              <Link className="listitem" to={to} key={key}>
                {label}
                <strong>{totals.data[key]}</strong>
              </Link>
            ))}
          </div>
        </section>
      )}
      <ContentCharts traffic={traffic} posts={posts} days={days} setDays={setDays} />
      {week.error ? (
        <Feedback error={week.error} />
      ) : !weekly ? (
        <Loading label="Loading activity…" />
      ) : (
        <div className="cms-columns">
          <section className="panel">
            <h3>Last seven days</h3>
            {activity.map(([key, label]) => (
              <div className="cms-bar" key={key}>
                <span>{label}</span>
                <strong>{weekly[key]}</strong>
                <meter aria-label={label} min={0} max={peak} value={weekly[key]} />
              </div>
            ))}
            <Link to="/jobs">Failed email deliveries · {weekly.emails}</Link>
          </section>
          <section className="panel">
            <h3>Recent activity</h3>
            {weekly.events.length ? (
              weekly.events.map((event) => (
                <div className="cms-event" key={event._id}>
                  <strong>{event.action}</strong>
                  <time dateTime={event.createdAt}>
                    {new Date(event.createdAt).toLocaleString()}
                  </time>
                </div>
              ))
            ) : (
              <Empty>No recent activity.</Empty>
            )}
            <Link to="/audit">View audit log</Link>
          </section>
        </div>
      )}
      <div>
        <section className="panel">
          <div className="cms-card-head">
            <h3>Recent posts</h3>
            <Link to="/content/posts">Manage articles</Link>
          </div>
          {posts.error ? (
            <Feedback error={posts.error} />
          ) : posts.isPending ? (
            <Loading />
          ) : !posts.data.length ? (
            <Empty>No posts yet.</Empty>
          ) : (
            posts.data.slice(0, 5).map((post) => (
              <div className="cms-post" key={post._id}>
                <div>
                  <strong>{post.title}</strong>
                  <small>{post.category || 'Uncategorized'}</small>
                </div>
                <span>{post.status}</span>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  )
}
