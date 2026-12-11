import { AlternateLogin } from './pages/AlternateLogin'
import { Route, Routes } from 'react-router-dom'
import { NotFound } from '@shefin/ui'
import { PolicyPage } from '@shefin/ui/policy'
import { SignIn, authRoutes } from './pages/SignIn'
import { Account } from './pages/Account'
export default function App() {
  return (
    <Routes>
      {['/', ...Object.keys(authRoutes).map((k) => '/' + k)].map((p) => (
        <Route key={p} path={p} element={<SignIn />} />
      ))}
      <Route path="/email-login" element={<AlternateLogin mode="email" />} />
      <Route path="/email-login/confirm" element={<AlternateLogin mode="confirm" />} />
      <Route path="/github/callback" element={<AlternateLogin mode="github" />} />
      <Route path="/account/*" element={<Account />} />
      <Route path="/privacy" element={<PolicyPage kind="privacy" />} />
      <Route path="/terms" element={<PolicyPage kind="terms" />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
