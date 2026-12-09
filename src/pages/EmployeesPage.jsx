import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  BriefcaseBusiness,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')

const emptyForm = {
  name: '',
  email: '',
  position: '',
  department: '',
  photoUrl: '',
  photoPublicId: '',
}

// Read role from the JWT for UI display only.
// Backend authorization remains the actual security boundary.
function getCurrentUserRole() {
  try {
    const token = window.sessionStorage.getItem('pulseworks_token')
    if (!token) return ''

    const payload = token.split('.')[1]
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const decoded = JSON.parse(atob(normalized))

    return decoded.role || ''
  } catch {
    return ''
  }
}

async function apiRequest(path = '', options = {}) {
  const token = window.sessionStorage.getItem('pulseworks_token')

  const response = await fetch(`${API}/employees${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong')
  }

  return data
}

async function uploadEmployeeImage(file) {
  const token = window.sessionStorage.getItem('pulseworks_token')
  const formData = new FormData()

  formData.append('image', file)

  const response = await fetch(`${API}/uploads/image`, {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data.error || 'Image upload failed')
  }

  return data
}

export function EmployeesPage() {
  const role = getCurrentUserRole()

  const canManageEmployees = ['admin', 'hr'].includes(role)
  const canDeleteEmployees = role === 'admin'

  const [employees, setEmployees] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [uploading, setUploading] = useState(false)

  const loadEmployees = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      setEmployees(await apiRequest())
    } catch (err) {
      setError(`${err.message}. Check that the API server and MongoDB are running.`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadEmployees()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [loadEmployees])

  const openCreate = () => {
    if (!canManageEmployees) return

    setEditingId(null)
    setForm(emptyForm)
    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  const openEdit = (employee) => {
    if (!canManageEmployees) return

    setEditingId(employee._id)

    setForm({
      name: employee.name || '',
      email: employee.email || '',
      position: employee.position || '',
      department: employee.department || '',
      photoUrl: employee.photoUrl || '',
      photoPublicId: employee.photoPublicId || '',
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

  const handleImageChange = async (event) => {
    if (!canManageEmployees) return

    const file = event.target.files?.[0]
    if (!file) return

    setUploading(true)
    setError('')

    try {
      const uploaded = await uploadEmployeeImage(file)

      setForm(current => ({
        ...current,
        photoUrl: uploaded.url,
        photoPublicId: uploaded.publicId,
      }))
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
      event.target.value = ''
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!canManageEmployees) return

    setSaving(true)
    setError('')

    try {
      await apiRequest(editingId ? `/${editingId}` : '', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(form),
      })

      closeModal()

      setSuccess(
        editingId
          ? 'Employee details updated.'
          : 'Employee added successfully.'
      )

      await loadEmployees()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (employee) => {
    if (!canDeleteEmployees) return

    if (!window.confirm(`Delete ${employee.name}? This action cannot be undone.`)) {
      return
    }

    setError('')
    setSuccess('')

    try {
      await apiRequest(`/${employee._id}`, {
        method: 'DELETE',
      })

      setSuccess(`${employee.name} was deleted.`)
      await loadEmployees()
    } catch (err) {
      setError(err.message)
    }
  }

  const filtered = employees.filter(employee =>
    [
      employee.name,
      employee.email,
      employee.position,
      employee.department,
    ]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  const columnCount = canManageEmployees ? 4 : 3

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
              Employee Management
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              View and manage employee records.
            </p>
          </div>

          {canManageEmployees && (
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus size={17} />
              Add employee
            </button>
          )}
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Total employees
              </p>
              <Users className="text-indigo-500" size={20} />
            </div>

            <p className="mt-3 text-3xl font-semibold text-slate-950">
              {employees.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Departments represented
              </p>
              <BriefcaseBusiness className="text-violet-500" size={20} />
            </div>

            <p className="mt-3 text-3xl font-semibold text-slate-950">
              {new Set(employees.map(e => e.department).filter(Boolean)).size}
            </p>
          </div>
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
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <h2 className="font-semibold text-slate-900">
                All employees
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {filtered.length} record(s)
              </p>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1 sm:w-72">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />

                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search employees..."
                  className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <button
                onClick={loadEmployees}
                aria-label="Refresh employees"
                className="grid size-10 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <RefreshCw size={16} />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Employee</th>
                  <th className="px-5 py-3 font-semibold">Position</th>
                  <th className="px-5 py-3 font-semibold">Department</th>

                  {canManageEmployees && (
                    <th className="px-5 py-3 text-right font-semibold">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={columnCount}
                      className="px-5 py-14 text-center text-slate-500"
                    >
                      <LoaderCircle className="mx-auto mb-2 animate-spin" />
                      Loading employees...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columnCount}
                      className="px-5 py-14 text-center text-slate-500"
                    >
                      {employees.length
                        ? 'No matching employees found.'
                        : 'No employees yet.'}
                    </td>
                  </tr>
                ) : (
                  filtered.map(employee => (
                    <tr
                      key={employee._id}
                      className="hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {employee.photoUrl ? (
                            <img
                              src={employee.photoUrl}
                              alt=""
                              className="size-10 rounded-full object-cover"
                            />
                          ) : (
                            <span className="grid size-10 place-items-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                              {employee.name?.charAt(0)?.toUpperCase() || '?'}
                            </span>
                          )}

                          <div>
                            <p className="font-medium text-slate-900">
                              {employee.name}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {employee.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {employee.position || '—'}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {employee.department || '—'}
                      </td>

                      {canManageEmployees && (
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => openEdit(employee)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:border-indigo-200 hover:text-indigo-600"
                            >
                              <Pencil size={14} />
                              Edit
                            </button>

                            {canDeleteEmployees && (
                              <button
                                onClick={() => handleDelete(employee)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-red-100 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                              >
                                <Trash2 size={14} />
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {modalOpen && canManageEmployees && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onMouseDown={e => {
            if (e.target === e.currentTarget) closeModal()
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-form-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2
                  id="employee-form-title"
                  className="text-xl font-semibold text-slate-950"
                >
                  {editingId ? 'Update employee' : 'Add employee'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter the employee details below.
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
              <div>
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Employee photo
                </span>

                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 p-3 hover:border-indigo-400">
                  {form.photoUrl ? (
                    <img
                      src={form.photoUrl}
                      alt="Employee preview"
                      className="size-14 rounded-full object-cover"
                    />
                  ) : (
                    <span className="grid size-14 place-items-center rounded-full bg-slate-100 text-slate-400">
                      <ImagePlus size={22} />
                    </span>
                  )}

                  <span>
                    <span className="block text-sm font-medium text-slate-700">
                      {uploading
                        ? 'Uploading...'
                        : form.photoUrl
                          ? 'Change photo'
                          : 'Choose photo'}
                    </span>

                    <span className="mt-1 block text-xs text-slate-500">
                      JPEG, PNG or WebP, up to 5 MB
                    </span>
                  </span>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              </div>

              {[
                ['name', 'Full name', 'e.g. Alex Morgan'],
                ['email', 'Email address', 'alex@company.com'],
                ['position', 'Position', 'e.g. Software Engineer'],
                ['department', 'Department', 'e.g. Engineering'],
              ].map(([key, label, placeholder]) => (
                <label key={key} className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    {label}
                    {key === 'name' || key === 'email' ? ' *' : ''}
                  </span>

                  <input
                    type={key === 'email' ? 'email' : 'text'}
                    required={key === 'name' || key === 'email'}
                    value={form[key]}
                    onChange={e =>
                      setForm(current => ({
                        ...current,
                        [key]: e.target.value,
                      }))
                    }
                    placeholder={placeholder}
                    className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50"
                  />
                </label>
              ))}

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
                  disabled={saving || uploading}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Save changes'
                      : 'Create employee'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}