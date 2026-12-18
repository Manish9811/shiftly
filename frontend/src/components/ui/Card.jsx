import { classNames } from '../../utils/format'

export function Card({ className, children, ...props }) {
  return (
    <section className={classNames('rounded-xl border border-slate-200 bg-white shadow-sm', className)} {...props}>
      {children}
    </section>
  )
}

export function CardHeader({ title, description, action, className }) {
  return (
    <div className={classNames('flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4', className)}>
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}
