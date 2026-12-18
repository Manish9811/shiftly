import { Menu } from 'lucide-react'
import { Link } from 'react-router-dom'
import ProfileMenu from './ProfileMenu'
import NotificationsMenu from './NotificationsMenu'
import Logo from './Logo'
import { useData } from '../../context/DataContext'
import { useAuth } from '../../context/AuthContext'
import { formatDayLong, todayISO } from '../../utils/date'

export default function Topbar({ onOpenMenu }) {
  const { settings } = useData()
  const { me } = useAuth()
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
      <button onClick={onOpenMenu} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open navigation">
        <Menu className="h-5 w-5" />
      </button>
      <Link to="/dashboard" className="rounded-lg lg:hidden" aria-label="Shiftly home">
        <Logo />
      </Link>
      <div className="hidden min-w-0 flex-1 lg:block">
        <p className="truncate text-sm font-semibold text-slate-800">{settings?.organization.name || me?.company.name}</p>
        <p className="text-xs text-slate-500">{formatDayLong(todayISO())}</p>
      </div>
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {me?.company.isDemo && <span className="hidden rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 sm:inline">Demo company</span>}
        <NotificationsMenu />
        <ProfileMenu />
      </div>
    </header>
  )
}
