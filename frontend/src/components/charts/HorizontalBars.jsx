import { SERIES_COLORS } from './palette'

/** Ranked horizontal bars with labels and values written as text */
export default function HorizontalBars({ data, formatValue = (v) => v, color = SERIES_COLORS[0] }) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label} title={`${d.label}: ${formatValue(d.value)}`}>
          <div className="mb-1 flex justify-between gap-2 text-sm">
            <span className="truncate text-slate-700">{d.label}</span>
            <span className="font-medium tabular-nums text-slate-900">{formatValue(d.value)}</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100" aria-hidden="true">
            <div className="h-full rounded-full" style={{ width: `${(d.value / max) * 100}%`, background: d.color || color }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
