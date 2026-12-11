import { Loading } from './sidebar'
export { Sidebar, Loading } from './sidebar'
import { imageUrl } from '@shefin/utils'
import { Button } from './button'
export { Button } from './button'
import { Component, Suspense, useState, useEffect, type ReactNode, type FormEvent } from 'react'
import { BrowserRouter, NavLink, Link, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { ArrowUpRight, Menu, X, Sun, Moon, Monitor, ArrowRight } from 'lucide-react'
import { origins, api } from '@shefin/api-client'
import type { Site, Entry } from '@shefin/types'
import '@fontsource-variable/inter'
import '@fontsource/jetbrains-mono/400.css'
import { createContext, useContext, type ElementType, type ComponentProps } from 'react'
export const FormControls = createContext<{
  Submit: ElementType<ComponentProps<'button'>>
  Input: ElementType<ComponentProps<'input'>>
  Textarea: ElementType<ComponentProps<'textarea'>>
}>({ Submit: Button, Input: 'input', Textarea: 'textarea' })
const client = new QueryClient({ defaultOptions: { queries: { retry: 0, staleTime: 30000 } } })
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <main>
        <h1>Something went wrong</h1>
        <a href="/">Return home</a>
      </main>
    ) : (
      this.props.children
    )
  }
}
const menus = {
  portfolio: [
    ['Home', '/'],
    ['About', '/about'],
    ['Projects', '/projects'],
    ['Journal', origins.blog],
  ],
  blog: [
    ['Journal', '/'],
    ['Articles', '/posts'],
    ['Archive', '/archive'],
    ['Bookmarks', '/bookmarks'],
    ['Portfolio', origins.portfolio],
  ],
  auth: [
    ['Account', '/account'],
    ['Security', '/account/security'],
    ['Sessions', '/account/sessions'],
  ],
  admin: [
    ['Overview', '/'],
    ['Content', '/content/posts'],
    ['Inbox', '/inbox'],
  ],
}
export function Brand() {
  return (
    <a className="brand" href={origins.portfolio}>
      <span className="brandmark" aria-hidden="true">
        s<span>/</span>
      </span>
      shefin<span className="branddev">.dev</span>
    </a>
  )
}
type ShellProps = { site: Site; children: ReactNode; headerActions?: ReactNode }

function Layout({ site, children, headerActions }: ShellProps) {
  const settings = useData<Record<string, Record<string, boolean | string>>>(
    '/settings/public',
    site === 'portfolio' || site === 'blog',
  )
  const [menu, setMenu] = useState(false),
    [preference, setPreference] = useState(() => localStorage.getItem('theme')),
    configuredTheme = String(settings.data?.appearance?.theme || 'system'),
    theme =
      site === 'auth'
        ? preference === 'dark' || preference === 'light'
          ? preference
          : matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
        : preference ||
          (['light', 'dark', 'system'].includes(configuredTheme) ? configuredTheme : 'system'),
    { pathname } = useLocation()
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  useEffect(() => {
    setMenu(false)
    window.scrollTo(0, 0)
    document.title =
      (pathname === '/' ? site : decodeURI(pathname).split('/').filter(Boolean).pop()) +
      ' · Shefin.dev'
  }, [pathname, site])
  useEffect(() => {
    if (site === 'portfolio' || site === 'blog') {
      const group = pathname.split('/')[1]
      if (['preview', 'newsletter', 'bookmarks', 'following'].includes(group)) return
      const host = document.referrer ? new URL(document.referrer).hostname : ''
      const source = !host
        ? 'direct'
        : host === location.hostname || host.endsWith('.shefin.dev')
          ? 'internal'
          : /(^|\.)(google|bing|duckduckgo)\./.test(host)
            ? 'search'
            : 'external'
      void api('/analytics', 'POST', {
        kind: site === 'blog' ? 'article' : group === 'projects' ? 'project' : 'portfolio',
        target: pathname.slice(0, 100),
        source,
        device: matchMedia('(max-width:680px)').matches
          ? 'mobile'
          : matchMedia('(max-width:1024px)').matches
            ? 'tablet'
            : 'desktop',
      }).catch(() => {})
    }
  }, [site, pathname])
  const hidden = settings.data?.optionalPages?.[pathname.slice(1)] === false
  const maintenance = settings.data?.maintenance?.[site] === true
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header>
        <div className="frame header">
          <Brand />
          <nav className={menu ? 'open' : ''} aria-label="Main navigation">
            {menus[site]
              .filter(([n]) => settings.data?.navigation?.[n.toLowerCase()] !== false)
              .map(([n, p]) =>
                p.startsWith('http') ? (
                  <a key={n} href={p}>
                    {n} <ArrowUpRight size={13} />
                  </a>
                ) : (
                  <NavLink end={p === '/'} to={p} key={n}>
                    {n}
                  </NavLink>
                ),
              )}
          </nav>
          <div className="headerActions">
            <button
              className="icon"
              aria-label={'Theme: ' + theme + '. Change theme'}
              onClick={() => {
                const next =
                  theme === 'light'
                    ? 'dark'
                    : theme === 'system' || site === 'auth'
                      ? 'light'
                      : 'system'
                localStorage.setItem('theme', next)
                setPreference(next)
              }}
            >
              {theme === 'system' ? <Monitor /> : theme === 'light' ? <Sun /> : <Moon />}
            </button>
            {headerActions ?? (
              <a className="navcta" href={site === 'portfolio' ? '/contact' : origins.portfolio}>
                {site === 'portfolio' ? 'Get in touch' : 'Portfolio'} <ArrowUpRight size={15} />
              </a>
            )}
            <button
              className="mobile icon"
              aria-label="Toggle menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="frame">
        <Suspense fallback={<Loading />}>
          {maintenance ? (
            <Title title="Under maintenance">Please check back soon.</Title>
          ) : hidden ? (
            <NotFound />
          ) : (
            children
          )}
        </Suspense>
      </main>
      <footer className="frame">
        <Brand />
        <span>© {new Date().getFullYear()} Shefin Franklin</span>
        <a href={origins.portfolio + '/privacy'}>Privacy</a>
        <a href={origins.portfolio + '/terms'}>Terms</a>
      </footer>
    </>
  )
}
export function Shell({
  site,
  children,
  headerActions,
  loadingFallback,
}: ShellProps & { loadingFallback?: ReactNode }) {
  return (
    <Boundary>
      <QueryClientProvider client={client}>
        <BrowserRouter>
          {site === 'admin' ? (
            <Suspense fallback={loadingFallback ?? <Loading />}>{children}</Suspense>
          ) : (
            <Layout site={site} headerActions={headerActions}>
              {children}
            </Layout>
          )}
        </BrowserRouter>
      </QueryClientProvider>
    </Boundary>
  )
}
export function useData<T>(path: string, enabled = true) {
  return useQuery({ queryKey: [path], queryFn: () => api<T>(path), enabled })
}
// Route-specific collections can defer requests until their section is visible.
export const useEntries = (kind: string, query = '', enabled = true) =>
  useData<{ items: Entry[]; more: boolean }>('/content/' + kind + query, enabled)
