import { origins } from '@shefin/api-client'
export const loginLink = (destination = location.href) =>
  origins.auth + '/login?returnTo=' + encodeURIComponent(destination)
export function returnTo(value: string | null, extra: string[] = []) {
  try {
    const url = new URL(value || '')
    if (
      [...Object.values(origins), ...extra].includes(url.origin) &&
      !url.username &&
      !url.password
    )
      return url.href
  } catch {
    /* Fall back to account. */
  }
  return origins.auth + '/account'
}
