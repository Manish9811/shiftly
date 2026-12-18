import { useId, useRef } from 'react'
import { classNames } from '../../utils/format'

/**
 * Accessible tab list. Arrow keys move between tabs (WAI-ARIA tabs pattern).
 * tabs: [{ value, label, count? }]
 */
export default function Tabs({ tabs, value, onChange, label = 'Tabs', className }) {
  const listRef = useRef(null)
  const baseId = useId()

  function handleKeyDown(event, index) {
    let next = null
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
    if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = tabs.length - 1
    if (next === null) return
    event.preventDefault()
    onChange(tabs[next].value)
    listRef.current.querySelectorAll('[role="tab"]')[next].focus()
  }

  return (
    <div ref={listRef} role="tablist" aria-label={label} className={classNames('flex gap-1 overflow-x-auto border-b border-slate-200', className)}>
      {tabs.map((tab, index) => {
        const selected = tab.value === value
        return (
          <button
            key={tab.value}
            id={`${baseId}-${tab.value}`}
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={classNames(
              '-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
              selected ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className={classNames('rounded-full px-1.5 py-0.5 text-xs', selected ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-600')}>{tab.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
