// ---------------------------------------------------------------------------
// Demo company seeder
// ---------------------------------------------------------------------------
// Creates "Bluebird Hospitality Group" with locations, people, three weeks of
// shifts, timesheets, leave, tasks and newsfeed posts — all as real database
// rows. Dates are relative to *today* in the company's time zone.
// Used by `npm run db:seed` and by Settings → Demo → Reset demo data.
// ---------------------------------------------------------------------------
import crypto from 'node:crypto'
import bcrypt from 'bcrypt'
import { Op } from 'sequelize'
import {
  Activity, Company, Employee, JobRole, LeaveRequest, Location, Post, PostComment, PostLike, Shift, Task, Team, Timesheet, User,
} from '../models/index.js'
import { DEFAULT_PERMISSIONS } from '../utils/permissions.js'
import { DEFAULT_LEAVE_ENTITLEMENTS } from '../utils/workforce.js'
import { addDays, minutesToTime, nowInZone, startOfWeek, timeToMinutes } from '../utils/time.js'

export const DEMO_COMPANY_CODE = 'SHF-DEMO01'
// People who can sign in to the demo (all share the demo password)
export const DEMO_LOGINS = [
  { key: 'e1', email: 'demo@shiftly.app' }, // Admin
  { key: 'e2', email: 'priya.shah@bluebird.example' }, // Manager
  { key: 'e3', email: 'marcus.lee@bluebird.example' }, // Employee
]

/** Deterministic pseudo-random numbers so every reset looks the same */
function createRandom(seed = 42) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return (value - 1) / 2147483646
  }
}

const locations = [
  ['loc1', 'Downtown Café', '120 Market St, San Francisco, CA', '(415) 555-0141'],
  ['loc2', 'Harbourside Bistro', '8 Pier Ave, Oakland, CA', '(510) 555-0178'],
  ['loc3', 'Westfield Store', '865 Westfield Mall, San Jose, CA', '(408) 555-0102'],
]
const teams = [
  ['t1', 'Coffee Bar', 'loc1', 'amber'], ['t2', 'Café Kitchen', 'loc1', 'rose'], ['t3', 'Dining Floor', 'loc2', 'sky'],
  ['t4', 'Bistro Kitchen', 'loc2', 'emerald'], ['t5', 'Bar', 'loc2', 'violet'], ['t6', 'Sales Floor', 'loc3', 'indigo'], ['t7', 'Stockroom', 'loc3', 'teal'],
]
const roles = [
  ['r1', 'Manager', 38], ['r2', 'Supervisor', 30], ['r3', 'Barista', 21], ['r4', 'Chef', 29], ['r5', 'Kitchen Hand', 19],
  ['r6', 'Server', 20], ['r7', 'Bartender', 23], ['r8', 'Sales Associate', 20], ['r9', 'Stock Associate', 19],
]
// [first, last, role, location, team, access level, employment type, status]
const people = [
  ['Alex', 'Morgan', 'r1', 'loc1', 't1', 'ADMIN', 'Full-time'], ['Priya', 'Shah', 'r2', 'loc1', 't1', 'MANAGER', 'Full-time'],
  ['Marcus', 'Lee', 'r3', 'loc1', 't1', 'EMPLOYEE', 'Part-time'], ['Sofia', 'Garcia', 'r3', 'loc1', 't1', 'EMPLOYEE', 'Casual'],
  ['Daniel', 'Okafor', 'r4', 'loc1', 't2', 'EMPLOYEE', 'Full-time'], ['Emma', 'Wilson', 'r5', 'loc1', 't2', 'EMPLOYEE', 'Casual'],
  ['James', 'Chen', 'r1', 'loc2', 't3', 'MANAGER', 'Full-time'], ['Olivia', 'Brown', 'r6', 'loc2', 't3', 'EMPLOYEE', 'Part-time'],
  ['Noah', 'Patel', 'r6', 'loc2', 't3', 'EMPLOYEE', 'Casual'], ['Ava', 'Martinez', 'r4', 'loc2', 't4', 'EMPLOYEE', 'Full-time'],
  ['Liam', 'Nguyen', 'r5', 'loc2', 't4', 'EMPLOYEE', 'Part-time'], ['Mia', 'Johnson', 'r7', 'loc2', 't5', 'EMPLOYEE', 'Part-time'],
  ['Ethan', 'Davis', 'r7', 'loc2', 't5', 'EMPLOYEE', 'Casual'], ['Grace', 'Kim', 'r2', 'loc3', 't6', 'MANAGER', 'Full-time'],
  ['Lucas', 'Rossi', 'r8', 'loc3', 't6', 'EMPLOYEE', 'Part-time'], ['Chloe', 'Taylor', 'r8', 'loc3', 't6', 'EMPLOYEE', 'Casual'],
  ['Henry', 'Adams', 'r9', 'loc3', 't7', 'EMPLOYEE', 'Full-time'], ['Zoe', 'Clark', 'r9', 'loc3', 't7', 'EMPLOYEE', 'Casual', 'inactive'],
]
const shiftTemplates = {
  r1: [['08:00', '16:30'], ['11:00', '19:30']], r2: [['07:00', '15:30'], ['12:00', '20:30']], r3: [['06:30', '14:30'], ['09:00', '15:00']],
  r4: [['10:00', '18:30'], ['14:00', '22:30']], r5: [['09:00', '15:00'], ['16:00', '22:00']], r6: [['11:00', '17:00'], ['17:00', '23:00']],
  r7: [['16:00', '23:30'], ['18:00', '00:30']], r8: [['09:30', '17:30'], ['12:00', '20:00']], r9: [['07:00', '13:00'], ['13:00', '19:00']],
}

