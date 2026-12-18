import { NavLink } from 'react-router-dom'
import { X } from 'lucide-react'
import Logo from './Logo'
import { navSections } from './navItems'
import { useCurrentUser } from '../../hooks/useLookups'
import { useData } from '../../context/DataContext'
import { classNames } from '../../utils/format'

function NavItem({ item, badge, onNavigate }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      className={({ isActive }) =>
        classNames(
          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        )
      }
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="flex-1">{item.label}</span>
      {badge > 0 && (
        <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[11px] font-semibold text-white">
          {badge}
          <span className="sr-only"> pending</span>
        </span>
      )}
    </NavLink>
  )
}

/** Navigation list shared by the desktop sidebar and the mobile drawer */
function SidebarContent({ onNavigate, onClose }) {
  const { can, company } = useCurrentUser()
  const { leaveRequests, timesheets } = useData()
  // Little counters that make the nav feel alive
  const badges = {
    '/leave': can('approveLeave') ? leaveRequests.filter((l) => l.status === 'pending').length : 0,
    '/timesheets': can('approveTimesheets') ? timesheets.filter((t) => t.status === 'pending' && t.clockOut).length : 0,
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <Logo />
        {onClose && (
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Close navigation">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {navSections.map((section) => (
          <div key={section.title}>
            <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{section.title}</p>
            <div className="space-y-1">
              {section.items
                .filter((item) => !item.permission || can(item.permission))
                .map((item) => (
                  <NavItem key={item.to} item={item} badge={badges[item.to]} onNavigate={onNavigate} />
                ))}
            </div>
          </div>
        ))}
      </nav>
      {company && (
        <div className="border-t border-slate-200 p-4">
          <p className="truncate text-xs font-medium text-slate-700">{company.name}</p>
          <p className="text-xs text-slate-500">
            Company ID <span className="font-mono">{company.code}</span>
          </p>
        </div>
      )}
    </div>
  )
}

export function DesktopSidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">
      <SidebarContent />
    </aside>
  )
}

/** Slide-in drawer for small screens */
export function MobileSidebar({ open, onClose }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} aria-hidden="true" />
      <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-xl">
        <SidebarContent onNavigate={onClose} onClose={onClose} />
      </aside>
    </div>
  )
}
