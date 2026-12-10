import { NativeSelect } from './ui/native-select'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Layers3, ExternalLink, SunMoon, X } from 'lucide-react'
import { origins } from '@shefin/api-client'
import {
  Sidebar,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from './ui/sidebar'
import { Button } from './ui/button'
import { Separator } from './ui/separator'

function Navigation({ links, name }: { links: ReactNode; name: string }) {
  const { isMobile, setOpenMobile } = useSidebar()
  const location = useLocation()
  useEffect(() => setOpenMobile(false), [location.key, setOpenMobile])
  return (
    <Sidebar variant="inset">
      <aside aria-label="Workspace navigation" className="studio-navigation">
        <SidebarHeader>
          <Link className="studio-brand" to="/">
            <span>
              <Layers3 size={19} aria-hidden="true" />
            </span>
            Shefin Studio
          </Link>
          {isMobile && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="studio-close-navigation"
              aria-label="Close workspace navigation"
              onClick={() => setOpenMobile(false)}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </SidebarHeader>
        {links}
        <SidebarFooter>
          <a className="studio-account" href={origins.auth + '/account'}>
            <b>{name.slice(0, 1).toUpperCase()}</b>
            <span>
              <span className="studio-account-name" title={name}>
                {name}
              </span>
              <small>Account settings</small>
            </span>
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </SidebarFooter>
      </aside>
    </Sidebar>
  )
}
export function WorkspaceShell({
  children,
  links,
  name,
}: {
  children: ReactNode
  links: ReactNode
  name: string
}) {
  const [preset, setPreset] = useState(() => localStorage.getItem('studio-preset') || 'default')
  useEffect(() => {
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
      <Navigation links={links} name={name} />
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