/** Creates (or finds) the demo company itself */
export async function findOrCreateDemoCompany(transaction, timezone) {
  const [company, created] = await Company.findOrCreate({
    where: { code: DEMO_COMPANY_CODE },
    defaults: {
      code: DEMO_COMPANY_CODE,
      name: 'Bluebird Hospitality Group',
      industry: 'Hospitality',
      timezone,
      isDemo: true,
      permissions: DEFAULT_PERMISSIONS,
      leaveEntitlements: DEFAULT_LEAVE_ENTITLEMENTS,
    },
    transaction,
  })
  return { company, created }
}

/** Removes every record of a company except the company row and the demo logins */
export async function clearCompanyData(companyId, transaction) {
  const where = { companyId }
  for (const Model of [Activity, PostLike, PostComment, Post, Task, LeaveRequest, Timesheet, Shift]) {
    await Model.destroy({ where, transaction })
  }
  await Employee.destroy({ where, transaction })
  await User.destroy({ where: { companyId, email: { [Op.notIn]: DEMO_LOGINS.map((l) => l.email) } }, transaction })
  for (const Model of [Team, JobRole, Location]) await Model.destroy({ where, transaction })
}

/** Fills a company with the demo data. Existing demo users are re-linked so sessions stay valid. */
export async function seedCompanyData(company, transaction, { password = 'demo1234' } = {}) {
  const companyId = company.id
  const random = createRandom(7)
  const pick = (arr) => arr[Math.floor(random() * arr.length)]
  const { date: today, time: nowHHMM } = nowInZone(company.timezone)
  const now = timeToMinutes(nowHHMM)
  const monday = startOfWeek(today)
  const id = {} // seed key ("e1", "loc2"...) → real UUID
  const newId = (key) => (id[key] = crypto.randomUUID())
  const hoursAgo = (h) => new Date(Date.now() - h * 36e5)

  // ---- Organisation
  await Location.bulkCreate(locations.map(([key, name, address, phone]) => ({ id: newId(key), companyId, name, address, phone, timezone: company.timezone })), { transaction })
  await Team.bulkCreate(teams.map(([key, name, loc, color]) => ({ id: newId(key), companyId, name, locationId: id[loc], color })), { transaction })
  await JobRole.bulkCreate(roles.map(([key, name, hourlyRate]) => ({ id: newId(key), companyId, name, hourlyRate })), { transaction })
  const roleRate = Object.fromEntries(roles.map(([key, , rate]) => [key, rate]))

  // ---- Login accounts for the demo people (reuse existing rows so the current session survives a reset)
  const passwordHash = await bcrypt.hash(password, 12)
  const userIds = {}
  for (const login of DEMO_LOGINS) {
    const [user] = await User.findOrCreate({ where: { email: login.email }, defaults: { companyId, email: login.email, passwordHash, isVerified: true, emailVerifiedAt: new Date() }, transaction })
    if (user.companyId !== companyId) throw new Error(`${login.email} already belongs to another company — can’t seed the demo.`)
    userIds[login.key] = user.id
  }

  // ---- Employees
  const employees = people.map(([firstName, lastName, roleKey, locKey, teamKey, accessLevel, employmentType, status], i) => {
    const key = `e${i + 1}`
    return {
      id: newId(key),
      key,
      companyId,
      userId: userIds[key] || null,
      firstName,
      lastName,
      email: DEMO_LOGINS.find((l) => l.key === key)?.email || `${firstName}.${lastName}`.toLowerCase() + '@bluebird.example',
      phone: `(555) 01${String(10 + i).padStart(2, '0')}-${String(2000 + i * 37).slice(0, 4)}`,
      jobRoleId: id[roleKey],
      roleKey,
      locationId: id[locKey],
      teamId: id[teamKey],
      accessLevel,
      employmentType,
      hourlyRate: roleRate[roleKey],
      status: status || 'active',
      startDate: `${2021 + (i % 4)}-${String(((i * 3) % 12) + 1).padStart(2, '0')}-${String(1 + ((i * 5) % 27)).padStart(2, '0')}`,
      emergencyContact: `${['Sam', 'Jordan', 'Taylor', 'Casey'][i % 4]} ${lastName} · (555) 01${String(50 + i)}-1100`,
    }
  })
  await Employee.bulkCreate(employees, { transaction })

  // ---- Leave requests (first, so shifts skip approved leave days)
  const leaveSeed = [
    ['e4', 'Annual', 2, 3, 'Family visit', 'approved'], ['e8', 'Sick', -3, -3, 'Flu', 'approved'], ['e11', 'Annual', 9, 11, 'Long weekend trip', 'pending'],
    ['e15', 'Personal', 8, 8, 'Moving apartments', 'pending'], ['e1', 'Annual', -40, -36, 'Vacation', 'approved'], ['e1', 'Sick', -20, -20, 'Dentist appointment', 'approved'],
    ['e12', 'Unpaid', 14, 18, 'Study block for exams', 'pending'], ['e3', 'Annual', -10, -9, 'Wedding', 'declined', 'Weekend already short-staffed'], ['e1', 'Personal', 16, 16, 'Car service', 'pending'],
  ]
  const leave = leaveSeed.map(([emp, type, s, e, reason, status, managerNote], i) => ({
    companyId, employeeId: id[emp], type, startDate: addDays(monday, s), endDate: addDays(monday, e), reason, status, managerNote: managerNote || null,
    reviewedById: status === 'pending' ? null : id.e2, createdAt: hoursAgo((i + 1) * 20),
  }))
  await LeaveRequest.bulkCreate(leave, { transaction })
  const onLeave = (employeeId, date) => leave.some((l) => l.status === 'approved' && l.employeeId === employeeId && date >= l.startDate && date <= l.endDate)

  // ---- Shifts: last week, this week (published) and next week (Harbourside still a draft)
  const shifts = []
  const firstDay = addDays(monday, -7)
  for (let dayIndex = 0; dayIndex < 21; dayIndex++) {
    const date = addDays(firstDay, dayIndex)
    employees.filter((e) => e.status === 'active').forEach((emp, empIndex) => {
      const daysOff = [(empIndex * 2) % 7, (empIndex * 2 + 3) % 7]
      if (daysOff.includes(dayIndex % 7) || onLeave(emp.id, date)) return
      const [start, end] = pick(shiftTemplates[emp.roleKey])
      shifts.push({
        id: crypto.randomUUID(), companyId, employeeId: emp.id, date, start, end, breakMinutes: 30, locationId: emp.locationId, teamId: emp.teamId, jobRoleId: emp.jobRoleId,
        notes: '', published: !(dayIndex >= 14 && emp.locationId === id.loc2), createdById: id.e1,
      })
    })
  }
  const openShifts = [[0, '17:00', '23:00', 'loc2', 't3', 'r6'], [1, '06:30', '14:30', 'loc1', 't1', 'r3'], [3, '12:00', '20:00', 'loc3', 't6', 'r8'], [5, '16:00', '23:30', 'loc2', 't5', 'r7'], [9, '09:00', '15:00', 'loc1', 't2', 'r5']]
  openShifts.forEach(([offset, start, end, loc, team, role]) => {
    shifts.push({ id: crypto.randomUUID(), companyId, employeeId: null, date: addDays(today, offset), start, end, breakMinutes: 30, locationId: id[loc], teamId: id[team], jobRoleId: id[role], notes: 'Open shift — needs cover', published: true, createdById: id.e1 })
  })
  await Shift.bulkCreate(shifts, { transaction })

  // ---- Timesheets for shifts that already happened (or started today)
  const timesheets = []
  shifts.filter((s) => s.employeeId && s.date <= today).forEach((shift, i) => {
    const startMins = timeToMinutes(shift.start)
    const isToday = shift.date === today
    // The demo admin starts with a clean slate today so the Time Clock can be tried
    if (isToday && (shift.employeeId === id.e1 || startMins > now)) return
    const lateBy = Math.floor(random() * 14) - 4
    const clockInMins = startMins + lateBy
    const endMins = startMins + ((timeToMinutes(shift.end) - startMins + 1440) % 1440)
    const stillWorking = isToday && endMins > now
    const clockOut = stillWorking ? null : minutesToTime(endMins + Math.floor(random() * 12) - 3)
    const breakStart = startMins + Math.floor((endMins - startMins) / 2)
    let breaks = [{ start: minutesToTime(breakStart), end: minutesToTime(breakStart + 30) }]
    if (stillWorking && breakStart > now) breaks = []
    else if (stillWorking && breakStart + 30 > now) breaks = [{ start: minutesToTime(breakStart), end: null, startedAt: new Date(Date.now() - (now - breakStart) * 60000).toISOString() }]
    const isLastWeek = shift.date < monday
    let status = isLastWeek ? 'approved' : 'pending'
    if (isLastWeek && i % 29 === 0) status = 'rejected'
    timesheets.push({
      companyId, employeeId: shift.employeeId, shiftId: shift.id, date: shift.date, locationId: shift.locationId,
      clockIn: minutesToTime(clockInMins), clockOut, clockInAt: stillWorking ? new Date(Date.now() - (now - clockInMins) * 60000) : null,
      breaks, status, notes: lateBy > 6 ? 'Traffic delay' : '', history: [], reviewedById: status === 'pending' ? null : id.e2,
    })
  })
  await Timesheet.bulkCreate(timesheets, { transaction })

  // ---- Tasks
  const taskSeed = [
    ['Restock coffee beans and milk', 'Check walk-in fridge and order from supplier if under par levels.', 'e3', 0, 'todo', 'High', 'loc1'],
    ['Deep clean espresso machine', 'Backflush groups and soak portafilters.', 'e4', 1, 'in_progress', 'Medium', 'loc1'],
    ['Update winter menu boards', 'New seasonal drinks start Monday.', 'e2', 3, 'todo', 'Low', 'loc1'],
    ['Food safety temperature log', 'Record fridge and freezer temps morning and evening.', 'e5', 0, 'done', 'High', 'loc1'],
    ['Train new server on POS', 'Walk Noah through table transfers and split bills.', 'e7', 2, 'in_progress', 'Medium', 'loc2'],
    ['Inventory count — bar', 'Full count of spirits and kegs before the weekly order.', 'e12', -1, 'todo', 'High', 'loc2'],
    ['Fix wobbly table 12', 'Maintenance request logged; add felt pads in the meantime.', 'e9', 4, 'todo', 'Low', 'loc2'],
    ['Prep holiday catering order', '40 pax canapés for Friday pickup.', 'e10', 1, 'in_progress', 'High', 'loc2'],
    ['Window display refresh', 'Swap to holiday theme using the planogram.', 'e15', 2, 'todo', 'Medium', 'loc3'],
    ['Receive Thursday delivery', 'Check invoice against packing slip.', 'e17', -2, 'done', 'Medium', 'loc3'],
    ['Price label audit', 'Spot check 50 SKUs on aisle 3.', 'e16', 5, 'todo', 'Low', 'loc3'],
    ['Approve last week’s timesheets', 'Review exceptions before payroll export.', 'e1', 0, 'todo', 'High', 'loc1'],
  ]
  await Task.bulkCreate(
    taskSeed.map(([title, description, assignee, due, status, priority, loc], i) => ({
      companyId, title, description, assigneeId: id[assignee], dueDate: addDays(today, due), status, priority, locationId: id[loc], createdById: id.e1,
      completedAt: status === 'done' ? hoursAgo(i + 1) : null, createdAt: hoursAgo((i + 2) * 9),
    })),
    { transaction }
  )

  // ---- Newsfeed
  const postSeed = [
    ['p1', 'e1', null, 'Holiday trading hours are now published on the schedule. Please check your shifts for the next two weeks and swap via your manager if anything clashes. Thanks team! 🎄', 3, ['e2', 'e3', 'e7'], [['e3', 'Thanks Alex, all good for me.', 2]], true],
    ['p2', 'e7', 'loc2', 'Huge shout-out to the kitchen for smashing the 120-cover Saturday. Staff meal on me this week.', 20, ['e10', 'e11', 'e12', 'e8'], [], false],
    ['p3', 'e14', 'loc3', 'Reminder: stocktake Sunday 7am. Coffee and pastries provided.', 30, ['e17'], [['e16', 'Can I start at 8? Bus doesn’t run earlier on Sundays.', 28], ['e14', 'Sure, no problem Chloe.', 27]], false],
    ['p4', 'e2', 'loc1', 'New oat milk supplier starts this week — same storage spot, different carton colour.', 52, [], [], false],
  ]
  await Post.bulkCreate(postSeed.map(([key, author, loc, body, h, , , pinned]) => ({ id: newId(key), companyId, authorId: id[author], locationId: loc ? id[loc] : null, body, pinned, createdAt: hoursAgo(h) })), { transaction })
  await PostLike.bulkCreate(postSeed.flatMap(([key, , , , , likes]) => likes.map((e) => ({ companyId, postId: id[key], employeeId: id[e] }))), { transaction })
  await PostComment.bulkCreate(postSeed.flatMap(([key, , , , , , comments]) => comments.map(([e, body, h]) => ({ companyId, postId: id[key], authorId: id[e], body, createdAt: hoursAgo(h) }))), { transaction })

  // ---- Activity feed
  const activitySeed = [
    ['clock', 'Marcus Lee clocked in at Downtown Café', 1], ['leave', 'Lucas Rossi requested Personal leave', 4],
    ['schedule', 'Priya Shah published next week’s schedule for Downtown Café', 6], ['task', 'Daniel Okafor completed “Food safety temperature log”', 9],
    ['timesheet', '12 timesheets approved for last week', 26], ['leave', 'Sofia Garcia’s Annual leave was approved', 30],
  ]
  await Activity.bulkCreate(activitySeed.map(([type, text, h]) => ({ companyId, type, text, createdAt: hoursAgo(h) })), { transaction })

  return { employees: employees.length, shifts: shifts.length, timesheets: timesheets.length }
}
