import '@shefin/ui/style.css'
import React, { lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { Shell, useData } from '@shefin/ui'
import { useLocation } from 'react-router-dom'
import { loginLink, signupLink } from '@shefin/auth-client'
import { origins } from '@shefin/api-client'
import type { Identity } from '@shefin/types'
import './styles/journal.css'

// Scope the journal theme to this app while retaining the shared shell.
document.documentElement.classList.add('journal-site')
const App = lazy(() => import('./App'))

function JournalAccount() {
  const { pathname, search, hash } = useLocation()
  const me = useData<Identity>('/auth/me')
  const destination = location.origin + pathname + search + hash

  if (me.isPending) return null
  return (
    <div className="journal-account">
      {me.data ? (
        <a className="navcta" href={origins.auth + '/account'}>
          Account
        </a>
      ) : (
        <>
          <a className="journal-login" href={loginLink(destination)}>
            Log in
          </a>
          <a className="navcta" href={signupLink(destination)}>
            Sign up
          </a>
        </>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <Shell site="blog" headerActions={<JournalAccount />}>
    <App />
  </Shell>,
)
