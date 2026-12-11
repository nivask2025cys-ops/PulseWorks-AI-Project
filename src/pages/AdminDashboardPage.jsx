import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Users,
  Bot,
  ShieldCheck,
  LogOut,
  UserCog,
  ArrowRight,
  UserCheck,
  UserX,
  ClipboardList,
  FolderKanban,
  UsersRound,
} from 'lucide-react'

const API_URL = (
  import.meta.env.VITE_API_URL || '/api'
).replace(/\/$/, '') + '/users'

const dashboardItems = [
  {
    title: 'Employee Management',
    description: 'View and manage employee records.',
    icon: Users,
    path: '/employees',
  },
  {
    title: 'Task Management',
    description: 'Create, assign, update and manage employee tasks.',
    icon: ClipboardList,
    path: '/tasks',
  },
  {
    title: 'Project Management',
    description: 'Create projects, assign teams and track project progress.',
    icon: FolderKanban,
    path: '/projects',
  },
  {
    title: 'Team Management',
    description: 'Create teams, assign team leaders and manage members.',
    icon: UsersRound,
    path: '/teams',
  },
  {
    title: 'Gemini AI Assistant',
    description: 'Open the AI assistant and chat with Gemini.',
    icon: Bot,
    path: '/ai-chat',
  },
  {
    title: 'User & Role Management',
    description: 'Manage user accounts and access roles.',
    icon: UserCog,
    path: '/admin/users',
  },
  {
    title: 'Security Settings',
    description: 'Manage application security settings.',
    icon: ShieldCheck,
    path: '/admin/security',
  },
]

export function AdminDashboardPage() {
  const navigate = useNavigate()

  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    inactiveUsers: 0,
    administrators: 0,
    hrUsers: 0,
    employees: 0,
    loading: true,
  })

  useEffect(() => {
    async function fetchStats() {
      try {
        const token = window.sessionStorage.getItem('pulseworks_token')

        const response = await fetch(`${API_URL}/stats`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!response.ok) {
          throw new Error('Unable to load dashboard statistics.')
        }

        const data = await response.json()

        setStats({
          ...data,
          loading: false,
        })
      } catch (error) {
        console.error(error.message)

        setStats((previous) => ({
          ...previous,
          loading: false,
        }))
      }
    }

    fetchStats()
  }, [])

  function handleLogout() {
    window.sessionStorage.removeItem('pulseworks_token')
    navigate('/login', { replace: true })
  }

  const statCards = [
    {
      title: 'Total Users',
      value: stats.totalUsers,
      icon: Users,
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      title: 'Active Users',
      value: stats.activeUsers,
      icon: UserCheck,
      color: 'bg-green-50 text-green-600',
    },
    {
      title: 'Inactive Users',
      value: stats.inactiveUsers,
      icon: UserX,
      color: 'bg-red-50 text-red-600',
    },
    {
      title: 'Administrators',
      value: stats.administrators,
      icon: ShieldCheck,
      color: 'bg-purple-50 text-purple-600',
    },
  ]

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="flex items-center justify-between border-b bg-white px-6 py-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            PulseWorks AI
          </h1>
          <p className="text-sm text-slate-500">
            Administration Dashboard
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          <LogOut size={17} />
          Logout
        </button>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-8">
          <p className="text-sm font-medium text-indigo-600">
            ADMIN PANEL
          </p>

          <h2 className="mt-2 text-3xl font-bold text-slate-900">
            Welcome, Admin
          </h2>

          <p className="mt-2 text-slate-500">
            Manage your workforce, projects, tasks, teams, AI tools and security.
          </p>
        </div>

        {/* Dashboard Statistics */}
        <div className="mb-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((card) => {
            const Icon = card.icon

            return (
              <div
                key={card.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div
                  className={`mb-4 flex size-11 items-center justify-center rounded-xl ${card.color}`}
                >
                  <Icon size={22} />
                </div>

                <p className="text-sm text-slate-500">
                  {card.title}
                </p>

                <h3 className="mt-1 text-3xl font-bold text-slate-900">
                  {stats.loading ? '...' : card.value}
                </h3>
              </div>
            )
          })}
        </div>

        {/* Additional Statistics */}
        <div className="mb-10 grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">
              HR Users
            </p>
            <h3 className="mt-2 text-2xl font-bold text-slate-900">
              {stats.loading ? '...' : stats.hrUsers}
            </h3>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">
              Employee Accounts
            </p>
            <h3 className="mt-2 text-2xl font-bold text-slate-900">
              {stats.loading ? '...' : stats.employees}
            </h3>
          </div>
        </div>

        {/* Management Sections */}
        <h3 className="mb-5 text-xl font-bold text-slate-900">
          Management Sections
        </h3>

        <div className="grid gap-5 sm:grid-cols-2">
          {dashboardItems.map((item) => {
            const Icon = item.icon

            return (
              <button
                key={item.title}
                onClick={() => navigate(item.path)}
                className="group rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >
                <div className="mb-5 flex size-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Icon size={24} />
                </div>

                <h3 className="text-lg font-semibold text-slate-900">
                  {item.title}
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  {item.description}
                </p>

                <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-indigo-600">
                  Open section
                  <ArrowRight
                    size={16}
                    className="transition group-hover:translate-x-1"
                  />
                </div>
              </button>
            )
          })}
        </div>
      </section>
    </main>
  )
}