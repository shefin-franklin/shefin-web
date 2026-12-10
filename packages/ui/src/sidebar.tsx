import { useId, useState, type ReactNode } from 'react'
import { PanelLeft, ChevronDown } from 'lucide-react'
import { useLocation } from 'react-router-dom'

export function Sidebar(props: { label: string; children: ReactNode }) {
  const { pathname } = useLocation()
  return <SidebarPanel key={pathname} {...props} />
}
function SidebarPanel({ label, children }: { label: string; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false)
  const id = useId()
  return (
    <aside className="sidebar" aria-label={label}>
      <div className="railTitle">
        <PanelLeft size={18} aria-hidden="true" />
        {label}
      </div>
      <button
        className="railToggle"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded(!expanded)}
      >
        <PanelLeft size={18} aria-hidden="true" />
        {label}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div id={id} className="railLinks" data-expanded={expanded}>
        {children}
      </div>
    </aside>
  )
}
export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="loadingScreen" role="status">
      <span className="loadingRing" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
