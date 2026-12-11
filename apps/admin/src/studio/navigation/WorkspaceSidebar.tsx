// Adapted from Studio Admin's app-sidebar and nav-user. See third_party/studio-admin/LICENSE.
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Avatar, DropdownMenu } from 'radix-ui'
import {
  ChevronRight,
  CircleUser,
  EllipsisVertical,
  Layers3,
  Monitor,
  ShieldCheck,
  X,
} from 'lucide-react'
import { origins } from '@shefin/api-client'
import type { Identity } from '@shefin/types'
import { Button } from '../ui/button'
import { TooltipProvider } from '../ui/tooltip'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '../ui/sidebar'
import { WorkspaceNav, sidebarPopup, sidebarPopupItem } from './WorkspaceNav'

type SidebarUser = Pick<Identity, 'name' | 'email'>

// Account, security, and session settings are handled by the separate auth app.
function WorkspaceAccount({ user }: { user: SidebarUser }) {
  const { isMobile, state } = useSidebar()
  const iconRail = !isMobile && state === 'collapsed'
  const name = user.name || 'Administrator'
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase()

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent"
              tooltip="Account settings"
              aria-label="Account settings"
            >
              <Avatar.Root
                className="grid size-8 shrink-0 place-items-center rounded-lg bg-sidebar-accent text-xs font-medium"
                aria-hidden="true"
              >
                <Avatar.Fallback>{initials}</Avatar.Fallback>
              </Avatar.Root>
              <div className="grid min-w-0 flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate font-medium" title={name}>
                  {name}
                </span>
                <span className="truncate text-xs text-muted-foreground" title={user.email}>
                  {user.email}
                </span>
              </div>
              <EllipsisVertical
                className="ml-auto group-data-[collapsible=icon]:hidden"
                aria-hidden="true"
              />
            </SidebarMenuButton>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              className={sidebarPopup + ' studio-account-popup'}
              side={iconRail ? 'right' : 'top'}
              align={iconRail ? 'end' : 'start'}
              data-align-trigger={iconRail ? undefined : ''}
              sideOffset={8}
              collisionPadding={8}
            >
              <DropdownMenu.Label className="studio-account-popup-heading">
                <span className="studio-account-popup-avatar" aria-hidden="true">
                  {initials}
                </span>
                <span className="studio-account-popup-identity">
                  <strong>{name}</strong>
                  <span className="studio-account-popup-description">{user.email}</span>
                </span>
              </DropdownMenu.Label>
              <DropdownMenu.Group className="studio-account-popup-links">
                {[
                  {
                    label: 'Account',
                    description: 'Profile and preferences',
                    path: '/account',
                    Icon: CircleUser,
                  },
                  {
                    label: 'Account security',
                    description: 'Password and authenticator',
                    path: '/account/security',
                    Icon: ShieldCheck,
                  },
                  {
                    label: 'Active sessions',
                    description: 'Manage signed-in devices',
                    path: '/account/sessions',
                    Icon: Monitor,
                  },
                ].map(({ label, description, path, Icon }) => (
                  <DropdownMenu.Item
                    key={path}
                    asChild
                    className={sidebarPopupItem + ' studio-account-popup-item'}
                  >
                    <a href={origins.auth + path} aria-label={label}>
                      <span className="studio-account-popup-icon" aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <span className="studio-account-popup-copy">
                        <strong>{label}</strong>
                        <span className="studio-account-popup-description">{description}</span>
                      </span>
                      <ChevronRight
                        className="studio-account-popup-chevron"
                        size={14}
                        aria-hidden="true"
                      />
                    </a>
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Group>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

export function WorkspaceSidebar({ user }: { user: SidebarUser }) {
  const { isMobile, setOpenMobile } = useSidebar()
  const { key } = useLocation()
  // Close the drawer after route changes, including changes to search parameters.
  useEffect(() => setOpenMobile(false), [key, setOpenMobile])

  return (
    // The icon rail keeps its labels available as tooltips.
    <TooltipProvider>
      <Sidebar variant="sidebar" collapsible="icon">
        <aside
          aria-label="Workspace navigation"
          className="studio-navigation flex size-full min-h-0 flex-col"
        >
          <SidebarHeader className="shrink-0 flex-row items-center">
            <SidebarMenu className="min-w-0">
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Shefin Studio">
                  <Link to="/" aria-label="Shefin Studio">
                    <Layers3 aria-hidden="true" />
                    <span className="text-base font-semibold">Shefin Studio</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            {isMobile && (
              <Button
                variant="ghost"
                size="icon-sm"
                className="shrink-0"
                aria-label="Close workspace navigation"
                onClick={() => setOpenMobile(false)}
              >
                <X aria-hidden="true" />
              </Button>
            )}
          </SidebarHeader>
          <SidebarContent>
            <WorkspaceNav />
          </SidebarContent>
          <SidebarFooter className="shrink-0">
            <WorkspaceAccount user={user} />
          </SidebarFooter>
        </aside>
      </Sidebar>
    </TooltipProvider>
  )
}
