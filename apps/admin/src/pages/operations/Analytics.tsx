import { Button } from '../../studio/ui/button'
import { StudioLoading } from '../../studio/StudioLoading'
import { NativeSelect } from '../../studio/ui/native-select'
import { useState } from 'react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'
import { useData, Feedback, Empty } from '@shefin/ui'

/** Keep the reporting range and dimension in the analytics query key. */
export function Analytics() {
  const [days, set] = useState('30'),
    [dimension, setDimension] = useState('views'),
    q = useData<{ _id: string; views: number }[]>(
      '/admin/analytics?days=' + days + '&dimension=' + dimension,
    )
  return (
    <section className="panel stack" aria-label="Traffic">
      <div className="studio-filters">
        <label>
          Metric
          <NativeSelect
            aria-label="Metric"
            value={dimension}
            onChange={(e) => setDimension(e.target.value)}
          >
            {[
              ['views', 'Daily views'],
              ['source', 'Referring sources'],
              ['device', 'Device categories'],
              ['project', 'Project views'],
              ['article', 'Journal views'],
              ['resume', 'Résumé downloads'],
            ].map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label>
          Date range
          <NativeSelect aria-label="Date range" value={days} onChange={(e) => set(e.target.value)}>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </NativeSelect>
        </label>
        <Button
          type="button"
          variant="outline"
          disabled={q.isFetching}
          onClick={() => void q.refetch()}
        >
          Refresh analytics
        </Button>
      </div>
      {q.isPending ? (
        <StudioLoading label="Loading traffic…" />
      ) : q.error ? (
        <Feedback error={q.error} retry={q.refetch} />
      ) : q.data?.length ? (
        <>
          <p>
            <strong>
              {q.data.reduce((total, point) => total + point.views, 0).toLocaleString()}
            </strong>{' '}
            events in the selected range
          </p>
          {dimension === 'views' ? (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={q.data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="_id" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line dataKey="views" stroke="var(--chart-2)" />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={[...q.data].sort((a, b) => b.views - a.views).slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="_id" tick={false} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="views" fill="var(--chart-2)" />
              </BarChart>
            </ResponsiveContainer>
          )}
          <details>
            <summary>View totals</summary>
            {q.data.map((d) => (
              <p key={d._id}>
                {d._id} · {d.views} views
              </p>
            ))}
          </details>
        </>
      ) : (
        <Empty>No recorded views in this range.</Empty>
      )}
    </section>
  )
}
