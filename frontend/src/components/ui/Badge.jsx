import { classNames } from '../../utils/format'

const tones = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-brand-50 text-brand-700 ring-brand-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  yellow: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  purple: 'bg-violet-50 text-violet-700 ring-violet-200',
}

export default function Badge({ tone = 'gray', children, className }) {
  return (
    <span className={classNames('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', tones[tone], className)}>
      {children}
    </span>
  )
}

// One place that maps every status in the app to a colour + readable label
const statusMap = {
  pending: ['yellow', 'Pending'],
  approved: ['green', 'Approved'],
  declined: ['red', 'Declined'],
  rejected: ['red', 'Rejected'],
  cancelled: ['gray', 'Cancelled'],
  active: ['green', 'Active'],
  inactive: ['gray', 'Inactive'],
  todo: ['gray', 'To do'],
  in_progress: ['blue', 'In progress'],
  done: ['green', 'Done'],
  High: ['red', 'High'],
  Medium: ['yellow', 'Medium'],
  Low: ['gray', 'Low'],
}

export function StatusBadge({ status }) {
  const [tone, label] = statusMap[status] || ['gray', status]
  return <Badge tone={tone}>{label}</Badge>
}
