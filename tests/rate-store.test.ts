import { expect, it } from 'vitest'
import { randomUUID } from 'node:crypto'
import { rateStore } from '../apps/api/src/services/rate-store'
it.skipIf(!process.env.REDIS_URL)(
  'shares Redis counts by limiter scope and expires each window',
  async () => {
    const name = randomUUID(),
      a = rateStore(name)!,
      b = rateStore(name)!,
      other = rateStore(name + 'other')!
    for (const store of [a, b, other]) store.windowMs = 1000
    const results = await Promise.all([a.increment('client'), b.increment('client')])
    expect(results.map((r) => r.totalHits).sort()).toEqual([1, 2])
    expect((await other.increment('client')).totalHits).toBe(1)
    await new Promise((resolve) => setTimeout(resolve, 1100))
    expect((await b.increment('client')).totalHits).toBe(1)
  },
)
