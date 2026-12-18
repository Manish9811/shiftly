import { useEffect, useState } from 'react'

/** Returns the current Date and re-renders every `interval` ms (for live clocks). */
export default function useNow(interval = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), interval)
    return () => clearInterval(id)
  }, [interval])
  return now
}
