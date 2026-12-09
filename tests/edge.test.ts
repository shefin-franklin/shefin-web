import { afterEach, it, expect, vi } from 'vitest'
import { renderSite } from '../packages/seo/src'
const assets = {
  fetch: async () =>
    new Response('<html><head><title>App</title></head><body><div id="root"></div></body></html>'),
}
const page = (p: string) =>
  renderSite('blog')({
    request: new Request('https://blog.shefin.dev' + p),
    env: { ASSETS: assets },
    next: async () => new Response('static'),
  })
afterEach(() => vi.unstubAllGlobals())
it('renders public metadata and safe article text before JavaScript', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({
      data: {
        title: 'Compiler notes',
        summary: 'On syntax',
        body: '<sample>',
        fields: {},
        slug: 'compiler-notes',
        status: 'published',
      },
    }),
  )
  const r = await page('/posts/compiler-notes'),
    html = await r.text()
  expect(r.status).toBe(200)
  expect(html).toContain('BlogPosting')
  expect(html).toContain('og:description')
  expect(html).toContain('&lt;sample&gt;')
  expect(html).toContain('https://blog.shefin.dev/posts/compiler-notes')
})
it('preserves 404 and historical 301 status codes on the public domain', async () => {
  vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }))
  expect((await page('/posts/missing')).status).toBe(404)
  vi.stubGlobal(
    'fetch',
    async () =>
      new Response(null, { status: 301, headers: { Location: '/api/v1/content/posts/new-slug' } }),
  )
  const r = await page('/posts/old')
  expect(r.status).toBe(301)
  expect(r.headers.get('location')).toBe('https://blog.shefin.dev/posts/new-slug')
})
it('marks previews private and reports origin outages as retryable', async () => {
  const following = await page('/following')
  expect(following.status).toBe(200)
  expect(following.headers.get('x-robots-tag')).toContain('noindex')
  const r = await page('/preview/opaque')
  expect(r.headers.get('x-robots-tag')).toContain('noindex')
  vi.stubGlobal('fetch', async () => {
    throw Error('offline')
  })
  expect((await page('/posts/note')).status).toBe(503)
})
