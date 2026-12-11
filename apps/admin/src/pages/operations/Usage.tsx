import { StudioLoading } from '../../studio/StudioLoading'
import { useData, Feedback, Empty } from '@shefin/ui'

/** Show aggregate service budgets while omitting per-recipient OTP counters. */
export function Usage() {
  const q = useData<{
    budgets: { _id: string; count: number }[]
    media: Record<string, number> | null
  }>('/admin/usage')
  return (
    <section className="panel stack" aria-label="Service quotas">
      {q.isPending ? (
        <StudioLoading label="Loading service usage…" />
      ) : q.error ? (
        <Feedback error={q.error} retry={q.refetch} />
      ) : !q.data?.budgets.some((budget) => !budget._id.startsWith('otp:')) &&
        !Object.keys(q.data?.media ?? {}).length ? (
        <Empty>No service usage recorded.</Empty>
      ) : (
        <>
          {q.data?.media &&
            Object.entries(q.data.media).map(([k, v]) => (
              <p key={k}>
                Cloudinary {k} · {v}
              </p>
            ))}
          {q.data?.budgets
            .filter((b) => !b._id.startsWith('otp:'))
            .map((b) => (
              <div className="listitem" key={b._id}>
                {b._id}
                <b>{b.count}</b>
              </div>
            ))}
        </>
      )}
    </section>
  )
}
