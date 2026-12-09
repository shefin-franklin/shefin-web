export function slugify(title: string) {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90)
    .replace(/-$/, '')
}
export function safeLink(value?: string) {
  try {
    const u = new URL(value || '')
    return u.protocol === 'https:' ? u.href : undefined
  } catch {
    return undefined
  }
}
export function imageUrl(url: string, width: number) {
  const safe = safeLink(url)
  if (!safe) return undefined
  const u = new URL(safe)
  if (u.hostname === 'res.cloudinary.com' && /^\/[\w-]+\/image\/upload\/v\d+\//.test(u.pathname)) {
    u.pathname = u.pathname.replace(
      '/upload/',
      '/upload/f_auto,q_auto,w_' + Math.min(1600, Math.max(100, Math.round(width))) + ',c_limit/',
    )
    return u.href
  }
  return safe
}
