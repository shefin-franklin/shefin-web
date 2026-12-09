import type { Entry } from '../../types/src/index'
import { owner } from '../../config/src/index'
import { safeLink } from '../../utils/src/index'
export interface Edge {
  request: Request
  env: { API_URL?: string; ASSETS: { fetch: (request: Request) => Promise<Response> } }
  next: () => Promise<Response>
}
const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
export function renderSite(site: 'portfolio' | 'blog') {
  return async ({ request, env, next }: Edge) => {
    const url = new URL(request.url),
      path = url.pathname,
      base = (env.API_URL || 'https://api.shefin.dev/api/v1').replace(/\/$/, ''),
      blog = site === 'blog',
      home = 'https://' + (blog ? 'blog' : 'www') + '.shefin.dev'
    if (!['GET', 'HEAD'].includes(request.method)) return next()
    const sitemapPage = /^\/sitemap-([1-9]\d{0,4})\.xml$/.exec(path)
    if (path === '/rss.xml' || path === '/sitemap.xml' || sitemapPage) {
      const query = sitemapPage
        ? '?page=' + sitemapPage[1]
        : path === '/rss.xml'
          ? '?format=rss'
          : ''
      try {
        const r = await fetch(base + '/feed/' + site + query, {
          method: request.method,
          signal: AbortSignal.timeout(10000),
        })
        if (r.ok)
          return new Response(request.method === 'HEAD' ? null : r.body, {
            headers: {
              'Content-Type': 'application/xml; charset=utf-8',
              'Cache-Control': 'public,max-age=60',
            },
          })
        if (r.status === 404 || r.status === 400)
          return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
      } catch {
        /* Let crawlers retry an unavailable origin. */
      }
      return new Response(null, {
        status: 503,
        headers: { 'Retry-After': '30', 'Cache-Control': 'no-store' },
      })
    }
    if (path.includes('.')) return next()
    const resp = await env.ASSETS.fetch(
        new Request(new URL('/index.html', url), { method: 'GET' }),
      ),
      shell = await resp.text()
    let title = blog ? 'The journal' : owner.name,
      description: string = blog ? 'Articles from Shefin.dev.' : owner.introduction,
      body = '',
      image = '',
      customCanonical = '',
      schema: Record<string, unknown> = { '@type': blog ? 'Blog' : 'Person', name: title },
      status = 200,
      privatePage = false
    const sections = path.split('/').filter(Boolean),
      [group, slug] = sections
    try {
      const detail = sections.length === 2 && group === (blog ? 'posts' : 'projects'),
        optional =
          !blog &&
          sections.length === 1 &&
          ['uses', 'now', 'roadmap', 'privacy', 'terms'].includes(group)
      if (detail || optional) {
        const r = await fetch(
          base +
            '/content/' +
            (optional ? 'pages' : group) +
            '/' +
            encodeURIComponent(optional ? group : slug),
          { redirect: 'manual' },
        )
        if (r.status === 301) {
          const dest = (r.headers.get('Location') || '').split('/').pop()
          if (dest && /^[a-z0-9-]+$/.test(dest))
            return Response.redirect(home + '/' + (detail ? group + '/' : '') + dest, 301)
        }
        if (!r.ok) {
          status = r.status === 404 ? 404 : 503
        } else {
          const e: Entry = (await r.json()).data
          title = e.fields?.seoTitle || e.title
          description = e.fields?.metaDescription || e.summary
          body =
            '<article><h1>' +
            esc(e.title) +
            '</h1><p>' +
            esc(e.summary) +
            '</p><div style="white-space:pre-wrap">' +
            esc(e.body) +
            '</div></article>'
          customCanonical = safeLink(e.fields?.canonicalUrl) || ''
          image = safeLink(e.fields?.socialImage) || safeLink(e.cover) || ''
          privatePage = e.status === 'unlisted'
          schema = {
            '@type': blog ? 'BlogPosting' : optional ? 'WebPage' : 'CreativeWork',
            headline: e.title,
            description,
            datePublished: e.publishAt,
            dateModified: e.updatedAt,
            author: { '@type': 'Person', name: e.author || owner.name },
          }
        }
      } else if (blog && ['bookmarks', 'following', 'preview', 'newsletter'].includes(group)) {
        privatePage = true
        title = 'Journal account'
      } else if (
        sections.length === 0 ||
        (sections.length === 1 &&
          (blog
            ? ['posts', 'archive', 'search']
            : [
                'about',
                'projects',
                'education',
                'skills',
                'resume',
                'contact',
                'experience',
                'certifications',
                'achievements',
                'links',
                'guestbook',
              ]
          ).includes(group)) ||
        (blog && sections.length === 2 && ['category', 'tag', 'author', 'series'].includes(group))
      ) {
        if (group) title = slug || group[0].toUpperCase() + group.slice(1)
        const listing = blog ? 'posts' : group === 'projects' ? 'projects' : 'profile'
        const filters = new URLSearchParams()
        if (blog && slug) filters.set(group, slug)
        const r = await fetch(base + '/content/' + listing + '?' + filters)
        if (!r.ok) throw Error('API unavailable')
        const rows: Entry[] = (await r.json()).data.items
        if (listing === 'profile' && rows[0]) {
          if (!group) title = rows[0].title
          description = rows[0].summary
        }
        body =
          '<h1>' +
          esc(title) +
          '</h1><p>' +
          esc(description) +
          '</p>' +
          rows
            .map((e) =>
              listing === 'profile'
                ? ''
                : '<p><a href="/' + listing + '/' + esc(e.slug) + '">' + esc(e.title) + '</a></p>',
            )
            .join('')
      } else status = 404
    } catch {
      status = 503
    }
    if (status !== 200) {
      title = status === 404 ? 'Page not found' : 'Temporarily unavailable'
      body = '<h1>' + title + '</h1>'
      privatePage = true
    }
    const canonical = customCanonical || home + path,
      structured = [
        { '@context': 'https://schema.org', ...schema, url: canonical },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: site, item: home },
            { '@type': 'ListItem', position: 2, name: title, item: canonical },
          ],
        },
      ]
    const head =
      '<title>' +
      esc(title) +
      ' · Shefin.dev</title><meta name="description" content="' +
      esc(description) +
      '"><link rel="canonical" href="' +
      esc(canonical) +
      '"><meta property="og:title" content="' +
      esc(title) +
      '"><meta property="og:description" content="' +
      esc(description) +
      '"><meta property="og:url" content="' +
      esc(canonical) +
      '"><meta property="og:type" content="' +
      (blog && slug ? 'article' : 'website') +
      '">' +
      (image ? '<meta property="og:image" content="' + esc(image) + '">' : '') +
      '<meta name="twitter:card" content="' +
      (image ? 'summary_large_image' : 'summary') +
      '"><script type="application/ld+json">' +
      JSON.stringify(structured).replaceAll('<', '\\u003c') +
      '</script>'
    return new Response(
      request.method === 'HEAD'
        ? null
        : shell
            .replace(/<title>[^<]*<\/title>/, '')
            .replace('</head>', () => head + '</head>')
            .replace(
              '<div id="root"></div>',
              () => '<div id="root"><main>' + body + '</main></div>',
            ),
      {
        status,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': privatePage ? 'private,no-store' : 'public,max-age=0,s-maxage=30',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
          'X-Frame-Options': 'DENY',
          'Strict-Transport-Security': 'max-age=86400',
          'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
          'Content-Security-Policy':
            "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self' https://challenges.cloudflare.com; connect-src 'self' https://api.shefin.dev https://challenges.cloudflare.com; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com; form-action 'self'; upgrade-insecure-requests",
          ...(privatePage ? { 'X-Robots-Tag': 'noindex,nofollow' } : {}),
          ...(status === 503 ? { 'Retry-After': '30' } : {}),
        },
      },
    )
  }
}
