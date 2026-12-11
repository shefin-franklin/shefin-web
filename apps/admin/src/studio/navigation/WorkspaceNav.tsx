// Adapted from Studio Admin's nav-main. See third_party/studio-admin/LICENSE.
import { useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Collapsible, DropdownMenu } from 'radix-ui'
import { ChevronRight, LayoutDashboard, Mail, PlusCircle, Search, X } from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '../ui/sidebar'
import { pageLabel, workspaceGroups } from './items'

export const sidebarPopup =
  'z-50 min-w-48 rounded-md border border-border bg-popover p-1 text-sm text-popover-foreground shadow-md'
export const sidebarPopupItem =
  'flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground'

type GroupProps = {
  group: (typeof workspaceGroups)[number]
  pages: string[]
  pathname: string
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  searching: boolean
  onNavigate: () => void
}

function WorkspaceGroup({
  group,
  pages,
  pathname,
  isOpen,
  onOpenChange,
  searching,
  onNavigate,
}: GroupProps) {
  const { state, isMobile } = useSidebar()
  const Icon = group.icon
  const active = group.pages.includes(pathname)
  // The icon rail exposes subpages in a popup because it has no space for an inline list.
  if (state === 'collapsed' && !isMobile) {
    return (
      <SidebarMenuItem>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <SidebarMenuButton isActive={active} tooltip={group.label} aria-label={group.label}>
              <Icon aria-hidden="true" />
              <span>{group.label}</span>
            </SidebarMenuButton>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              className={sidebarPopup + ' studio-navigation-popup'}
              side="right"
              align="start"
              sideOffset={12}
            >
              {group.pages.map((path) => (
                <DropdownMenu.Item key={path} asChild className={sidebarPopupItem}>
                  <NavLink to={path} className="capitalize" onClick={onNavigate}>
                    {pageLabel(path)}
                  </NavLink>
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </SidebarMenuItem>
    )
  }
  return (
    <Collapsible.Root asChild open={isOpen} onOpenChange={onOpenChange}>
      <SidebarMenuItem className="group/collapsible">
        <Collapsible.Trigger asChild>
          <SidebarMenuButton isActive={active} disabled={searching}>
            <Icon aria-hidden="true" />
            <span>{group.label}</span>
            <ChevronRight
              aria-hidden="true"
              className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-90 motion-reduce:transition-none"
            />
          </SidebarMenuButton>
        </Collapsible.Trigger>
        <Collapsible.Content className="studio-navigation-section" inert={!isOpen}>
          <SidebarMenuSub aria-label={group.label}>
            {pages.map((path) => (
              <SidebarMenuSubItem key={path}>
                <SidebarMenuSubButton asChild isActive={pathname === path}>
                  <NavLink to={path} className="capitalize" onClick={onNavigate}>
                    {pageLabel(path)}
                  </NavLink>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </Collapsible.Content>
      </SidebarMenuItem>
    </Collapsible.Root>
  )
}

export function WorkspaceNav() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { state, isMobile } = useSidebar()
  const [filter, setFilter] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const [selection, setSelection] = useState<{ pathname: string; label: string | null }>()
  const collapsed = state === 'collapsed' && !isMobile
  // Keep the search text on collapse, but show every section while search is hidden.
  const query = collapsed ? '' : filter.trim().toLowerCase()
  const activeGroup = workspaceGroups.find((group) => group.pages.includes(pathname))
  // A manual toggle applies to the current page. Following a link reveals its section.
  const openLabel =
    selection?.pathname === pathname ? selection.label : (activeGroup?.label ?? 'Journal')
  const showOverview = 'overview'.includes(query)
  // A section-name match reveals all its pages. A page-name match reveals only that page.
  const results = workspaceGroups
    .map((group) => ({
      group,
      pages: group.pages.filter(
        (path) =>
          group.label.toLowerCase().includes(query) ||
          pageLabel(path).toLowerCase().includes(query) ||
          path.split('/').pop()?.replaceAll('-', ' ').includes(query),
      ),
    }))
    .filter(({ pages }) => pages.length)

  const firstMatch = showOverview ? '/' : results[0]?.pages[0]

  return (
    <>
      {!query && (
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem className="flex items-center gap-2">
                <SidebarMenuButton
                  asChild
                  tooltip="Quick Create"
                  className="min-w-8 bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground"
                >
                  <Link to="/content/posts?create=1" aria-label="Quick Create article">
                    <PlusCircle aria-hidden="true" />
                    <span>Quick Create</span>
                  </Link>
                </SidebarMenuButton>
                {!collapsed && (
                  <Button asChild variant="outline" size="icon" className="size-9 shrink-0">
                    <Link to="/inbox" aria-label="Inbox">
                      <Mail aria-hidden="true" />
                    </Link>
                  </Button>
                )}
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      )}
      {!collapsed && (
        <SidebarGroup className="pt-0">
          <div className="studio-search">
            <Search size={16} aria-hidden="true" />
            <Input
              ref={input}
              type="search"
              aria-label="Find a workspace page"
              placeholder="Search pages…"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              onKeyDown={(event) => {
                if (!filter || event.nativeEvent.isComposing) return
                if (event.key === 'Escape') {
                  event.preventDefault()
                  event.stopPropagation()
                  setFilter('')
                }
                if (event.key === 'Enter' && query && firstMatch) {
                  event.preventDefault()
                  setFilter('')
                  navigate(firstMatch)
                }
              }}
            />
            {filter && (
              <button
                type="button"
                className="studio-search-clear"
                aria-label="Clear page search"
                onClick={() => {
                  setFilter('')
                  input.current?.focus()
                }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </SidebarGroup>
      )}
      <SidebarGroup>
        <SidebarGroupLabel>{query ? 'Search results' : 'Workspace'}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {showOverview && (
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname === '/'} tooltip="Overview">
                  <NavLink to="/" end aria-label="Overview" onClick={() => setFilter('')}>
                    <LayoutDashboard aria-hidden="true" />
                    <span>Overview</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
            {/* Search expands matching groups without changing the last manual toggle. */}
            {results.map(({ group, pages }) => (
              <WorkspaceGroup
                key={group.label}
                group={group}
                pages={pages}
                pathname={pathname}
                isOpen={Boolean(query) || openLabel === group.label}
                searching={Boolean(query)}
                onNavigate={() => setFilter('')}
                onOpenChange={(open) =>
                  setSelection({ pathname, label: open ? group.label : null })
                }
              />
            ))}
          </SidebarMenu>
          {!showOverview && !results.length && (
            <p className="px-2 py-1 text-sm text-muted-foreground" role="status">
              No matching pages.
            </p>
          )}
        </SidebarGroupContent>
      </SidebarGroup>
    </>
  )
}
