import { StudioLoading } from './studio/StudioLoading'
import { Button } from './studio/ui/button'
import { WorkspaceRoutes } from './WorkspaceRoutes'
import { WorkspaceShell } from './studio/WorkspaceShell'
import { Shield } from 'lucide-react'
import { useEffect } from 'react'
import { loginLink } from '@shefin/auth-client'
import { Feedback, Title, useData } from '@shefin/ui'
import type { Identity } from '@shefin/types'
/** Require a privileged session and MFA when enabled before mounting the dashboard. */
export default function App() {
  const me = useData<Identity>('/auth/me')
  useEffect(() => {
    if ((me.error as { status?: number } | null)?.status === 401) location.replace(loginLink())
  }, [me.error])
  if (me.isPending) return <StudioLoading screen label="Checking access…" />
  if (!me.data || (me.data.mfaEnabled !== false && !me.data.mfa) || me.data.role === 'user')
    return (
      <main className="studio-access">
        <div className="studio-access-card">
          <Shield aria-hidden="true" />
          <Title title="Administrator sign-in">
            Use your privileged account and authenticator to access the dashboard.
          </Title>
          <Button asChild>
            <a href={loginLink()}>Sign in securely</a>
          </Button>
          {me.error && (me.error as { status?: number }).status !== 401 && (
            <Feedback error={me.error} />
          )}
        </div>
      </main>
    )
  return (
    <WorkspaceShell user={me.data}>
      <WorkspaceRoutes />
    </WorkspaceShell>
  )
}
