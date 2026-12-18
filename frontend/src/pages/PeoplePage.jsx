import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Phone, Search, UserPlus, Users } from 'lucide-react'
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, SelectField, StatusBadge } from '../components/ui'
import EmployeeFormModal from '../components/people/EmployeeFormModal'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import useApi from '../hooks/useApi'
import { fullName } from '../utils/format'
import { ACCESS_LEVELS, accessLabel } from '../constants'

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

const emptyFilters = { locationId: '', roleId: '', status: 'active', accessLevel: '' }
const PAGE_SIZE = 25

/** Waits until the user stops typing before searching */
function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

export default function PeoplePage() {
  const { employees, locations, roles, create } = useData()
  const lookups = useLookups()
  const { can } = useCurrentUser()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const search = useDebounced(query.trim())

  // Search, filters and pagination run on the server (GET /api/employees)
  const params = { ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), ...(search && { search }), page, limit: PAGE_SIZE, sort: 'firstName,lastName' }
  const request = useApi('/employees', params)
  const filtered = request.data || []
  const meta = request.meta

  // Go back to page 1 whenever the search or filters change
  useEffect(() => setPage(1), [search, filters])

  const setFilter = (key) => (e) => setFilters({ ...filters, [key]: e.target.value })
  const isFiltered = query || JSON.stringify(filters) !== JSON.stringify(emptyFilters)

  // Throws on failure so the form stays open with the server's message
  async function handleAdd(data) {
    const emp = await create('employees', data)
    toast(`${fullName(emp)} added`)
    setShowForm(false)
    request.retry()
  }

  return (
    <>
      <PageHeader
        title="People"
        description={`${plural(employees.filter((e) => e.status === 'active').length, 'active team member')} across ${plural(locations.length, 'location')}`}
        actions={can('managePeople') && <Button icon={UserPlus} onClick={() => setShowForm(true)}>Add employee</Button>}
      />
      <Card>
          <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <label htmlFor="people-search" className="mb-1 block text-sm font-medium text-slate-700">Search</label>
              <Search className="pointer-events-none absolute bottom-2.5 left-3 h-4 w-4 text-slate-400" aria-hidden="true" />
              <input id="people-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, email or phone" className="block w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40" />
            </div>
            <SelectField label="Location" value={filters.locationId} onChange={setFilter('locationId')} placeholder="All locations" options={locations.map((l) => ({ value: l.id, label: l.name }))} />
            <SelectField label="Role" value={filters.roleId} onChange={setFilter('roleId')} placeholder="All roles" options={roles.map((r) => ({ value: r.id, label: r.name }))} />
            <SelectField label="Access" value={filters.accessLevel} onChange={setFilter('accessLevel')} placeholder="Any access" options={ACCESS_LEVELS} />
            <SelectField label="Status" value={filters.status} onChange={setFilter('status')} placeholder="Any status" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} />
          </div>

          <p className="px-4 py-2 text-xs text-slate-500" aria-live="polite">
            {meta ? `Showing ${filtered.length ? (meta.page - 1) * meta.limit + 1 : 0}–${(meta.page - 1) * meta.limit + filtered.length} of ${meta.total} matching people` : 'Searching…'}
            {isFiltered && (
              <button onClick={() => { setQuery(''); setFilters(emptyFilters) }} className="ml-2 font-medium text-brand-700 hover:underline">Reset filters</button>
            )}
          </p>

          {request.isError ? (
            <div className="p-4"><ErrorState message={request.error?.message} onRetry={request.retry} /></div>
          ) : !request.data ? (
            <LoadingState rows={5} />
          ) : filtered.length === 0 ? (
            <EmptyState icon={Users} title="No people found" message="Try a different search or clear the filters." />
          ) : (
            <>
              {/* Table on larger screens */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead className="border-y border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2 font-medium">Name</th>
                      <th className="px-4 py-2 font-medium">Role</th>
                      <th className="px-4 py-2 font-medium">Location · Team</th>
                      <th className="px-4 py-2 font-medium">Contact</th>
                      <th className="px-4 py-2 font-medium">Access</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <Link to={`/people/${e.id}`} className="flex items-center gap-3 rounded font-medium text-slate-900 hover:text-brand-700">
                            <Avatar name={fullName(e)} />
                            <span>
                              {fullName(e)}
                              <span className="block text-xs font-normal text-slate-500">{e.employmentType}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{lookups.roleName(e.roleId)}</td>
                        <td className="px-4 py-3 text-slate-600">{lookups.locationName(e.locationId)}<span className="block text-xs text-slate-500">{lookups.teamName(e.teamId)}</span></td>
                        <td className="px-4 py-3 text-slate-600">
                          <a href={`mailto:${e.email}`} className="block hover:text-brand-700">{e.email}</a>
                          <span className="text-xs text-slate-500">{e.phone}</span>
                        </td>
                        <td className="px-4 py-3"><Badge tone={e.accessLevel === 'ADMIN' ? 'purple' : e.accessLevel === 'MANAGER' ? 'blue' : 'gray'}>{accessLabel(e.accessLevel)}</Badge></td>
                        <td className="px-4 py-3"><StatusBadge status={e.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Cards on phones */}
              <ul className="divide-y divide-slate-100 md:hidden">
                {filtered.map((e) => (
                  <li key={e.id}>
                    <Link to={`/people/${e.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                      <Avatar name={fullName(e)} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-900">{fullName(e)}</p>
                        <p className="truncate text-sm text-slate-500">{lookups.roleName(e.roleId)} · {lookups.locationName(e.locationId)}</p>
                        <p className="mt-0.5 flex items-center gap-3 text-xs text-slate-500">
                          <span className="flex items-center gap-1"><Mail className="h-3 w-3" aria-hidden="true" />{e.email}</span>
                        </p>
                        <p className="flex items-center gap-1 text-xs text-slate-500"><Phone className="h-3 w-3" aria-hidden="true" />{e.phone}</p>
                      </div>
                      <StatusBadge status={e.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          {meta && meta.totalPages > 1 && (
            <nav aria-label="Pagination" className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="text-slate-600">Page {meta.page} of {meta.totalPages}</span>
              <Button size="sm" variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
            </nav>
          )}
      </Card>
      <EmployeeFormModal open={showForm} onClose={() => setShowForm(false)} onSave={handleAdd} />
    </>
  )
}
