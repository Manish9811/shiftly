import { NavLink } from 'react-router-dom'
import { MoreHorizontal } from 'lucide-react'
import { mobileTabs } from './navItems'
import { classNames } from '../../utils/format'

/** Bottom tab bar on phones for the most-used screens */
export default function MobileTabBar({ onOpenMenu }) {
  const tabClass = (isActive) =>
    classNames('flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium', isActive ? 'text-brand-700' : 'text-slate-500')
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white lg:hidden">
      {mobileTabs.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} className={({ isActive }) => tabClass(isActive)}>
          <Icon className="h-5 w-5" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
      <button onClick={onOpenMenu} className={tabClass(false)}>
        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
        More
      </button>
    </nav>
  )
}
