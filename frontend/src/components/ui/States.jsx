import { AlertTriangle, Inbox } from 'lucide-react'
import Button from './Button'

/** Friendly "nothing here yet" message */
export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-slate-100 p-3">
        <Icon className="h-6 w-6 text-slate-500" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** Skeleton placeholder shown while data loads from the API */
export function LoadingState({ rows = 4, label = 'Loading…' }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3 p-1">
      <span className="sr-only">{label}</span>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-24 rounded-xl" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton h-12 rounded-lg" />
      ))}
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', message = 'We couldn’t load this data from the server.', onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50 px-6 py-12 text-center">
      <AlertTriangle className="mb-3 h-8 w-8 text-red-500" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-red-800">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-red-700">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

/** Wraps a page body: shows loading / error states from useDataRequest() or useApi() */
export function RequestBoundary({ request, children, rows }) {
  if (request.isLoading) return <LoadingState rows={rows} />
  if (request.isError) return <ErrorState message={request.error?.message} onRetry={request.retry} />
  return children
}
