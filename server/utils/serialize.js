// ---------------------------------------------------------------------------
// Turn database rows into the JSON shapes the React app expects.
// Keeping this in one place means models can change without breaking the UI,
// and private columns (password hashes, tokens) can never leak by accident.
// ---------------------------------------------------------------------------
import { shortTime } from './time.js'

const num = (value) => (value === null || value === undefined ? null : Number(value))

export function serializeCompany(c) {
  return { id: c.id, code: c.code, name: c.name, industry: c.industry, timezone: c.timezone, weekStart: c.weekStart, currency: c.currency, isDemo: c.isDemo }
}

export const serializeLocation = (l) => ({ id: l.id, name: l.name, address: l.address, phone: l.phone, timezone: l.timezone })

export const serializeTeam = (t) => ({ id: t.id, name: t.name, locationId: t.locationId, color: t.color })

export const serializeRole = (r) => ({ id: r.id, name: r.name, hourlyRate: num(r.hourlyRate) })

/**
 * `full` = include pay rate and emergency contact. Only people who manage staff
 * (or the employee themselves) get the full record.
 */
export function serializeEmployee(e, { full = false } = {}) {
  const data = {
    id: e.id,
    firstName: e.firstName,
    lastName: e.lastName,
    email: e.email,
    phone: e.phone,
    roleId: e.jobRoleId,
    locationId: e.locationId,
    teamId: e.teamId,
    accessLevel: e.accessLevel,
    employmentType: e.employmentType,
    status: e.status,
    startDate: e.startDate,
    hasLogin: Boolean(e.userId),
  }
  if (full) {
    data.hourlyRate = num(e.hourlyRate)
    data.emergencyContact = e.emergencyContact
  }
  return data
}

export function serializeShift(s) {
  return {
    id: s.id,
    employeeId: s.employeeId,
    locationId: s.locationId,
    teamId: s.teamId,
    roleId: s.jobRoleId,
    date: s.date,
    start: shortTime(s.start),
    end: shortTime(s.end),
    breakMinutes: s.breakMinutes,
    notes: s.notes,
    published: s.published,
  }
}

export function serializeTimesheet(t) {
  return {
    id: t.id,
    employeeId: t.employeeId,
    shiftId: t.shiftId,
    locationId: t.locationId,
    date: t.date,
    clockIn: shortTime(t.clockIn),
    clockOut: shortTime(t.clockOut),
    clockInAt: t.clockInAt,
    breaks: (t.breaks || []).map((b) => ({ start: b.start, end: b.end ?? null, startedAt: b.startedAt, endedAt: b.endedAt })),
    status: t.status,
    notes: t.notes,
    history: t.history || [],
    createdAt: t.createdAt,
  }
}

/** `redact` hides the reason and manager note (used when employees view colleagues' leave) */
export function serializeLeave(l, { redact = false } = {}) {
  return {
    id: l.id,
    employeeId: l.employeeId,
    type: l.type,
    startDate: l.startDate,
    endDate: l.endDate,
    reason: redact ? '' : l.reason,
    status: l.status,
    managerNote: redact ? null : l.managerNote,
    reviewedBy: l.reviewedById,
    createdAt: l.createdAt,
  }
}

export function serializeTask(t) {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    assigneeId: t.assigneeId,
    locationId: t.locationId,
    dueDate: t.dueDate,
    status: t.status,
    priority: t.priority,
    createdById: t.createdById,
    createdAt: t.createdAt,
  }
}

export function serializePost(p) {
  return {
    id: p.id,
    authorId: p.authorId,
    locationId: p.locationId,
    body: p.body,
    pinned: p.pinned,
    createdAt: p.createdAt,
    likes: (p.likes || []).map((l) => l.employeeId),
    comments: (p.comments || [])
      .map((c) => ({ id: c.id, authorId: c.authorId, body: c.body, createdAt: c.createdAt }))
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
  }
}

export const serializeActivity = (a) => ({ id: a.id, type: a.type, text: a.text, actorId: a.actorId, createdAt: a.createdAt })
