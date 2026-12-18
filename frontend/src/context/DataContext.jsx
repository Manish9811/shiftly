// ---------------------------------------------------------------------------
// App data store (backed by the Express API + PostgreSQL)
// ---------------------------------------------------------------------------
// After sign-in we load the company's records from the API and keep them in
// React state so every page can read them with useData(). Every change goes
// to the server first; the UI only updates with what the server saved.
// ---------------------------------------------------------------------------
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import api, { fetchAll } from '../services/api'
import { useAuth } from './AuthContext'
import { addDays, todayISO } from '../utils/date'

const DataContext = createContext(null)

// Collection name used in the UI → API path
const PATHS = {
  locations: '/locations',
  teams: '/teams',
  roles: '/roles',
  employees: '/employees',
  shifts: '/shifts',
  timesheets: '/timesheets',
  leaveRequests: '/leave',
  tasks: '/tasks',
  posts: '/posts',
}

// Shifts and timesheets are loaded for a window around today; pages extend it with ensureRange()
const WINDOW_DAYS = 84

const empty = {
  locations: [], teams: [], roles: [], employees: [], shifts: [], timesheets: [], leaveRequests: [], tasks: [], posts: [],
  activity: [], unread: 0, settings: null,
}

/** Insert or replace records by id */
function upsert(list, records) {
  const map = new Map(list.map((item) => [item.id, item]))
  records.forEach((r) => map.set(r.id, r))
  return [...map.values()]
}

export function DataProvider({ children }) {
  const { me } = useAuth()
  const companyId = me?.company?.id
  const [db, setDb] = useState(empty)
  const [status, setStatus] = useState('loading') // 'loading' | 'success' | 'error'
  const [error, setError] = useState(null)
  const rangeRef = useRef(null) // { from, to } of loaded shifts/timesheets, or 'all'

  const refreshActivity = useCallback(async () => {
    try {
      const res = await api.get('/notifications', { params: { limit: 30 } })
      setDb((current) => ({ ...current, activity: res.data, unread: res.meta.unread }))
    } catch {
      // Notifications are non-critical; keep the old list
    }
  }, [])

  const load = useCallback(async () => {
    setStatus('loading')
    setError(null)
    try {
      const from = addDays(todayISO(), -WINDOW_DAYS)
      const to = addDays(todayISO(), WINDOW_DAYS)
      const [settings, locations, teams, roles, employees, shifts, timesheets, leaveRequests, tasks, posts, notifications] = await Promise.all([
        api.get('/settings').then((r) => r.data),
        api.get('/locations').then((r) => r.data),
        api.get('/teams').then((r) => r.data),
        api.get('/roles').then((r) => r.data),
        fetchAll('/employees'),
        fetchAll('/shifts', { from, to }),
        fetchAll('/timesheets', { from, to }),
        fetchAll('/leave'),
        fetchAll('/tasks'),
        api.get('/posts', { params: { limit: 100 } }).then((r) => r.data),
        api.get('/notifications', { params: { limit: 30 } }),
      ])
      rangeRef.current = { from, to }
      setDb({ settings, locations, teams, roles, employees, shifts, timesheets, leaveRequests, tasks, posts, activity: notifications.data, unread: notifications.meta.unread })
      setStatus('success')
    } catch (err) {
      setError(err)
      setStatus('error')
    }
  }, [])

  // Load when someone signs in (or switches company); clear on sign-out
  useEffect(() => {
    if (companyId) load()
    else {
      setDb(empty)
      setStatus('loading')
    }
  }, [companyId, load])

  // Keep notifications fresh while the app is open
  useEffect(() => {
    if (!companyId) return
    const timer = setInterval(refreshActivity, 60000)
    return () => clearInterval(timer)
  }, [companyId, refreshActivity])

  /** Make sure shifts and timesheets between two dates are loaded (pass nothing to load all) */
  const ensureRange = useCallback(async (from, to) => {
    const loaded = rangeRef.current
    if (!loaded || loaded === 'all') return
    if (from && to && from >= loaded.from && to <= loaded.to) return
    // Simple approach: fetch the union of the old and new range in one go
    const next = from && to ? { from: from < loaded.from ? from : loaded.from, to: to > loaded.to ? to : loaded.to } : 'all'
    const query = next === 'all' ? {} : next
    const [shifts, timesheets] = await Promise.all([fetchAll('/shifts', query), fetchAll('/timesheets', query)])
    rangeRef.current = next
    setDb((current) => ({ ...current, shifts: upsert(current.shifts, shifts), timesheets: upsert(current.timesheets, timesheets) }))
  }, [])

  // ---- Generic helpers. They throw ApiError on failure so pages can show the message.
  const mergeRecords = useCallback((collection, records) => {
    setDb((current) => ({ ...current, [collection]: upsert(current[collection], Array.isArray(records) ? records : [records]) }))
  }, [])

  const dropRecords = useCallback((collection, ids) => {
    const set = new Set(ids)
    setDb((current) => ({ ...current, [collection]: current[collection].filter((item) => !set.has(item.id)) }))
  }, [])

  const create = useCallback(
    async (collection, data) => {
      const res = await api.post(PATHS[collection], data)
      setDb((current) => ({ ...current, [collection]: [res.data, ...current[collection]] }))
      refreshActivity()
      return res.data
    },
    [refreshActivity]
  )

  const update = useCallback(
    async (collection, id, changes) => {
      const res = await api.patch(`${PATHS[collection]}/${id}`, changes)
      mergeRecords(collection, res.data)
      refreshActivity()
      return res.data
    },
    [mergeRecords, refreshActivity]
  )

  const remove = useCallback(
    async (collection, id) => {
      await api.delete(`${PATHS[collection]}/${id}`)
      dropRecords(collection, [id])
      refreshActivity()
    },
    [dropRecords, refreshActivity]
  )

  /** Call any other endpoint (publish, approve, clock in…) then refresh notifications */
  const action = useCallback(
    async (method, path, body) => {
      const res = await api[method](path, body)
      refreshActivity()
      return res.data
    },
    [refreshActivity]
  )

  const updateSettings = useCallback(async (section, changes) => {
    const res = await api.patch(`/settings/${section}`, changes)
    setDb((current) => ({ ...current, settings: res.data }))
    return res.data
  }, [])

  const markNotificationsRead = useCallback(async () => {
    setDb((current) => ({ ...current, unread: 0 }))
    try {
      await api.post('/notifications/read-all')
    } catch {
      // ignore — the count will correct itself on the next refresh
    }
  }, [])

  const resetDemoData = useCallback(async () => {
    await api.post('/demo/reset')
    await load()
  }, [load])

  const value = useMemo(
    () => ({
      ...db,
      status,
      error,
      reload: load,
      ensureRange,
      create,
      update,
      remove,
      action,
      mergeRecords,
      dropRecords,
      refreshActivity,
      updateSettings,
      markNotificationsRead,
      resetDemoData,
    }),
    [db, status, error, load, ensureRange, create, update, remove, action, mergeRecords, dropRecords, refreshActivity, updateSettings, markNotificationsRead, resetDemoData]
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  return useContext(DataContext)
}
