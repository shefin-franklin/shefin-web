import { StudioLoading } from '../studio/StudioLoading'
import { Badge } from '../studio/ui/badge'
import { Button } from '../studio/ui/button'
import { Card, CardContent } from '../studio/ui/card'
import { Link } from 'react-router-dom'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  CalendarClock,
  Eye,
  FilePenLine,
  FolderOpen,
  Inbox,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react'
import { Empty, Feedback } from '@shefin/ui'
import { useDashboard } from '../hooks/useDashboard'
import { ContentCharts } from '../components/ContentCharts'
import './overview.css'

const metrics = [
  { key: 'articles', label: 'Published articles', to: '/content/posts', Icon: BookOpen },
  { key: 'projects', label: 'Portfolio projects', to: '/content/projects', Icon: FolderOpen },
  { key: 'views', label: 'Article views', to: '/analytics', Icon: Eye },
  { key: 'subscribers', label: 'Active subscribers', to: '/subscribers', Icon: Mail },
  { key: 'users', label: 'Accounts', to: '/users', Icon: Users },
  { key: 'verified', label: 'Verified accounts', to: '/users', Icon: BadgeCheck },
]
const queues = [
  { key: 'drafts', label: 'Article drafts', to: '/content/posts?status=draft', Icon: FilePenLine },
  {
    key: 'scheduled',
    label: 'Scheduled articles',
    to: '/content/posts?status=upcoming',
    Icon: CalendarClock,
  },
  {
    key: 'comments',
    label: 'Pending comments',
    to: '/comments?status=pending',
    Icon: MessageSquare,
  },
  { key: 'inquiries', label: 'Unread inquiries', to: '/inbox?status=unread', Icon: Inbox },
]
const activity = [
  ['newUsers', 'Registrations'],
  ['posts', 'New articles'],
  ['comments', 'Comments'],
  ['subscribers', 'Subscriptions'],
  ['inquiries', 'Inquiries'],
] as const

/** Surface publishing, moderation and audience data from independent queries. */
export function Overview() {
  const { totals, week, posts, traffic, days, setDays } = useDashboard()
  const refreshing = totals.isFetching || week.isFetching || posts.isFetching || traffic.isFetching
  const weekly = week.data
  const peak = weekly ? Math.max(1, ...activity.map(([key]) => weekly[key])) : 1

  return (
    <div className="cms-overview">
      <header className="overview-header">
        <div>
          <h1>Overview</h1>
          <p>Manage publishing, review your inbox, and track your audience.</p>
        </div>
        <div className="overview-actions">
          <Button
            variant="outline"
            type="button"
            disabled={refreshing}
            onClick={() => {
              void totals.refetch()
              void week.refetch()
              void posts.refetch()
              void traffic.refetch()
            }}
          >
            <RefreshCw aria-hidden="true" />
            {refreshing ? 'Refreshing…' : 'Refresh overview'}
          </Button>
          <Button asChild>
            <Link to="/content/posts?create=1">
              <Plus aria-hidden="true" /> New article
            </Link>
          </Button>
        </div>
      </header>

      {totals.error ? (
        <Feedback error={totals.error} retry={() => void totals.refetch()} />
      ) : !totals.data ? (
        <StudioLoading label="Loading overview…" />
      ) : (
        <div className="overview-metrics" role="group" aria-label="Workspace totals">
          {metrics.map(({ key, label, to, Icon }) => (
            <Link className="overview-metric" key={key} to={to}>
              <div className="overview-metric-top">
                <span className="overview-tile-icon">
                  <Icon size={17} aria-hidden="true" />
                </span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </div>
              <strong>{totals.data[key].toLocaleString()}</strong>
              <span>{label}</span>
            </Link>
          ))}
        </div>
      )}

      <div className="overview-work">
        <Card className="overview-panel">
          <CardContent>
            <section aria-labelledby="editorial-queue">
              <div className="overview-panel-heading">
                <h2 id="editorial-queue">Editorial queue</h2>
                <p>Items to review or prepare for publication.</p>
              </div>
              {totals.error ? (
                <Feedback error={totals.error} />
              ) : !totals.data ? (
                <StudioLoading label="Loading editorial queue…" />
              ) : (
                <ul className="overview-rows">
                  {queues.map(({ key, label, to, Icon }) => (
                    <li key={key}>
                      <Link className="overview-queue-row" to={to}>
                        <span className="overview-row-icon">
                          <Icon size={15} aria-hidden="true" />
                        </span>
                        <span>{label}</span>
                        <strong>{totals.data[key].toLocaleString()}</strong>
                        <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </CardContent>
        </Card>

        <Card className="overview-panel">
          <CardContent>
            <section aria-labelledby="recent-posts">
              <div className="overview-panel-heading overview-panel-heading-split">
                <h2 id="recent-posts">Recent posts</h2>
                <Link className="overview-text-link" to="/content/posts">
                  Manage articles <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </div>
              {posts.error ? (
                <Feedback error={posts.error} />
              ) : posts.isPending ? (
                <StudioLoading label="Loading recent posts…" />
              ) : !posts.data.length ? (
                <Empty>No posts yet.</Empty>
              ) : (
                <ul className="overview-rows">
                  {posts.data.slice(0, 5).map((post) => (
                    <li className="overview-post-row" key={post._id}>
                      <div>
                        <strong>{post.title}</strong>
                        <small>{post.category || 'Uncategorized'}</small>
                      </div>
                      <Badge
                        variant="secondary"
                        className="overview-post-status"
                        data-status={post.status}
                      >
                        {post.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </CardContent>
        </Card>
      </div>

      <ContentCharts traffic={traffic} posts={posts} days={days} setDays={setDays} />

      {week.error ? (
        <Feedback error={week.error} retry={() => void week.refetch()} />
      ) : !weekly ? (
        <StudioLoading label="Loading activity…" />
      ) : (
        <div className="overview-activity">
          <Card className="overview-panel">
            <CardContent>
              <section aria-labelledby="weekly-activity">
                <div className="overview-panel-heading">
                  <h2 id="weekly-activity">Last seven days</h2>
                </div>
                <ul className="overview-bars">
                  {activity.map(([key, label]) => (
                    <li key={key}>
                      <span>{label}</span>
                      <strong>{weekly[key].toLocaleString()}</strong>
                      <meter aria-label={label} min={0} max={peak} value={weekly[key]} />
                    </li>
                  ))}
                </ul>
                <Link className="overview-text-link" to="/jobs">
                  Failed email deliveries · {weekly.emails.toLocaleString()}
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </section>
            </CardContent>
          </Card>
          <Card className="overview-panel">
            <CardContent>
              <section aria-labelledby="recent-activity">
                <div className="overview-panel-heading overview-panel-heading-split">
                  <h2 id="recent-activity">Recent activity</h2>
                  <Link className="overview-text-link" to="/audit">
                    View audit log <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                </div>
                {weekly.events.length ? (
                  <ul className="overview-rows">
                    {weekly.events.map((event) => (
                      <li className="overview-event" key={event._id}>
                        <span className="overview-row-icon">
                          <ArrowDownRight size={15} aria-hidden="true" />
                        </span>
                        <div>
                          <strong>{event.action}</strong>
                          <time dateTime={event.createdAt}>
                            {new Date(event.createdAt).toLocaleString()}
                          </time>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>No recent activity.</Empty>
                )}
              </section>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
