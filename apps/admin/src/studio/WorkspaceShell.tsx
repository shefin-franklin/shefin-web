import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import type { Identity } from '@shefin/types'
import { WorkspaceSidebar } from './navigation/WorkspaceSidebar'
import { SidebarInset, SidebarProvider, SidebarTrigger } from './ui/sidebar'
import { Button } from './ui/button'
import { StudioLoading } from './StudioLoading'
import { Separator } from './ui/separator'
import { pageLabel, workspaceGroups } from './navigation/items'

/** Shared landmarks and navigation for authenticated dashboard routes. */
export function WorkspaceShell({
  children,
  user,
}: {
  children: ReactNode
  user: Pick<Identity, 'name' | 'email'>
}) {
  const [theme, setTheme] = useState(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  )
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])
  const pathname = useLocation().pathname
  const route = pathname.replace(/\/+$/, '') || '/'
  const group = workspaceGroups.find(({ pages }) => pages.includes(route))
  const title = pageLabel(route)
  useEffect(() => {
    document.title = title + ' · Shefin Studio'
    window.scrollTo(0, 0)
  }, [pathname, title])
  return (
    <SidebarProvider defaultOpen={!document.cookie.split('; ').includes('sidebar_state=false')}>
      <a href="#workspace-content" className="skip">
        Skip to content
      </a>
      <WorkspaceSidebar user={user} />
      <SidebarInset className="min-w-0">
        <header className="studio-topbar">
          <SidebarTrigger aria-label="Workspace navigation" />
          <Separator orientation="vertical" />
          <nav className="studio-breadcrumb" aria-label="Breadcrumb">
            {route !== '/' && (
              <>
                <Link to="/">Overview</Link>
                <span aria-hidden="true">/</span>
              </>
            )}
            {group && <span className="studio-breadcrumb-group">{group.label} /</span>}
            <strong aria-current="page">{title}</strong>
          </nav>
          <Button
            variant="ghost"
            className="ml-auto"
            size="icon"
            aria-label={'Theme: ' + theme + '. Change theme'}
            onClick={() => {
              const next = theme === 'light' ? 'dark' : 'light'
              localStorage.setItem('theme', next)
              setTheme(next)
            }}
          >
            {theme === 'dark' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
          </Button>
        </header>
        <main id="workspace-content" tabIndex={-1} className="studio-page">
          {route !== '/' && (
            <header className="studio-page-header">
              <h1 className="studio-heading">{title}</h1>
            </header>
          )}
          <Suspense fallback={<StudioLoading />}>{children}</Suspense>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
