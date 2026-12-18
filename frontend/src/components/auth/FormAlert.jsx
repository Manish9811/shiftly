import { AlertCircle, CheckCircle2 } from 'lucide-react'

/** Inline success / error message at the top of auth forms */
export default function FormAlert({ type = 'error', children }) {
  if (!children) return null
  const styles = type === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'
  const Icon = type === 'error' ? AlertCircle : CheckCircle2
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`mb-5 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${styles}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}
