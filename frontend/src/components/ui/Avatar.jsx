import { classNames, initials } from '../../utils/format'

const colors = ['bg-sky-600', 'bg-violet-600', 'bg-emerald-600', 'bg-amber-600', 'bg-rose-600', 'bg-indigo-600', 'bg-teal-600', 'bg-fuchsia-600']
const sizes = { xs: 'h-6 w-6 text-[10px]', sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-16 w-16 text-xl', xl: 'h-20 w-20 text-2xl' }

/** Initials avatar; colour is picked from the name so it stays consistent */
export default function Avatar({ name = '?', size = 'sm', className }) {
  const hash = [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
  return (
    <span
      className={classNames('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white', colors[hash % colors.length], sizes[size], className)}
      aria-hidden="true"
    >
      {initials(name) || '?'}
    </span>
  )
}
