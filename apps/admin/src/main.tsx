import React, { lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { Shell } from '@shefin/ui'
const App = lazy(() => import('./App'))
createRoot(document.getElementById('root')!).render(
  <Shell site="admin">
    <App />
  </Shell>,
)
