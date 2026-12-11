import { Routes, Route } from 'react-router-dom'
import { NotFound } from '@shefin/ui'
import { PolicyPage } from '@shefin/ui/policy'
import { Browse } from './pages/Browse'
import { Post } from './pages/Article'
import { FollowingFeed, Library } from './pages/Library'
import { Subscription } from './pages/Newsletter'

/** Keep facet routes on the same browse page so filters behave consistently. */
export default function App() {
  return (
    <Routes>
      {[
        '/',
        '/posts',
        '/archive',
        '/search',
        '/tag/:slug',
        '/series/:slug',
        '/author/:slug',
        '/category/:slug',
      ].map((p) => (
        <Route key={p} path={p} element={<Browse />} />
      ))}
      <Route path="/posts/:slug" element={<Post />} />
      <Route path="/preview/:token" element={<Post />} />
      <Route path="/following" element={<FollowingFeed />} />
      <Route path="/bookmarks" element={<Library />} />
      <Route path="/newsletter/:action" element={<Subscription />} />
      <Route path="/privacy" element={<PolicyPage kind="privacy" />} />
      <Route path="/terms" element={<PolicyPage kind="terms" />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
