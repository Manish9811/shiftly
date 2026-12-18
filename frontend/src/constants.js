// App-wide constants (not data — real records always come from the API)

export const ACCESS_LEVELS = [
  { value: 'ADMIN', label: 'Admin' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'EMPLOYEE', label: 'Employee' },
]

/** 'MANAGER' -> 'Manager' */
export const accessLabel = (level) => ACCESS_LEVELS.find((l) => l.value === level)?.label || level || '—'

export const LEAVE_TYPES = ['Annual', 'Sick', 'Personal', 'Unpaid']

// Every time zone the browser knows about, for location and organization settings
export const TIME_ZONES = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['UTC']

export const timeZoneOptions = (current) =>
  [...new Set([...(current ? [current] : []), ...TIME_ZONES])].map((tz) => ({ value: tz, label: tz.replace(/_/g, ' ') }))

// Optional demo login (only when the server has been seeded with `npm run db:seed`)
export const DEMO_ENABLED = import.meta.env.VITE_ENABLE_DEMO === 'true'
export const DEMO_ACCOUNT = { email: 'demo@shiftly.app', password: 'demo1234' }
