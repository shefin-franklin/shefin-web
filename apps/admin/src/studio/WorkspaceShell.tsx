import { NativeSelect } from './ui/native-select'
import { useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { SunMoon } from 'lucide-react'
import type { Identity } from '@shefin/types'
import { WorkspaceSidebar } from './navigation/WorkspaceSidebar'
import { SidebarInset, SidebarProvider, SidebarTrigger } from './ui/sidebar'
import { Button } from './ui/button'
import { Separator } from './ui/separator'

export function WorkspaceShell({
  children,
  user,
}: {
  children: ReactNode
  user: Pick<Identity, 'name' | 'email'>
}) {
  const [preset, setPreset] = useState(() => localStorage.getItem('studio-preset') || 'default')
  useEffect(() => {
    // Apply theme tokens at the root so portaled menus use the same preset.
    document.documentElement.dataset.themePreset = preset
  }, [preset])
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'system')
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      document.documentElement.dataset.theme = theme
      document.documentElement.classList.toggle(
        'dark',
        theme === 'dark' || (theme === 'system' && media.matches),
      )
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
  const pathname = useLocation().pathname
  const page = pathname.split('/').filter(Boolean).pop()?.replaceAll('-', ' ') || 'Overview'
  const title = page.charAt(0).toUpperCase() + page.slice(1)
  useEffect(() => {
    document.title = title + ' · Shefin Studio'
    window.scrollTo(0, 0)
  }, [title])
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
          <span>Workspace</span>
          <span aria-hidden="true">/</span>
          <strong>{title}</strong>
          <NativeSelect
            className="ml-auto"
            aria-label="Dashboard color preset"
            value={preset}
            onChange={(event) => {
              setPreset(event.target.value)
              localStorage.setItem('studio-preset', event.target.value)
            }}
          >
            <option value="default">Default</option>
            <option value="tangerine">Tangerine</option>
            <option value="soft-pop">Soft Pop</option>
            <option value="brutalist">Brutalist</option>
          </NativeSelect>
          <Button
            variant="ghost"
            size="icon"
            aria-label={'Theme: ' + theme + '. Change theme'}
            onClick={() => {
              const next = theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system'
              localStorage.setItem('theme', next)
              setTheme(next)
            }}
          >
            <SunMoon />
          </Button>
        </header>
        <div id="workspace-content" tabIndex={-1} className="studio-page">
          {pathname !== '/' && <h1 className="studio-heading">{title}</h1>}
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
