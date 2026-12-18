import { FlaskConical } from 'lucide-react'

/** Small banner for important caveats about a feature (e.g. what isn't supported) */
export default function MockNotice({ children, label = 'Note:' }) {
  return (
    <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        <span className="font-semibold">{label} </span>
        {children}
      </p>
    </div>
  )
}
