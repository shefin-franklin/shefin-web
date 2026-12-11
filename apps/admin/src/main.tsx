import React, { lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { Button } from './studio/ui/button'
import { Input } from './studio/ui/input'
import { Textarea } from './studio/ui/textarea'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import { FormControls, Shell } from '@shefin/ui'
import { StudioLoading } from './studio/StudioLoading'
/** Keep shared forms wired to the Studio controls and theme. */
const App = lazy(() => import('./App'))
createRoot(document.getElementById('root')!).render(
  <Shell site="admin" loadingFallback={<StudioLoading screen label="Loading Studio…" />}>
    <FormControls.Provider value={{ Submit: Button, Input, Textarea }}>
      <App />
    </FormControls.Provider>
  </Shell>,
)
