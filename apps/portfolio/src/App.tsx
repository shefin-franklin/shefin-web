import Guestbook from './pages/Guestbook'
import { Routes, Route } from 'react-router-dom'
import { NotFound } from '@shefin/ui'
import { PolicyPage } from '@shefin/ui/policy'
import { Home } from './pages/Home'
import { About } from './pages/About'
import { Collection } from './pages/Collection'
import { Detail } from './pages/Detail'
import { Contact } from './pages/Contact'
export default function App() {
  return (
    <Routes>
      <Route index element={<Home />} />
      <Route path="/guestbook" element={<Guestbook />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/projects/:slug" element={<Detail kind="projects" />} />
      {[
        'projects',
        'skills',
        'education',
        'experience',
        'certifications',
        'achievements',
        'resume',
        'links',
      ].map((k) => (
        <Route
          key={k}
          path={'/' + k}
          element={
            <Collection
              kind={k}
              title={k === 'resume' ? 'Résumé' : k[0].toUpperCase() + k.slice(1)}
            />
          }
        />
      ))}
      {['now', 'uses', 'roadmap'].map((k) => (
        <Route key={k} path={'/' + k} element={<Detail fixed={k} kind="pages" />} />
      ))}
      <Route path="/privacy" element={<PolicyPage kind="privacy" />} />
      <Route path="/terms" element={<PolicyPage kind="terms" />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
