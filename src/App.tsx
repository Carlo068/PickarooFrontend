import { Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import RequireAuth from './auth/RequireAuth'
import DashboardHome from './pages/dashboard/DashboardHome'
import DashboardLayout from './pages/dashboard/DashboardLayout'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import StorefrontPage from './pages/StorefrontPage'

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<StorefrontPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/app" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
          <Route index element={<DashboardHome />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  )
}

export default App
