export type Site = 'portfolio' | 'blog' | 'auth' | 'admin'
export interface Entry {
  _id: string
  __v?: number
  kind: string
  title: string
  slug: string
  summary: string
  body: string
  bodyFormat?: 'markdown' | 'html'
  status: string
  publishAt: string
  createdAt: string
  updatedAt: string
  tags: string[]
  category: string
  series: string
  author: string
  featured: boolean
  cover: string
  alt: string
  views: number
  order: number
  fields: Record<string, string>
  commentsEnabled: boolean
}
export interface Identity {
  id: string
  email: string
  name: string
  role: string
  mfaEnabled?: boolean
  mfa: boolean
  username?: string
  newsletter?: boolean
}
export interface Inquiry {
  __v: number
  category?: string
  notes?: string
  _id: string
  name: string
  email: string
  subject: string
  message: string
  status: string
  createdAt: string
}
