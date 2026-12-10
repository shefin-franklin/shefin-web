import { Router } from 'express'
import { z } from 'zod'
import { Content } from '../models/models.js'
import { canonical, visible } from './content.js'
import { origins, fail } from '../middleware/core.js'

const pageSize = 1000
const namespace = 'http://www.sitemaps.org/schemas/sitemap/0.9'
const xml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!,
  )
export const feeds = Router()
feeds.get('/:site', async (req, res) => {
  const site = req.params.site
  if (site !== 'portfolio' && site !== 'blog') fail(404, 'Feed unavailable.')
  const { format, page } = z
    .object({
      format: z.enum(['rss', 'sitemap']).optional(),
      page: z.coerce.number().int().min(1).max(50000).optional(),
    })
    .parse(req.query)
  const home = origins[site],
    kind = site === 'blog' ? 'posts' : 'projects',
    filter = { kind, ...visible() }
  if (format === 'rss') {
    const rows = await Content.find(filter)
      .select('title slug summary')
      .sort({ updatedAt: -1, _id: -1 })
      .limit(50)
      .lean()
    const items = rows
      .map((row) => {
        const url = xml(canonical(kind, row.slug))
        return (
          '<item><title>' +
          xml(row.title) +
          '</title><link>' +
          url +
          '</link><guid>' +
          url +
          '</guid><description>' +
          xml(row.summary || '') +
          '</description></item>'
        )
      })
      .join('')
    const name = site === 'blog' ? 'Shefin.dev Journal' : 'Shefin.dev Projects'
    return res
      .type('application/xml')
      .send(
        '<rss version="2.0"><channel><title>' +
          name +
          '</title><link>' +
          xml(home) +
          '</link><description>' +
          name +
          '</description>' +
          items +
          '</channel></rss>',
      )
  }
  if (page === undefined) {
    const pages = Math.ceil((await Content.countDocuments(filter)) / pageSize)
    if (pages > 50000) fail(503, 'Sitemap exceeds the index limit.')
    if (pages > 1) {
      const entries = Array.from(
        { length: pages },
        (_, i) =>
          '<sitemap><loc>' + xml(home + '/sitemap-' + (i + 1) + '.xml') + '</loc></sitemap>',
      ).join('')
      return res
        .type('application/xml')
        .send('<sitemapindex xmlns="' + namespace + '">' + entries + '</sitemapindex>')
    }
  }
  const current = page ?? 1
  const rows = await Content.find(filter)
    .select('slug updatedAt')
    .sort({ _id: 1 })
    .skip((current - 1) * pageSize)
    .limit(pageSize)
    .lean()
  if (current > 1 && !rows.length) fail(404, 'Sitemap page unavailable.')
  const items = rows
    .map(
      (row) =>
        '<url><loc>' +
        xml(canonical(kind, row.slug)) +
        '</loc>' +
        (row.updatedAt ? '<lastmod>' + row.updatedAt.toISOString() + '</lastmod>' : '') +
        '</url>',
    )
    .join('')
  res
    .type('application/xml')
    .send(
      '<urlset xmlns="' +
        namespace +
        '">' +
        (current === 1 ? '<url><loc>' + xml(home + '/') + '</loc></url>' : '') +
        items +
        '</urlset>',
    )
})
