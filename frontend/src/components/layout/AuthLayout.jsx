import { CalendarCheck2, Clock, Palmtree } from 'lucide-react'
import Logo from './Logo'

const highlights = [
  { icon: CalendarCheck2, text: 'Build and publish rosters in minutes' },
  { icon: Clock, text: 'Track attendance and approve timesheets' },
  { icon: Palmtree, text: 'Manage leave without the paperwork' },
]

/** Split-screen wrapper for sign in / sign up / OTP pages */
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-[45%] flex-col justify-between bg-gradient-to-br from-brand-700 to-brand-900 p-10 text-white lg:flex">
        <Logo light />
        <div>
          <h2 className="text-3xl font-bold leading-tight">Workforce management for shift-based teams.</h2>
          <ul className="mt-8 space-y-4">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-brand-100">
                <span className="rounded-lg bg-white/10 p-2"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-brand-200">Scheduling, time clock, leave and team communication in one place.</p>
      </div>
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  )
}
