import { StudioLoading } from '../studio/StudioLoading'
import { NativeSelect } from '../studio/ui/native-select'
import { Card, CardContent } from '../studio/ui/card'
import {
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'
import { Empty, Feedback } from '@shefin/ui'
import type { Entry } from '@shefin/types'
import type { UseQueryResult } from '@tanstack/react-query'

const colors = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--primary)',
]
type Traffic = { _id: string; views: number }

/** Use the overview query state so charts share the selected reporting range. */
export function ContentCharts({
  traffic,
  posts,
  days,
  setDays,
}: {
  traffic: UseQueryResult<Traffic[]>
  posts: UseQueryResult<Entry[]>
  days: number
  setDays: (days: number) => void
}) {
  const counts = new Map<string, number>()
  for (const post of posts.data ?? []) {
    const label = post.category || 'Uncategorized'
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  const categories = Array.from(counts, ([category, articles]) => ({ category, articles })).sort(
    (a, b) => b.articles - a.articles,
  )
  const daily = new Map(traffic.data?.map((row) => [row._id, row.views]))
  const views = Array.from({ length: days }, (_, i) => {
    const date = new Date(Date.now() - (days - i - 1) * 86400000).toISOString().slice(0, 10)
    return { date: date.slice(5), views: daily.get(date) ?? 0 }
  })
  return (
    <div className="cms-chart-grid">
      <Card className="overview-panel">
        <CardContent>
          <section>
            <div className="cms-card-head overview-panel-heading overview-panel-heading-split">
              <h2>Content performance</h2>
              <NativeSelect
                aria-label="Traffic date range"
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              >
                {[7, 30, 90].map((n) => (
                  <option key={n} value={n}>
                    Last {n} days
                  </option>
                ))}
              </NativeSelect>
            </div>
            {traffic.error ? (
              <Feedback error={traffic.error} />
            ) : traffic.isPending ? (
              <StudioLoading />
            ) : !traffic.data?.length ? (
              <Empty>No page views in this period.</Empty>
            ) : (
              <>
                <p className="cms-chart-key">
                  Page views · {views.reduce((sum, row) => sum + row.views, 0).toLocaleString()}
                </p>
                <ResponsiveContainer width="100%" height={210}>
                  <LineChart data={views}>
                    <CartesianGrid stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="date" minTickGap={24} />
                    <YAxis allowDecimals={false} width={36} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--card)',
                        borderColor: 'var(--line)',
                        color: 'var(--ink)',
                      }}
                      itemStyle={{ color: 'var(--ink)' }}
                    />
                    <Line
                      name="Page views"
                      type="monotone"
                      dataKey="views"
                      stroke="var(--overview-accent)"
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </>
            )}
          </section>
        </CardContent>
      </Card>
      <Card className="overview-panel">
        <CardContent>
          <section>
            <div className="overview-panel-heading">
              <h2>Content by category</h2>
            </div>
            {posts.error ? (
              <Feedback error={posts.error} />
            ) : posts.isPending ? (
              <StudioLoading />
            ) : !categories.length ? (
              <Empty>No articles to categorize.</Empty>
            ) : (
              <>
                <p className="cms-chart-key">
                  Across the {posts.data.length} most recently updated articles
                </p>
                <ResponsiveContainer width="100%" height={210}>
                  <BarChart data={categories.slice(0, 6)}>
                    <CartesianGrid stroke="var(--line)" vertical={false} />
                    <XAxis
                      dataKey="category"
                      tickFormatter={(value) => String(value).slice(0, 12)}
                    />
                    <YAxis allowDecimals={false} width={32} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--card)',
                        borderColor: 'var(--line)',
                        color: 'var(--ink)',
                      }}
                      itemStyle={{ color: 'var(--ink)' }}
                    />
                    <Bar name="Articles" dataKey="articles" radius={[5, 5, 0, 0]}>
                      {categories.slice(0, 6).map((row, i) => (
                        <Cell key={row.category} fill={colors[i]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </>
            )}
          </section>
        </CardContent>
      </Card>
    </div>
  )
}
