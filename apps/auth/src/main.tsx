import '@shefin/ui/style.css'
import './identity.css'
import React, { lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { Shell } from '@shefin/ui'
const App = lazy(() => import('./App'))
createRoot(document.getElementById('root')!).render(
  <Shell site="auth">
    <App />
  </Shell>,
)
