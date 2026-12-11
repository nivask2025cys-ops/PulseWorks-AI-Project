import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'

import { AdminRoute } from './components/AdminRoute.jsx'

import { HomePage } from './pages/HomePage.jsx'
import { LoginPage, RegisterPage } from './pages/AuthPages.jsx'
import { EmployeesPage } from './pages/EmployeesPage.jsx'
import { AIChatPage } from './pages/AIChatPage.jsx'
import { AdminDashboardPage } from './pages/AdminDashboardPage.jsx'
import { UserManagementPage } from './pages/UserManagementPage.jsx'
import { TasksPage } from './pages/TasksPage.jsx'
import { TeamsPage } from './pages/TeamsPage.jsx'
import { ProjectsPage } from './pages/ProjectsPage.jsx'
import { DocumentsPage } from './pages/DocumentsPage.jsx'
import { NotificationCenter } from './components/NotificationCenter.jsx'

function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      document.querySelector(hash)?.scrollIntoView({
        behavior: 'smooth',
      })
    } else {
      window.scrollTo(0, 0)
    }
  }, [pathname, hash])

  return null
}

export function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <NotificationCenter />

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route path="/employees" element={<EmployeesPage />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/tasks" element={<TasksPage />} />

        <Route path="/ai-chat" element={<AIChatPage />} />

        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/users" element={<UserManagementPage />} />
        </Route>

        <Route path="*" element={<HomePage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App