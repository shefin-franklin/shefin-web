import { StudioLoading } from '../../studio/StudioLoading'
import { api } from '@shefin/api-client'
import { useData, Form, Feedback, Empty } from '@shefin/ui'

/** Require a provider-log check before retrying jobs with uncertain delivery. */
export function Delivery() {
  const jobs =
    useData<{ _id: string; kind: string; status: string; tries: number; due: string }[]>(
      '/admin/jobs',
    )
  return (
    <section className="panel stack" aria-label="Delivery jobs">
      {jobs.isPending && <StudioLoading label="Loading delivery jobs…" />}
      {jobs.error && <Feedback error={jobs.error} retry={jobs.refetch} />}
      {jobs.data?.length === 0 && <Empty>No delivery jobs.</Empty>}
      {jobs.data?.map((j) => (
        <div className="listitem" key={j._id}>
          <span>
            {j.kind} · {j.status} · {j.tries} attempts
          </span>
          {['failed', 'review'].includes(j.status) && (
            <Form
              label="Retry delivery"
              after={jobs.refetch}
              submit={() =>
                confirm(
                  'Check the provider delivery log. Retry only if the message was not delivered. Continue?',
                )
                  ? api('/admin/jobs/' + j._id + '/retry', 'POST', { confirm: 'RETRY' })
                  : Promise.resolve('Cancelled.')
              }
            >
              {null}
            </Form>
          )}
        </div>
      ))}
    </section>
  )
}
