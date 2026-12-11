import { api } from '@shefin/api-client'
import { returnTo } from '@shefin/auth-client'

/** The trusted app list extends the built-in destinations when the lookup succeeds. */
export async function finishSignIn(destination: URLSearchParams) {
  const apps = await api<{ origin: string }[]>('/auth/apps').catch(() => [])
  location.replace(
    returnTo(
      destination,
      apps.map(({ origin }) => origin),
    ),
  )
}
