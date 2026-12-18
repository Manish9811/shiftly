import { LayoutDashboard, CalendarDays, Clock, ClipboardCheck, Palmtree, ListChecks, MessagesSquare, Users, MapPin, BarChart3, Settings } from 'lucide-react'

// Single source of truth for sidebar + mobile navigation
export const navSections = [
  {
    title: 'Overview',
    items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Workforce',
    items: [
      { to: '/schedule', label: 'Schedule', icon: CalendarDays },
      { to: '/time-clock', label: 'Time Clock', icon: Clock },
      { to: '/timesheets', label: 'Timesheets', icon: ClipboardCheck },
      { to: '/leave', label: 'Leave', icon: Palmtree },
    ],
  },
  {
    title: 'Team',
    items: [
      { to: '/tasks', label: 'Tasks', icon: ListChecks },
      { to: '/newsfeed', label: 'Newsfeed', icon: MessagesSquare },
      { to: '/people', label: 'People', icon: Users },
      { to: '/locations', label: 'Locations & Teams', icon: MapPin },
    ],
  },
  {
    title: 'Insights',
    items: [
      { to: '/reports', label: 'Reports', icon: BarChart3, permission: 'viewReports' },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
]

// Shortcuts shown in the bottom bar on phones
export const mobileTabs = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/schedule', label: 'Schedule', icon: CalendarDays },
  { to: '/time-clock', label: 'Clock', icon: Clock },
  { to: '/leave', label: 'Leave', icon: Palmtree },
]
