import { useState } from 'react'
import { Link } from 'react-router-dom'
import { StudioLoading } from '../../studio/StudioLoading'
import { Button } from '../../studio/ui/button'
import { Badge } from '../../studio/ui/badge'
import { NativeSelect } from '../../studio/ui/native-select'
import { api } from '@shefin/api-client'
import { useData, Form, Feedback, Empty } from '@shefin/ui'

const needsReview = (status: string) => status === 'failed' || status === 'review'

/** Require a provider-log check before retrying jobs with uncertain delivery. */
export function Delivery() {
  const [filter, setFilter] = useState('all')
  const jobs =
    useData<{ _id: string; kind: string; status: string; tries: number; due: string }[]>(
      '/admin/jobs',
    )
  const visible = jobs.data?.filter(
    (job) =>
      filter === 'all' ||
      (filter === 'attention' ? needsReview(job.status) : job.status === filter),
  )
  return (
    <section className="stack" aria-label="Delivery jobs">
      <div className="studio-filters">
        <label>
          Job status
          <NativeSelect
            aria-label="Job status"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">Recent jobs</option>
            <option value="attention">Needs attention</option>
            <option value="pending">Pending</option>
            <option value="processing">Processing</option>
            <option value="done">Completed</option>
          </NativeSelect>
        </label>
        <Button
          type="button"
          variant="outline"
          disabled={jobs.isFetching}
          onClick={() => void jobs.refetch()}
        >
          Refresh queue
        </Button>
        <Button asChild variant="ghost">
          <Link to="/email-logs">View email logs</Link>
        </Button>
      </div>
      {jobs.isPending ? (
        <StudioLoading label="Loading delivery jobs…" />
      ) : jobs.error ? (
        <Feedback error={jobs.error} retry={jobs.refetch} />
      ) : visible?.length ? (
        <ul className="studio-operation-list">
          {visible.map((job) => (
            <li className="panel studio-operation-row" key={job._id}>
              <div>
                <strong className="capitalize">{job.kind.replaceAll('-', ' ')}</strong>
                <small>
                  {job.tries} {job.tries === 1 ? 'attempt' : 'attempts'} · Due{' '}
                  {new Date(job.due).toLocaleString()}
                </small>
              </div>
              <div className="studio-operation-meta">
                <Badge variant={needsReview(job.status) ? 'destructive' : 'secondary'}>
                  {job.status}
                </Badge>
                {needsReview(job.status) && (
                  <Form
                    label="Retry delivery"
                    after={jobs.refetch}
                    submit={() =>
                      confirm(
                        'Check the provider delivery log. Retry only if the message was not delivered. Continue?',
                      )
                        ? api('/admin/jobs/' + job._id + '/retry', 'POST', { confirm: 'RETRY' })
                        : Promise.resolve('Cancelled.')
                    }
                  >
                    {null}
                  </Form>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No recent jobs match this filter.</Empty>
      )}
    </section>
  )
}
