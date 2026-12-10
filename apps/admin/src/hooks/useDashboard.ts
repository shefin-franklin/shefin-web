import { useData } from '@shefin/ui'

interface WeeklyActivity {
  newUsers: number
  posts: number
  comments: number
  subscribers: number
  inquiries: number
  emails: number
  events: { _id: string; action: string; createdAt: string }[]
}

export function useDashboard() {
  const totals = useData<Record<string, number>>('/admin/overview')
  const week = useData<WeeklyActivity>('/admin/dashboard')
  return { totals, week }
}
