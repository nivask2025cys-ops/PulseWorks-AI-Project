import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  ClipboardList,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { z } from 'zod'

const API = (
  import.meta.env.VITE_API_URL || '/api'
).replace(/\/$/, '')

const taskSchema = z.object({ title: z.string().trim().min(3, 'Task title must contain at least 3 characters.'), description: z.string().trim().min(1, 'Description is required.'), assignedTo: z.string().min(1, 'Choose an employee.'), priority: z.enum(['low', 'medium', 'high', 'urgent']), status: z.enum(['todo', 'in-progress', 'review', 'completed']), dueDate: z.string().min(1, 'Due date is required.'), project: z.string().optional() })

const emptyForm = {
  title: '',
  description: '',
  project: '',
  assignedTo: '',
  priority: 'medium',
  status: 'todo',
  dueDate: '',
}

function getCurrentUserRole() {
  try {
    const token = sessionStorage.getItem('pulseworks_token')
    if (!token) return ''

    const payload = token.split('.')[1]
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(normalized)).role || ''
  } catch {
    return ''
  }
}

async function apiRequest(resource, path = '', options = {}) {
  const token = sessionStorage.getItem('pulseworks_token')

  const response = await fetch(`${API}/${resource}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data.error || data.message || 'Something went wrong')
  }

  return data
}

function getId(value) {
  if (!value) return ''
  return typeof value === 'object' ? value._id || '' : value
}

function formatDate(value) {
  if (!value) return '—'

  return new Date(value).toLocaleDateString()
}

export function TasksPage() {
  const role = getCurrentUserRole()

  const canManageTasks = ['admin', 'hr', 'manager'].includes(role)
  const canDeleteTasks = role === 'admin'

  const [tasks, setTasks] = useState([])
  const [projects, setProjects] = useState([])
  const [employees, setEmployees] = useState([])

  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [summarizing, setSummarizing] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const results = await Promise.all([
        apiRequest('tasks'),
        apiRequest('projects'),
        apiRequest('employees'),
      ])

      setTasks(Array.isArray(results[0]) ? results[0] : results[0].tasks || [])
      setProjects(Array.isArray(results[1]) ? results[1] : results[1].projects || [])
      setEmployees(Array.isArray(results[2]) ? results[2] : results[2].employees || [])
    } catch (err) {
      setError(`${err.message}. Check that the API server and MongoDB are running.`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const refresh = () => { void loadData() }
    window.addEventListener('pulseworks:data-changed', refresh)
    const timeoutId = window.setTimeout(() => {
      void loadData()
    }, 0)

    return () => { window.clearTimeout(timeoutId); window.removeEventListener('pulseworks:data-changed', refresh) }
  }, [loadData])

  const openCreate = () => {
    if (!canManageTasks) return

    setEditingId(null)
    setForm(emptyForm)
    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  const openEdit = (task) => {
    setEditingId(task._id)

    setForm({
      title: task.title || '',
      description: task.description || '',
      project: getId(task.project),
      assignedTo: getId(task.assignedTo),
      priority: task.priority || 'medium',
      status: task.status || 'todo',
      dueDate: task.dueDate
        ? new Date(task.dueDate).toISOString().slice(0, 10)
        : '',
    })

    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  const summarizeDescription = async () => {
    if (!form.description.trim()) { setError('Enter a task description before generating a summary.'); return }
    setSummarizing(true); setError('')
    try {
      const response = await apiRequest('ai', '/summarize', { method: 'POST', body: JSON.stringify({ description: form.description }) })
      setForm(previous => ({ ...previous, description: response.summary || previous.description }))
    } catch (err) { setError(err.message) } finally { setSummarizing(false) }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    setError('')
    if (canManageTasks) {
      const validation = taskSchema.safeParse(form)
      if (!validation.success) { setError(validation.error.issues[0]?.message || 'Please check the task fields.'); return }
    }
    setSaving(true)

    try {
      const body = canManageTasks
        ? form
        : { status: form.status }

      await apiRequest(
        'tasks',
        editingId ? `/${editingId}` : '',
        {
          method: editingId ? 'PUT' : 'POST',
          body: JSON.stringify(body),
        }
      )

      closeModal()
      setSuccess(editingId ? 'Task updated successfully.' : 'Task created successfully.')

      await loadData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (task) => {
    if (!canDeleteTasks) return

    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) {
      return
    }

    setError('')
    setSuccess('')

    try {
      await apiRequest('tasks', `/${task._id}`, {
        method: 'DELETE',
      })

      setSuccess('Task deleted successfully.')
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  const filteredTasks = tasks.filter(task => {
    const assignedName =
      typeof task.assignedTo === 'object'
        ? task.assignedTo.name
        : ''

    const projectName =
      typeof task.project === 'object'
        ? task.project.name
        : ''

    const matchesSearch = [
      task.title,
      task.description,
      assignedName,
      projectName,
    ]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesStatus =
      statusFilter === 'all' || task.status === statusFilter

    const matchesPriority =
      priorityFilter === 'all' || task.priority === priorityFilter

    return matchesSearch && matchesStatus && matchesPriority
  })

  const statusLabels = {
    todo: 'To do',
    'in-progress': 'In progress',
    review: 'Review',
    completed: 'Completed',
  }

  const statusColors = {
    todo: 'bg-slate-100 text-slate-700',
    'in-progress': 'bg-blue-100 text-blue-700',
    review: 'bg-amber-100 text-amber-700',
    completed: 'bg-emerald-100 text-emerald-700',
  }

  const priorityColors = {
    low: 'bg-slate-100 text-slate-600',
    medium: 'bg-blue-100 text-blue-700',
    high: 'bg-orange-100 text-orange-700',
    urgent: 'bg-red-100 text-red-700',
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <div>
            <Link
              to="/"
              className="mb-2 inline-flex items-center gap-2 text-xs font-medium text-slate-500 hover:text-indigo-600"
            >
              <ArrowLeft size={14} />
              Back to website
            </Link>

            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
              Task Management
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Create, assign, and track project tasks.
            </p>
          </div>

          {canManageTasks && (
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus size={17} />
              Add task
            </button>
          )}
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Total tasks', tasks.length],
            ['To do', tasks.filter(t => t.status === 'todo').length],
            ['In progress', tasks.filter(t => t.status === 'in-progress').length],
            ['Completed', tasks.filter(t => t.status === 'completed').length],
          ].map(([label, count]) => (
            <div
              key={label}
              className="rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {label}
                </p>
                <ClipboardList className="text-indigo-500" size={20} />
              </div>

              <p className="mt-3 text-3xl font-semibold text-slate-950">
                {count}
              </p>
            </div>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            {success}
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  All tasks
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {filteredTasks.length} task(s)
                </p>
              </div>

              <button
                onClick={loadData}
                aria-label="Refresh tasks"
                className="grid size-10 place-items-center self-end rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 sm:self-auto"
              >
                <RefreshCw size={16} />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search tasks..."
                  className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="h-10 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500"
              >
                <option value="all">All statuses</option>
                <option value="todo">To do</option>
                <option value="in-progress">In progress</option>
                <option value="review">Review</option>
                <option value="completed">Completed</option>
              </select>

              <select
                value={priorityFilter}
                onChange={e => setPriorityFilter(e.target.value)}
                className="h-10 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500"
              >
                <option value="all">All priorities</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Task</th>
                  <th className="px-5 py-3 font-semibold">Project</th>
                  <th className="px-5 py-3 font-semibold">Assigned to</th>
                  <th className="px-5 py-3 font-semibold">Priority</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Due date</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-14 text-center text-slate-500">
                      <LoaderCircle className="mx-auto mb-2 animate-spin" />
                      Loading tasks...
                    </td>
                  </tr>
                ) : filteredTasks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-14 text-center text-slate-500">
                      No tasks found.
                    </td>
                  </tr>
                ) : (
                  filteredTasks.map(task => (
                    <tr key={task._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900">
                          {task.title}
                        </p>
                        <p className="mt-1 max-w-xs truncate text-xs text-slate-500">
                          {task.description || 'No description'}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {typeof task.project === 'object'
                          ? task.project?.name || '—'
                          : '—'}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {typeof task.assignedTo === 'object'
                          ? task.assignedTo?.name || '—'
                          : '—'}
                      </td>

                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${priorityColors[task.priority] || priorityColors.medium}`}>
                          {task.priority || 'medium'}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusColors[task.status] || statusColors.todo}`}>
                          {statusLabels[task.status] || task.status}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {formatDate(task.dueDate)}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => openEdit(task)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:border-indigo-200 hover:text-indigo-600"
                          >
                            <Pencil size={14} />
                            {canManageTasks ? 'Edit' : 'Update status'}
                          </button>

                          {canDeleteTasks && (
                            <button
                              onClick={() => handleDelete(task)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-100 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={14} />
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4"
          onMouseDown={e => {
            if (e.target === e.currentTarget) closeModal()
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-form-title"
            className="my-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2
                  id="task-form-title"
                  className="text-xl font-semibold text-slate-950"
                >
                  {editingId
                    ? canManageTasks ? 'Update task' : 'Update task status'
                    : 'Create task'}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {canManageTasks
                    ? 'Enter the task details below.'
                    : 'Choose the current status of your task.'}
                </p>
              </div>

              <button
                onClick={closeModal}
                aria-label="Close"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {canManageTasks && (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Task title *
                    </span>
                    <input
                      required
                      minLength={2}
                      maxLength={150}
                      value={form.title}
                      onChange={e => setForm({ ...form, title: e.target.value })}
                      placeholder="e.g. Build employee dashboard"
                      className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Description
                    </span>
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={form.description}
                      onChange={e => setForm({ ...form, description: e.target.value })}
                      placeholder="Describe the task..."
                      className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-indigo-500"
                    />
                    <button type="button" onClick={summarizeDescription} disabled={summarizing || !form.description.trim()} className="mt-2 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-medium text-indigo-700 disabled:opacity-50">{summarizing ? 'Generating summary...' : 'Generate AI summary'}</button>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Project *
                    </span>
                    <select
                      required
                      value={form.project}
                      onChange={e => setForm({ ...form, project: e.target.value })}
                      className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500"
                    >
                      <option value="">Select a project</option>
                      {projects.map(project => (
                        <option key={project._id} value={project._id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Assign to *
                    </span>
                    <select
                      required
                      value={form.assignedTo}
                      onChange={e => setForm({ ...form, assignedTo: e.target.value })}
                      className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500"
                    >
                      <option value="">Select an employee</option>
                      {employees.map(employee => (
                        <option key={employee._id} value={employee._id}>
                          {employee.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="mb-1.5 block text-sm font-medium text-slate-700">
                        Priority
                      </span>
                      <select
                        value={form.priority}
                        onChange={e => setForm({ ...form, priority: e.target.value })}
                        className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1.5 block text-sm font-medium text-slate-700">
                        Due date
                      </span>
                      <input
                        type="date"
                        value={form.dueDate}
                        onChange={e => setForm({ ...form, dueDate: e.target.value })}
                        className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500"
                      />
                    </label>
                  </div>
                </>
              )}

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Status
                </span>
                <select
                  value={form.status}
                  onChange={e => setForm({ ...form, status: e.target.value })}
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="todo">To do</option>
                  <option value="in-progress">In progress</option>
                  <option value="review">Review</option>
                  <option value="completed">Completed</option>
                </select>
              </label>

              {error && (
                <p className="text-sm text-red-600">{error}</p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>

                <button
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create task'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}