// ---------------------------------------------------------------------------
// Date & time helpers (no library needed)
// Dates are 'YYYY-MM-DD' strings and times are 'HH:MM' strings, matching the frontend.
// ---------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0')

/** 'YYYY-MM-DD' -> Date at UTC midnight (so adding days never hits DST problems) */
function toUTCDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function fromUTCDate(date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

export function addDays(iso, days) {
  const d = toUTCDate(iso)
  d.setUTCDate(d.getUTCDate() + days)
  return fromUTCDate(d)
}

/** Monday of the week containing the date */
export function startOfWeek(iso) {
  const d = toUTCDate(iso)
  const day = d.getUTCDay() // 0 = Sunday
  d.setUTCDate(d.getUTCDate() + (day === 0 ? -6 : 1 - day))
  return fromUTCDate(d)
}

export function dateRange(from, to) {
  const out = []
  let cur = from
  while (cur <= to && out.length < 1000) {
    out.push(cur)
    cur = addDays(cur, 1)
  }
  return out
}

export function isWeekend(iso) {
  const day = toUTCDate(iso).getUTCDay()
  return day === 0 || day === 6
}

/** Monday–Friday days in an inclusive range */
export function businessDaysBetween(from, to) {
  if (!from || !to || to < from) return 0
  return dateRange(from, to).filter((d) => !isWeekend(d)).length
}

export function timeToMinutes(time) {
  if (!time) return 0
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export function minutesToTime(mins) {
  const m = ((mins % 1440) + 1440) % 1440
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}

/** Minutes between two times; an end before the start means the shift runs past midnight */
export function durationMinutes(start, end) {
  let diff = timeToMinutes(end) - timeToMinutes(start)
  if (diff <= 0) diff += 1440
  return diff
}

export function paidHours(start, end, breakMinutes = 0) {
  return Math.max(0, (durationMinutes(start, end) - breakMinutes) / 60)
}

/** Current date and time in a time zone, e.g. { date: '2026-12-18', time: '09:41' } */
export function nowInZone(timeZone, at = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at)
  const get = (type) => parts.find((p) => p.type === type).value
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` }
}

export function isValidTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return true
  } catch {
    return false
  }
}

/** Postgres TIME columns come back as 'HH:MM:SS' — the app only uses 'HH:MM' */
export function shortTime(value) {
  return value ? String(value).slice(0, 5) : null
}
