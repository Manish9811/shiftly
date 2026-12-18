import { useMemo } from 'react'
import { useData } from '../context/DataContext'
import { useAuth } from '../context/AuthContext'
import { fullName } from '../utils/format'

/**
 * Handy id -> record lookups so components can write
 * `employeeName(shift.employeeId)` instead of searching arrays everywhere.
 */
export default function useLookups() {
  const { employees, locations, teams, roles } = useData()

  return useMemo(() => {
    const byId = (list) => Object.fromEntries(list.map((item) => [item.id, item]))
    const employeeMap = byId(employees)
    const locationMap = byId(locations)
    const teamMap = byId(teams)
    const roleMap = byId(roles)
    return {
      employee: (id) => employeeMap[id],
      employeeName: (id) => (employeeMap[id] ? fullName(employeeMap[id]) : 'Open shift'),
      location: (id) => locationMap[id],
      locationName: (id) => locationMap[id]?.name || '—',
      team: (id) => teamMap[id],
      teamName: (id) => teamMap[id]?.name || '—',
      role: (id) => roleMap[id],
      roleName: (id) => roleMap[id]?.name || '—',
      // Pay rates are only sent to managers; otherwise fall back to the role's default rate
      rateFor: (employeeId, roleId) => employeeMap[employeeId]?.hourlyRate ?? roleMap[roleId ?? employeeMap[employeeId]?.roleId]?.hourlyRate ?? 0,
    }
  }, [employees, locations, teams, roles])
}

/** The signed-in user's employee record plus their permissions (enforced again by the API) */
export function useCurrentUser() {
  const { session, me } = useAuth()
  const { employees, settings } = useData()
  const employee = employees.find((e) => e.id === session?.employeeId) || me?.employee
  const accessLevel = employee?.accessLevel || me?.accessLevel || 'EMPLOYEE'
  const permissions = settings?.permissions?.[accessLevel] || me?.permissions || {}
  return { session, employee, accessLevel, company: me?.company, can: (permission) => Boolean(permissions[permission]) }
}
