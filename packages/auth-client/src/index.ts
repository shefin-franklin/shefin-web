import { origins } from '@shefin/api-client'

const sites = Object.keys(origins) as (keyof typeof origins)[]

export function authPath(route: string, params = new URLSearchParams()) {
  const query = Array.from(params, ([key, value]) => {
    const encoded = new URLSearchParams([[key, value]]).toString()
    return key === 'next' ? encoded.replaceAll('%2F', '/') : encoded
  }).join('&')
  return query ? route + '?' + query : route
}

function authLink(route: string, destination: string) {
  const params = new URLSearchParams()
  const url = new URL(destination, location.href)
  const site = sites.find((name) => origins[name] === url.origin)
  if (site && !url.username && !url.password) {
    params.set('app', site)
    const next = url.pathname + url.search + url.hash
    if (next !== '/') params.set('next', next)
  } else {
    params.set('returnTo', url.href)
  }
  return origins.auth + authPath(route, params)
}

export const loginLink = (destination = location.href) => authLink('/login', destination)
export const signupLink = (destination = location.href) => authLink('/register', destination)

export function destinationParams(params: URLSearchParams) {
  const result = new URLSearchParams()
  for (const key of ['app', 'next', 'returnTo']) {
    const value = params.get(key)
    if (value) result.set(key, value)
  }
  return result
}

export function returnTo(params: URLSearchParams, extra: string[] = []) {
  try {
    const site = sites.find((name) => name === params.get('app'))
    const next = params.get('next') || '/'
    const url = site ? new URL(next, origins[site]) : new URL(params.get('returnTo') || '')
    if (
      (site
        ? next.startsWith('/') && url.origin === origins[site]
        : [...Object.values(origins), ...extra].includes(url.origin)) &&
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.username &&
      !url.password
    )
      return url.href
  } catch {
    /* Fall back to account. */
  }
  return origins.auth + '/account'
}