export function Feedback({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <p role="alert" className="feedback">
      {error instanceof Error ? error.message : String(error)}{' '}
      {retry && <button onClick={retry}>Retry</button>}
    </p>
  )
}
export function Title({
  kicker,
  title,
  children,
}: {
  kicker?: string
  title: string
  children?: ReactNode
}) {
  return (
    <div className="pageTitle">
      {kicker && <small>{kicker}</small>}
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}
export function NotFound() {
  return (
    <>
      <Title kicker="404" title="Page not found" />
      <Link className="button" to="/">
        Back to home <ArrowRight size={16} />
      </Link>
    </>
  )
}
export function Cards({ items, prefix }: { items: Entry[]; prefix: string }) {
  return (
    <div className="cards">
      {items.map((e) => (
        <Link className="card" to={prefix + '/' + e.slug} key={e._id}>
          {e.cover && (
            <img
              loading="lazy"
              src={imageUrl(e.cover, 640)}
              srcSet={[360, 640, 960].map((w) => imageUrl(e.cover, w) + ' ' + w + 'w').join(', ')}
              sizes="(max-width:680px) 90vw, 33vw"
              alt={e.alt}
            />
          )}
          <small>{e.category || e.kind}</small>
          <h3>
            {e.title} <ArrowUpRight size={16} />
          </h3>
          <p>{e.summary}</p>
        </Link>
      ))}
    </div>
  )
}
export function Form({
  children,
  submit,
  label = 'Save changes',
  after,
  actionsClassName,
}: {
  children: ReactNode
  label?: string
  submit: (data: FormData) => Promise<unknown>
  after?: () => void
  actionsClassName?: string
}) {
  const { Submit } = useContext(FormControls)
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const data = new FormData(e.currentTarget)
    setBusy(true)
    setMessage('')
    try {
      const r = await submit(data)
      setMessage(typeof r === 'string' ? r : 'Saved successfully.')
      after?.()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const actions = (
    <>
      <Submit disabled={busy}>
        {busy ? 'Working…' : label}
        <ArrowRight size={15} />
      </Submit>
      <span role="status">{message}</span>
    </>
  )
  return (
    <form className="form" onSubmit={onSubmit}>
      {children}
      {actionsClassName ? <div className={actionsClassName}>{actions}</div> : actions}
    </form>
  )
}
export function Field({
  name,
  label,
  type = 'text',
  value,
  required = true,
}: {
  name: string
  label?: string
  type?: string
  value?: string
  required?: boolean
}) {
  const { Input, Textarea } = useContext(FormControls)
  return (
    <label>
      {label || name}
      {type === 'textarea' ? (
        <Textarea name={name} defaultValue={value} required={required} />
      ) : (
        <Input type={type} name={name} defaultValue={value} required={required} />
      )}
    </label>
  )
}
export { Subscribe } from './subscribe'
