import type { ReactNode } from 'react'
import { ArrowUpRight, Layers3, LockKeyhole, ShieldCheck } from 'lucide-react'
import { origins } from '@shefin/api-client'
import { Title } from '@shefin/ui'

export function IdentityFrame({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <div className="identity-entry identity-frame">
      <aside className="identity-frame-rail" aria-label="Shefin links">
        <div className="identity-frame-brand">
          <Layers3 size={19} aria-hidden="true" /> Shefin.dev
        </div>
        <a href={origins.portfolio}>
          Portfolio <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        <a href={origins.blog}>
          Journal <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        <a href={origins.portfolio + '/privacy'}>
          <LockKeyhole size={15} aria-hidden="true" /> Privacy
        </a>
      </aside>
      <section className="panel identity-frame-main">
        <ShieldCheck size={21} aria-hidden="true" />
        <Title title={title}>{description}</Title>
        {children}
      </section>
    </div>
  )
}
