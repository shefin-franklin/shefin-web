import { useData } from '@shefin/ui'

import { useState } from 'react'
import type { Entry } from '@shefin/types'

interface WeeklyActivity {
  newUsers: number
  posts: number
  comments: number
  subscribers: number
  inquiries: number
  emails: number
  events: { _id: string; action: string; createdAt: string }[]
}

/** Keep overview queries independent so one failed request does not hide other data. */
export function useDashboard() {
  const totals = useData<Record<string, number>>('/admin/overview')
  const week = useData<WeeklyActivity>('/admin/dashboard')
  const [days, setDays] = useState(30)
  const traffic = useData<{ _id: string; views: number }[]>(
    '/admin/analytics?dimension=views&days=' + days,
  )
  const posts = useData<Entry[]>('/admin/content/posts?page=1&q=')
  return { totals, week, traffic, posts, days, setDays }
}
