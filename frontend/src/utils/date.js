// Small date helpers so we don't need a date library.
// Dates are stored as 'YYYY-MM-DD' strings and times as 'HH:MM' strings.

const pad = (n) => String(n).padStart(2, '0')

/** Date object -> 'YYYY-MM-DD' (local time) */
export function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 'YYYY-MM-DD' -> Date at local midnight (avoids UTC off-by-one bugs) */
export function parseISODate(str) {
  const [y, m, d] = str.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayISO() {
  return toISODate(new Date())
}

export function addDays(isoDate, days) {
  const d = parseISODate(isoDate)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

/** Monday of the week containing the given date */
export function startOfWeek(isoDate) {
  const d = parseISODate(isoDate)
  const day = d.getDay() // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return toISODate(d)
}

/** Array of 7 ISO dates starting from the given Monday */
export function weekDays(mondayISO) {
  return Array.from({ length: 7 }, (_, i) => addDays(mondayISO, i))
}

/** Inclusive list of ISO dates between two dates */
export function dateRange(fromISO, toISO) {
  const out = []
  let cur = fromISO
  while (cur <= toISO && out.length < 400) {
    out.push(cur)
    cur = addDays(cur, 1)
  }
  return out
}

export function isWeekend(isoDate) {
  const day = parseISODate(isoDate).getDay()
  return day === 0 || day === 6
}

/** Count Monday–Friday days in an inclusive range (used for leave) */
export function businessDaysBetween(fromISO, toISO) {
  if (!fromISO || !toISO || toISO < fromISO) return 0
  return dateRange(fromISO, toISO).filter((d) => !isWeekend(d)).length
}

export function formatDate(isoDate, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!isoDate) return '—'
  return parseISODate(isoDate).toLocaleDateString('en-US', options)
}

export function formatDayShort(isoDate) {
  return parseISODate(isoDate).toLocaleDateString('en-US', { weekday: 'short' })
}

export function formatDayLong(isoDate) {
  return parseISODate(isoDate).toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })
}

/** 'HH:MM' -> minutes since midnight */
export function timeToMinutes(time) {
  if (!time) return 0
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export function minutesToTime(mins) {
  const m = ((mins % 1440) + 1440) % 1440
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}

/** '13:30' -> '1:30 PM' */
export function formatTime(time) {
  if (!time) return '—'
  const [h, m] = time.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return m === 0 ? `${hour} ${suffix}` : `${hour}:${pad(m)} ${suffix}`
}

/** Shift length in minutes. Handles overnight shifts (end earlier than start). */
export function durationMinutes(start, end) {
  let diff = timeToMinutes(end) - timeToMinutes(start)
  if (diff <= 0) diff += 24 * 60
  return diff
}

/** Paid hours = duration minus unpaid break */
export function paidHours(start, end, breakMinutes = 0) {
  return Math.max(0, (durationMinutes(start, end) - breakMinutes) / 60)
}

export function nowTime() {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Friendly relative time for activity feeds: '5 min ago', '2 days ago' */
export function timeAgo(isoDateTime) {
  const seconds = Math.round((Date.now() - new Date(isoDateTime).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hr${hours > 1 ? 's' : ''} ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`
  return new Date(isoDateTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** Milliseconds -> 'H:MM:SS' for running timers */
export function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${h}:${pad(m)}:${pad(s)}`
}
