import { useCallback, useEffect, useState } from 'react'
import api from '../services/api'

/**
 * Fetch one API endpoint, e.g. useApi('/dashboard') or useApi('/reports/summary', { from, to }).
 * Re-fetches when the path or params change. Pass path = null to skip.
 */
export default function useApi(path, params) {
  const [state, setState] = useState({ data: null, meta: null, status: 'loading', error: null })
  const [attempt, setAttempt] = useState(0)
  const key = JSON.stringify(params || {})

  useEffect(() => {
    if (!path) return
    let cancelled = false
    setState((s) => ({ ...s, status: 'loading', error: null }))
    api
      .get(path, { params: JSON.parse(key) })
      .then((res) => !cancelled && setState({ data: res.data, meta: res.meta || null, status: 'success', error: null }))
      .catch((error) => !cancelled && setState({ data: null, meta: null, status: 'error', error }))
    return () => {
      cancelled = true
    }
  }, [path, key, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { ...state, retry, isLoading: state.status === 'loading', isError: state.status === 'error' }
}
