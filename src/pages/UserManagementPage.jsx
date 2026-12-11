import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

const API_URL = (
  import.meta.env.VITE_API_URL || '/api'
).replace(/\/$/, '') + '/users'

export function UserManagementPage() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')

  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 0,
    limit: 10,
  })

  const token = window.sessionStorage.getItem('pulseworks_token')

  const fetchUsers = useCallback(async () => {
    if (!token) {
      setError('Please log in as an administrator.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
      })

      if (search.trim()) params.set('search', search.trim())
      if (role) params.set('role', role)
      if (status) params.set('status', status)

      const response = await fetch(`${API_URL}?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to load users.')
      }

      setUsers(data.users || [])
      setPagination(data.pagination || {
        total: 0,
        totalPages: 0,
        limit: 10,
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [token, page, search, role, status])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers()
    }, 300)

    return () => clearTimeout(timer)
  }, [fetchUsers])

  async function updateUser(id, endpoint, body, successMessage) {
    setError('')
    setMessage('')

    try {
      const response = await fetch(`${API_URL}/${id}/${endpoint}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to update user.')
      }

      setMessage(successMessage)
      await fetchUsers()
    } catch (err) {
      setError(err.message)
    }
  }

  async function deleteUser(user) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${user.name}? This action cannot be undone.`
    )

    if (!confirmed) return

    setError('')
    setMessage('')

    try {
      const response = await fetch(`${API_URL}/${user.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to delete user.')
      }

      setMessage('User deleted successfully.')
      await fetchUsers()
    } catch (err) {
      setError(err.message)
    }
  }

  function handleFilterChange(setter) {
    return (event) => {
      setter(event.target.value)
      setPage(1)
    }
  }

  const styles = {
    page: {
      minHeight: '100vh',
      background: '#f4f6fa',
      padding: '32px 20px',
      fontFamily: 'Arial, sans-serif',
      color: '#202938',
    },
    container: {
      maxWidth: '1200px',
      margin: '0 auto',
    },
    header: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '15px',
      marginBottom: '25px',
    },
    title: {
      fontSize: '28px',
      margin: '0 0 8px',
    },
    subtitle: {
      color: '#687386',
      margin: 0,
    },
    backButton: {
      background: '#202938',
      color: 'white',
      padding: '11px 18px',
      borderRadius: '7px',
      textDecoration: 'none',
    },
    card: {
      background: 'white',
      padding: '22px',
      borderRadius: '12px',
      boxShadow: '0 2px 12px rgba(0,0,0,0.05)',
      marginBottom: '20px',
    },
    filters: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
      gap: '12px',
    },
    input: {
      width: '100%',
      boxSizing: 'border-box',
      padding: '12px',
      border: '1px solid #d8dee8',
      borderRadius: '7px',
      fontSize: '14px',
      background: 'white',
    },
    tableWrapper: {
      overflowX: 'auto',
    },
    table: {
      width: '100%',
      borderCollapse: 'collapse',
      minWidth: '850px',
    },
    th: {
      textAlign: 'left',
      padding: '14px 12px',
      borderBottom: '1px solid #e5e9f0',
      color: '#687386',
      fontSize: '13px',
    },
    td: {
      padding: '14px 12px',
      borderBottom: '1px solid #edf0f4',
      fontSize: '14px',
    },
    button: {
      border: 'none',
      borderRadius: '6px',
      padding: '8px 11px',
      cursor: 'pointer',
      margin: '3px',
      fontSize: '12px',
    },
    pagination: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '12px',
      marginTop: '20px',
    },
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <h1 style={styles.title}>User Management</h1>
            <p style={styles.subtitle}>
              Manage user accounts, roles and account status.
            </p>
          </div>

          <Link to="/admin" style={styles.backButton}>
            Back to Dashboard
          </Link>
        </header>

        <section style={styles.card}>
          <h3 style={{ marginTop: 0 }}>Search and Filters</h3>

          <div style={styles.filters}>
            <input
              style={styles.input}
              type="search"
              placeholder="Search name or email..."
              value={search}
              onChange={handleFilterChange(setSearch)}
            />

            <select
              style={styles.input}
              value={role}
              onChange={handleFilterChange(setRole)}
            >
              <option value="">All Roles</option>
              <option value="admin">Admin</option>
              <option value="hr">HR</option>
              <option value="manager">Manager</option>
              <option value="employee">Employee</option>
            </select>

            <select
              style={styles.input}
              value={status}
              onChange={handleFilterChange(setStatus)}
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </section>

        {error && (
          <div style={{
            ...styles.card,
            color: '#b42318',
            background: '#fff0ee',
          }}>
            {error}
          </div>
        )}

        {message && (
          <div style={{
            ...styles.card,
            color: '#16703c',
            background: '#edfff3',
          }}>
            {message}
          </div>
        )}

        <section style={styles.card}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: '18px',
          }}>
            <h3 style={{ margin: 0 }}>Registered Users</h3>
            <span style={{ color: '#687386' }}>
              Total users: {pagination.total}
            </span>
          </div>

          {loading ? (
            <p>Loading users...</p>
          ) : users.length === 0 ? (
            <p>No users found.</p>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Name</th>
                    <th style={styles.th}>Email</th>
                    <th style={styles.th}>Role</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Registered</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td style={styles.td}>{user.name}</td>
                      <td style={styles.td}>{user.email}</td>

                      <td style={styles.td}>
                        <select
                          style={{
                            ...styles.input,
                            minWidth: '110px',
                          }}
                          value={user.role}
                          disabled={user.id === getCurrentUserId()}
                          onChange={(event) =>
                            updateUser(
                              user.id,
                              'role',
                              { role: event.target.value },
                              'User role updated successfully.'
                            )
                          }
                        >
                          <option value="admin">Admin</option>
                          <option value="hr">HR</option>
              <option value="manager">Manager</option>
                          <option value="employee">Employee</option>
                        </select>
                      </td>

                      <td style={styles.td}>
                        <span style={{
                          color: user.isActive ? '#16703c' : '#b42318',
                          fontWeight: 'bold',
                        }}>
                          {user.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td style={styles.td}>
                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleDateString()
                          : 'N/A'}
                      </td>

                      <td style={styles.td}>
                        <button
                          style={{
                            ...styles.button,
                            background: user.isActive ? '#fff0d9' : '#e4f8eb',
                            color: user.isActive ? '#995b00' : '#16703c',
                          }}
                          disabled={user.id === getCurrentUserId()}
                          onClick={() =>
                            updateUser(
                              user.id,
                              'status',
                              { isActive: !user.isActive },
                              `User ${user.isActive ? 'deactivated' : 'activated'} successfully.`
                            )
                          }
                        >
                          {user.isActive ? 'Deactivate' : 'Activate'}
                        </button>

                        <button
                          style={{
                            ...styles.button,
                            background: '#ffeded',
                            color: '#b42318',
                          }}
                          disabled={user.id === getCurrentUserId()}
                          onClick={() => deleteUser(user)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={styles.pagination}>
            <span>
              Page {page} of {Math.max(1, pagination.totalPages)}
            </span>

            <div>
              <button
                style={{
                  ...styles.button,
                  background: '#e8edf5',
                  color: '#202938',
                }}
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => current - 1)}
              >
                Previous
              </button>

              <button
                style={{
                  ...styles.button,
                  background: '#202938',
                  color: 'white',
                }}
                disabled={
                  loading ||
                  page >= pagination.totalPages ||
                  pagination.totalPages === 0
                }
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

function getCurrentUserId() {
  try {
    const token = window.sessionStorage.getItem('pulseworks_token')
    if (!token) return null

    const payload = JSON.parse(
      window.atob(token.split('.')[1])
    )

    return payload.sub || null
  } catch {
    return null
  }
}