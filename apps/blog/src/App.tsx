import { Routes, Route } from 'react-router-dom'
import { NotFound } from '@shefin/ui'
import { Browse } from './Browse'
import { Post } from './Article'
import { FollowingFeed, Library } from './Library'
import { Subscription } from './Newsletter'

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
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
