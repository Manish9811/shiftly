import { useState } from 'react'
import { SERIES_COLORS } from './palette'

/**
 * Donut chart drawn with SVG circles (stroke-dasharray trick).
 * data: [{ label, value }] — colours are assigned in fixed palette order.
 */
export default function DonutChart({ data, formatValue = (v) => v, centerLabel = 'Total' }) {
  const [active, setActive] = useState(null)
  const total = data.reduce((sum, d) => sum + d.value, 0)
  const radius = 60
  const circumference = 2 * Math.PI * radius
  const gap = data.length > 1 ? 2 : 0 // small surface gap between segments
  let offset = 0

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <svg viewBox="0 0 160 160" className="h-40 w-40 shrink-0 -rotate-90" role="img" aria-label={`${centerLabel}: ${formatValue(total)}`}>
        <circle cx="80" cy="80" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="22" />
        {total > 0 &&
          data.map((d, i) => {
            const length = (d.value / total) * circumference
            const segment = (
              <circle
                key={d.label}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
                strokeWidth={active === i ? 26 : 22}
                strokeDasharray={`${Math.max(0, length - gap)} ${circumference}`}
                strokeDashoffset={-offset}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
              >
                <title>{`${d.label}: ${formatValue(d.value)}`}</title>
              </circle>
            )
            offset += length
            return segment
          })}
        <g className="rotate-90" style={{ transformOrigin: '80px 80px' }}>
          <text x="80" y="76" textAnchor="middle" className="fill-slate-900 text-[20px] font-bold">
            {active !== null ? formatValue(data[active].value) : formatValue(total)}
          </text>
          <text x="80" y="96" textAnchor="middle" className="fill-slate-500 text-[11px]">
            {active !== null ? data[active].label : centerLabel}
          </text>
        </g>
      </svg>
      {/* Legend doubles as a readable list of values */}
      <ul className="w-full space-y-2 text-sm">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2" onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: SERIES_COLORS[i % SERIES_COLORS.length] }} aria-hidden="true" />
            <span className="flex-1 truncate text-slate-700">{d.label}</span>
            <span className="font-medium tabular-nums text-slate-900">{formatValue(d.value)}</span>
            <span className="w-10 text-right text-xs tabular-nums text-slate-500">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
