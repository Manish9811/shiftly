import { useId } from 'react'
import { classNames } from '../../utils/format'

const baseInput =
  'block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40 disabled:bg-slate-100'

/** Label + optional hint + error message wrapper, linked with aria attributes */
function Field({ id, label, error, hint, required, children, className }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
          {label}
          {required && <span className="text-red-600" aria-hidden="true"> *</span>}
        </label>
      )}
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  )
}

function describedBy(id, error, hint) {
  if (error) return `${id}-error`
  if (hint) return `${id}-hint`
  return undefined
}

export function TextField({ label, error, hint, required, className, inputClassName, id: idProp, ...props }) {
  const autoId = useId()
  const id = idProp || autoId
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(id, error, hint)}
        required={required}
        className={classNames(baseInput, error ? 'border-red-400' : 'border-slate-300 focus:border-brand-500', inputClassName)}
        {...props}
      />
    </Field>
  )
}

export function SelectField({ label, error, hint, required, className, options = [], placeholder, id: idProp, ...props }) {
  const autoId = useId()
  const id = idProp || autoId
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(id, error, hint)}
        className={classNames(baseInput, 'pr-8', error ? 'border-red-400' : 'border-slate-300 focus:border-brand-500')}
        {...props}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

export function TextareaField({ label, error, hint, required, className, id: idProp, rows = 3, ...props }) {
  const autoId = useId()
  const id = idProp || autoId
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(id, error, hint)}
        className={classNames(baseInput, error ? 'border-red-400' : 'border-slate-300 focus:border-brand-500')}
        {...props}
      />
    </Field>
  )
}

/** Accessible on/off switch built on a real button with role="switch" */
export function Toggle({ checked, onChange, label, description, id: idProp }) {
  const autoId = useId()
  const id = idProp || autoId
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p id={`${id}-label`} className="text-sm font-medium text-slate-800">{label}</p>
        {description && <p className="text-xs text-slate-500">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        onClick={() => onChange(!checked)}
        className={classNames('relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-brand-600' : 'bg-slate-300')}
      >
        <span className={classNames('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-5' : 'translate-x-0.5')} />
      </button>
    </div>
  )
}

export function Checkbox({ label, className, ...props }) {
  return (
    <label className={classNames('inline-flex items-center gap-2 text-sm text-slate-700', className)}>
      <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-brand-600 accent-brand-600" {...props} />
      {label}
    </label>
  )
}
