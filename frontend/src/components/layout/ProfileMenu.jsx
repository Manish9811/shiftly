import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, Settings, User } from 'lucide-react'
import { Avatar } from '../ui'
import { useAuth } from '../../context/AuthContext'
import { useCurrentUser } from '../../hooks/useLookups'
import { accessLabel } from '../../constants'

/** Avatar button with a dropdown (profile, settings, sign out) */
export default function ProfileMenu() {
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)
  const { session, logout } = useAuth()
  const { employee, accessLevel } = useCurrentUser()
  const navigate = useNavigate()

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!open) return
    const onClick = (e) => !menuRef.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const itemClass = 'flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100'

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-lg p-1 hover:bg-slate-100"
      >
        <Avatar name={session?.name} size="sm" />
        <span className="hidden text-left md:block">
          <span className="block text-sm font-medium leading-tight text-slate-800">{session?.name}</span>
          <span className="block text-xs leading-tight text-slate-500">{accessLabel(accessLevel)}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-slate-400 md:block" aria-hidden="true" />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
          <div className="border-b border-slate-100 px-3 py-2">
            <p className="truncate text-sm font-medium text-slate-900">{session?.name}</p>
            <p className="truncate text-xs text-slate-500">{session?.email}</p>
          </div>
          <div className="py-1">
            {employee && (
              <Link role="menuitem" to={`/people/${employee.id}`} className={itemClass} onClick={() => setOpen(false)}>
                <User className="h-4 w-4" aria-hidden="true" /> My profile
              </Link>
            )}
            <Link role="menuitem" to="/settings" className={itemClass} onClick={() => setOpen(false)}>
              <Settings className="h-4 w-4" aria-hidden="true" /> Settings
            </Link>
          </div>
          <div className="border-t border-slate-100 pt-1">
            <button
              role="menuitem"
              className={`${itemClass} text-red-600`}
              onClick={async () => {
                setOpen(false)
                await logout()
                navigate('/login')
              }}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
