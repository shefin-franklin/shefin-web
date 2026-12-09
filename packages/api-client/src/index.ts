import type { Site } from '@shefin/types'
export const apiBase =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : 'https://api.shefin.dev/api/v1')
export const origins = Object.fromEntries(
  (['portfolio', 'blog', 'auth', 'admin'] as Site[]).map((s, i) => [
    s,
    import.meta.env['VITE_' + s.toUpperCase() + '_URL'] ||
      (import.meta.env.DEV
        ? 'http://localhost:' + String(5173 + i)
        : 'https://' + (s === 'portfolio' ? 'www' : s) + '.shefin.dev'),
  ]),
) as Record<Site, string>
export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  let r: Response
  const form = body instanceof FormData
  try {
    r = await fetch(apiBase + path, {
      method,
      credentials: 'include',
      keepalive: path === '/analytics',
      headers: {
        ...headers,
        ...(method === 'GET' ? {} : { 'X-Shefin-Request': '1' }),
        ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
      },
      body: form ? body : body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    })
  } catch {
    throw Error('The service could not be reached. Please try again.')
  }
  const j = await r.json().catch(() => null)
  if (!r.ok || !j?.success)
    throw Object.assign(new Error(j?.error?.message || 'The service is unavailable.'), {
      status: r.status,
    })
  return j.data as T
}
