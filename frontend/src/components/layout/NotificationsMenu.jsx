import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { useData } from '../../context/DataContext'
import { timeAgo } from '../../utils/date'

/** Bell icon showing the latest company activity (in-app notifications from the API) */
export default function NotificationsMenu() {
  const { activity, unread, markNotificationsRead } = useData()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function toggle() {
    setOpen((o) => !o)
    // Opening the panel marks everything as read (saved on the server)
    if (!open && unread > 0) markNotificationsRead()
  }

  return (
    <div className="relative" ref={ref}>
      <button onClick={toggle} aria-expanded={open} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700">
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" aria-hidden="true" />}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">Notifications</p>
            <p className="text-xs text-slate-500">Recent activity in your organization.</p>
          </div>
          <ul className="max-h-80 overflow-y-auto py-1">
            {activity.slice(0, 8).map((item) => (
              <li key={item.id} className="px-4 py-2.5 hover:bg-slate-50">
                <p className="text-sm text-slate-700">{item.text}</p>
                <p className="text-xs text-slate-400">{timeAgo(item.createdAt)}</p>
              </li>
            ))}
            {activity.length === 0 && <li className="px-4 py-6 text-center text-sm text-slate-500">You're all caught up.</li>}
          </ul>
          <div className="border-t border-slate-100 p-2 text-center">
            <Link to="/dashboard" onClick={() => setOpen(false)} className="text-sm font-medium text-brand-700 hover:underline">
              View all activity
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
