import { Empty, Feedback, useData } from '@shefin/ui'
import { Button } from '../../studio/ui/button'
import { StudioLoading } from '../../studio/StudioLoading'

interface UsageData {
  budgets: { _id: string; count: number; expires?: string }[]
  media: Record<string, number> | null
}

/** Show active counters and their reset times without per-recipient OTP data. */
export function Usage() {
  const usage = useData<UsageData>('/admin/usage')
  const budgets = usage.data?.budgets.filter((budget) => !budget._id.startsWith('otp:')) ?? []
  const media = Object.entries(usage.data?.media ?? {})
  return (
    <section className="stack" aria-label="Service quotas">
      <div className="studio-filters">
        <Button
          type="button"
          variant="outline"
          disabled={usage.isFetching}
          onClick={() => void usage.refetch()}
        >
          Refresh usage
        </Button>
      </div>
      {usage.isPending ? (
        <StudioLoading label="Loading service usage…" />
      ) : usage.error ? (
        <Feedback error={usage.error} retry={usage.refetch} />
      ) : !budgets.length && !media.length ? (
        <Empty>No service usage recorded.</Empty>
      ) : (
        <>
          {!!budgets.length && (
            <section className="panel stack" aria-label="Active quotas">
              <h2>Active quotas</h2>
              {budgets.map((budget) => (
                <div className="listitem studio-operation-row" key={budget._id}>
                  <div>
                    <strong className="capitalize">{budget._id.replaceAll(':', ' · ')}</strong>
                    {budget.expires && (
                      <small>
                        Resets{' '}
                        <time dateTime={budget.expires}>
                          {new Date(budget.expires).toLocaleString()}
                        </time>
                      </small>
                    )}
                  </div>
                  <strong>{budget.count.toLocaleString()}</strong>
                </div>
              ))}
            </section>
          )}
          {!!media.length && (
            <section className="panel stack" aria-label="Cloudinary usage">
              <h2>Cloudinary usage</h2>
              {media.map(([label, value]) => (
                <div className="listitem studio-operation-row" key={label}>
                  <span className="capitalize">{label}</span>
                  <strong>{Number.isFinite(value) ? value.toLocaleString() : 'Unavailable'}</strong>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </section>
  )
}
