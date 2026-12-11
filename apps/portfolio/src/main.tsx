import '@shefin/ui/style.css'
import '@shefin/ui/studio-theme.css'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import React, { lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { Shell } from '@shefin/ui'
const App = lazy(() => import('./App'))
createRoot(document.getElementById('root')!).render(
  <Shell site="portfolio">
    <App />
  </Shell>,
)
