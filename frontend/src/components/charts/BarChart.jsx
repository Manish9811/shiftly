import { useState } from 'react'
import { SERIES_COLORS } from './palette'

/**
 * Simple vertical bar chart (single series) built with divs.
 * data: [{ label, value }]. Hover or focus a bar to see its exact value.
 */
export default function BarChart({ data, formatValue = (v) => v, height = 200, color = SERIES_COLORS[0], ariaLabel }) {
  const [active, setActive] = useState(null)
  const max = Math.max(...data.map((d) => d.value), 1)
  // Three recessive gridlines at 0%, 50%, 100% of the max
  const gridValues = [max, max / 2, 0]

  return (
    <div role="group" aria-label={ariaLabel}>
      <div className="flex gap-2">
        {/* Y axis labels */}
        <div className="flex flex-col justify-between pb-6 text-right text-[11px] text-slate-400" style={{ height }}>
          {gridValues.map((v, i) => (
            <span key={i}>{formatValue(Math.round(v))}</span>
          ))}
        </div>
        <div className="relative flex-1">
          <div className="absolute inset-x-0 top-0 flex flex-col justify-between pb-6" style={{ height }} aria-hidden="true">
            {gridValues.map((_, i) => (
              <div key={i} className="border-t border-slate-100" />
            ))}
          </div>
          <div className="relative flex items-end gap-[2px]" style={{ height }}>
            {data.map((d, i) => (
              <div key={d.label + i} className="flex h-full flex-1 flex-col items-center justify-end">
                <div className="relative flex w-full flex-1 items-end justify-center">
                  {active === i && (
                    <div className="pointer-events-none absolute z-10 -translate-y-1 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs text-white shadow" style={{ bottom: `${(d.value / max) * 100}%` }}>
                      {d.label}: <span className="font-semibold">{formatValue(d.value)}</span>
                    </div>
                  )}
                  {/* Wide invisible hit target so small bars are still easy to hover */}
                  <button
                    type="button"
                    className="flex h-full w-full max-w-12 items-end justify-center focus-visible:outline-offset-0"
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    aria-label={`${d.label}: ${formatValue(d.value)}`}
                  >
                    <span
                      className="block w-3/4 max-w-8 rounded-t transition-opacity"
                      style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value > 0 ? 2 : 0, background: color, opacity: active === null || active === i ? 1 : 0.55 }}
                    />
                  </button>
                </div>
                <span className="mt-1 h-5 truncate text-[11px] text-slate-500">{d.shortLabel || d.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
