import { useEffect, useState } from 'react'

/**
 * Like useState, but the value is saved to localStorage and restored on refresh.
 * `initialValue` can be a function (only called when nothing is stored yet).
 */
export default function usePersistentState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key)
      if (stored !== null) return JSON.parse(stored)
    } catch {
      // Corrupt JSON or storage disabled: fall back to the initial value
    }
    return typeof initialValue === 'function' ? initialValue() : initialValue
  })

  useEffect(() => {
    try {
      if (value === null || value === undefined) localStorage.removeItem(key)
      else localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Storage full or unavailable — the demo keeps working in memory
    }
  }, [key, value])

  return [value, setValue]
}
