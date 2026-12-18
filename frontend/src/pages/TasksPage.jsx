import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, CheckCircle2, Circle, KanbanSquare, List, ListChecks, Plus, Search, Trash2 } from 'lucide-react'
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Modal, PageHeader, RequestBoundary, SelectField, StatusBadge, TextField, TextareaField, Checkbox } from '../components/ui'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import useDataRequest from '../hooks/useDataRequest'
import usePersistentState from '../hooks/usePersistentState'
import { formatDate, todayISO } from '../utils/date'
import { classNames, fullName } from '../utils/format'

const COLUMNS = [
  { status: 'todo', label: 'To do' },
  { status: 'in_progress', label: 'In progress' },
  { status: 'done', label: 'Done' },
]
const statusOptions = COLUMNS.map((c) => ({ value: c.status, label: c.label }))
const blankTask = { title: '', description: '', assigneeId: '', dueDate: '', status: 'todo', priority: 'Medium', locationId: '' }

function TaskFormModal({ open, task, onClose, onSave, onDelete }) {
  const { employees, locations } = useData()
  const [form, setForm] = useState(blankTask)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setForm({ ...blankTask, dueDate: todayISO(), ...task, assigneeId: task?.assigneeId || '', locationId: task?.locationId || '' })
      setErrors({})
    }
  }, [open, task])

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function handleSubmit(e) {
    e.preventDefault()
    const found = {}
    if (form.title.trim().length < 3) found.title = 'Give the task a short title (3+ characters).'
    if (!form.dueDate) found.dueDate = 'Pick a due date.'
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true)
    await onSave({
      id: form.id,
      title: form.title.trim(),
      description: form.description || '',
      assigneeId: form.assigneeId || null,
      locationId: form.locationId || null,
      dueDate: form.dueDate,
      status: form.status,
      priority: form.priority,
    })
    setSaving(false)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task?.id ? 'Edit task' : 'New task'}
      footer={
        <>
          {task?.id && <Button variant="dangerOutline" icon={Trash2} className="mr-auto" onClick={() => onDelete(task)}>Delete</Button>}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="task-form" loading={saving}>{task?.id ? 'Save task' : 'Create task'}</Button>
        </>
      }
    >
      <form id="task-form" onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <TextField label="Title" className="sm:col-span-2" value={form.title} onChange={set('title')} error={errors.title} required />
        <TextareaField label="Description" className="sm:col-span-2" value={form.description} onChange={set('description')} />
        <SelectField label="Assignee" value={form.assigneeId} onChange={set('assigneeId')} placeholder="Unassigned" options={employees.filter((e) => e.status === 'active').map((e) => ({ value: e.id, label: fullName(e) }))} />
        <TextField label="Due date" type="date" value={form.dueDate} onChange={set('dueDate')} error={errors.dueDate} required />
        <SelectField label="Priority" value={form.priority} onChange={set('priority')} options={['High', 'Medium', 'Low'].map((p) => ({ value: p, label: p }))} />
        <SelectField label="Status" value={form.status} onChange={set('status')} options={statusOptions} />
        <SelectField label="Location" className="sm:col-span-2" value={form.locationId} onChange={set('locationId')} placeholder="Any location" options={locations.map((l) => ({ value: l.id, label: l.name }))} />
      </form>
    </Modal>
  )
}

function DueLabel({ task }) {
  const today = todayISO()
  const overdue = task.status !== 'done' && task.dueDate < today
  const label = task.dueDate === today ? 'Due today' : formatDate(task.dueDate, { month: 'short', day: 'numeric' })
  return (
    <span className={classNames('inline-flex items-center gap-1 text-xs', overdue ? 'font-semibold text-red-600' : 'text-slate-500')}>
      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
      {overdue ? `Overdue · ${label}` : label}
    </span>
  )
}

