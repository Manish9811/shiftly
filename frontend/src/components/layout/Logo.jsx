import { Check } from 'lucide-react'

export default function Logo({ light = false }) {
  return (
    <span className="flex items-center gap-2">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
        <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
      </span>
      <span className={`text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>Shiftly</span>
    </span>
  )
}