/** Round checkbox-style button to toggle completion */
function CompleteToggle({ task, onToggle }) {
  const done = task.status === 'done'
  return (
    <button onClick={() => onToggle(task)} className={classNames('shrink-0 rounded-full', done ? 'text-emerald-600' : 'text-slate-300 hover:text-slate-500')} aria-label={done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`} aria-pressed={done}>
      {done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
    </button>
  )
}

function TaskCard({ task, onOpen, onToggle, onStatusChange }) {
  const lookups = useLookups()
  return (
    <article
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', task.id)}
      className="cursor-grab rounded-lg border border-slate-200 bg-white p-3 shadow-sm hover:shadow active:cursor-grabbing"
    >
      <div className="flex items-start gap-2">
        <CompleteToggle task={task} onToggle={onToggle} />
        <button onClick={() => onOpen(task)} className={classNames('flex-1 text-left text-sm font-medium hover:text-brand-700', task.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-900')}>
          {task.title}
        </button>
      </div>
      {task.description && <p className="mt-1 line-clamp-2 pl-7 text-xs text-slate-500">{task.description}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2 pl-7">
        <StatusBadge status={task.priority} />
        <DueLabel task={task} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 pl-7">
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-slate-600">
          {task.assigneeId ? <Avatar name={lookups.employeeName(task.assigneeId)} size="xs" /> : null}
          <span className="truncate">{task.assigneeId ? lookups.employeeName(task.assigneeId) : 'Unassigned'}</span>
        </span>
        {/* Keyboard-friendly alternative to drag and drop */}
        <label className="sr-only" htmlFor={`status-${task.id}`}>Status for {task.title}</label>
        <select id={`status-${task.id}`} value={task.status} onChange={(e) => onStatusChange(task, e.target.value)} className="rounded border border-slate-200 bg-white px-1 py-0.5 text-xs text-slate-600">
          {statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
    </article>
  )
}

function BoardColumn({ column, tasks, onDropTask, cardProps }) {
  const [over, setOver] = useState(false)
  return (
    <section
      aria-label={column.label}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onDropTask(e.dataTransfer.getData('text/plain'), column.status) }}
      className={classNames('flex min-h-[200px] flex-col rounded-xl border bg-slate-100/60 p-3', over ? 'border-brand-400 bg-brand-50' : 'border-slate-200')}
    >
      <h2 className="mb-3 flex items-center justify-between px-1 text-sm font-semibold text-slate-700">
        {column.label}
        <span className="rounded-full bg-white px-2 py-0.5 text-xs text-slate-500">{tasks.length}</span>
      </h2>
      <div className="flex flex-col gap-2">
        {tasks.map((t) => <TaskCard key={t.id} task={t} {...cardProps} />)}
        {tasks.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500">Drop tasks here</p>}
      </div>
    </section>
  )
}

export default function TasksPage() {
  const request = useDataRequest()
  const { tasks, employees, locations, create, update, remove } = useData()
  const lookups = useLookups()
  const { employee: me } = useCurrentUser()
  const toast = useToast()
  const [view, setView] = usePersistentState('shiftly:tasks:view', 'board')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState({ assigneeId: '', priority: '', locationId: '', mine: false })
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const priorityOrder = { High: 0, Medium: 1, Low: 2 }
    return tasks
      .filter((t) => !q || t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q))
      .filter((t) => !filters.assigneeId || t.assigneeId === filters.assigneeId)
      .filter((t) => !filters.priority || t.priority === filters.priority)
      .filter((t) => !filters.locationId || t.locationId === filters.locationId)
      .filter((t) => !filters.mine || t.assigneeId === me?.id)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || priorityOrder[a.priority] - priorityOrder[b.priority])
  }, [tasks, query, filters, me])

  async function changeStatus(task, status) {
    if (task.status === status) return
    try {
      await update('tasks', task.id, { status })
      if (status === 'done') toast('Task completed 🎉')
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const toggleDone = (task) => changeStatus(task, task.status === 'done' ? 'todo' : 'done')

  async function handleSave({ id, ...task }) {
    try {
      if (id) {
        await update('tasks', id, task)
        toast('Task updated')
      } else {
        await create('tasks', task)
        toast('Task created')
      }
      setEditing(null)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  async function handleDelete(task) {
    try {
      await remove('tasks', task.id)
      toast('Task deleted')
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const cardProps = { onOpen: setEditing, onToggle: toggleDone, onStatusChange: changeStatus }

  return (
    <>
      <PageHeader title="Tasks" description="Assign work, track progress and tick things off." actions={<Button icon={Plus} onClick={() => setEditing({})}>New task</Button>} />
      <RequestBoundary request={request}>
        <Card className="mb-4">
          <div className="flex flex-wrap items-end gap-3 p-4">
            <div className="relative min-w-[200px] flex-1">
              <label htmlFor="task-search" className="mb-1 block text-sm font-medium text-slate-700">Search</label>
              <Search className="pointer-events-none absolute bottom-2.5 left-3 h-4 w-4 text-slate-400" aria-hidden="true" />
              <input id="task-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks" className="block w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40" />
            </div>
            <SelectField label="Assignee" className="w-44" value={filters.assigneeId} onChange={(e) => setFilters({ ...filters, assigneeId: e.target.value })} placeholder="Anyone" options={employees.filter((e) => e.status === 'active').map((e) => ({ value: e.id, label: fullName(e) }))} />
            <SelectField label="Priority" className="w-32" value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })} placeholder="Any" options={['High', 'Medium', 'Low'].map((p) => ({ value: p, label: p }))} />
            <SelectField label="Location" className="w-44" value={filters.locationId} onChange={(e) => setFilters({ ...filters, locationId: e.target.value })} placeholder="All locations" options={locations.map((l) => ({ value: l.id, label: l.name }))} />
            <Checkbox className="pb-2" label="My tasks only" checked={filters.mine} onChange={(e) => setFilters({ ...filters, mine: e.target.checked })} />
            <div className="ml-auto flex rounded-lg border border-slate-300 p-0.5" role="group" aria-label="Task view">
              <button onClick={() => setView('board')} aria-pressed={view === 'board'} className={classNames('flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm', view === 'board' ? 'bg-brand-50 text-brand-700' : 'text-slate-600')}>
                <KanbanSquare className="h-4 w-4" aria-hidden="true" /> Board
              </button>
              <button onClick={() => setView('list')} aria-pressed={view === 'list'} className={classNames('flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm', view === 'list' ? 'bg-brand-50 text-brand-700' : 'text-slate-600')}>
                <List className="h-4 w-4" aria-hidden="true" /> List
              </button>
            </div>
          </div>
        </Card>

        {filtered.length === 0 && tasks.length > 0 ? (
          <Card><EmptyState icon={ListChecks} title="No tasks match" message="Try clearing a filter." /></Card>
        ) : tasks.length === 0 ? (
          <Card><EmptyState icon={ListChecks} title="No tasks yet" message="Create your first task to get started." action={<Button onClick={() => setEditing({})}>New task</Button>} /></Card>
        ) : view === 'board' ? (
          <div className="grid gap-4 md:grid-cols-3">
            {COLUMNS.map((col) => (
              <BoardColumn
                key={col.status}
                column={col}
                tasks={filtered.filter((t) => t.status === col.status)}
                onDropTask={(id, status) => { const t = tasks.find((x) => x.id === id); if (t) changeStatus(t, status) }}
                cardProps={cardProps}
              />
            ))}
          </div>
        ) : (
          <Card>
            <ul className="divide-y divide-slate-100">
              {filtered.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <CompleteToggle task={t} onToggle={toggleDone} />
                  <button onClick={() => setEditing(t)} className={classNames('min-w-0 flex-1 text-left text-sm font-medium hover:text-brand-700', t.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-900')}>
                    {t.title}
                    <span className="block text-xs font-normal text-slate-500">{t.assigneeId ? lookups.employeeName(t.assigneeId) : 'Unassigned'} · {t.locationId ? lookups.locationName(t.locationId) : 'Any location'}</span>
                  </button>
                  <StatusBadge status={t.priority} />
                  <DueLabel task={t} />
                  <StatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          </Card>
        )}
      </RequestBoundary>

      <TaskFormModal open={Boolean(editing)} task={editing} onClose={() => setEditing(null)} onSave={handleSave} onDelete={(t) => { setEditing(null); setToDelete(t) }} />
      <ConfirmDialog open={Boolean(toDelete)} onClose={() => setToDelete(null)} onConfirm={() => handleDelete(toDelete)} title="Delete task?" message={toDelete ? `“${toDelete.title}” will be permanently removed.` : ''} />
    </>
  )
}
