import { Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import RequireAuth from './auth/RequireAuth'
import RequirePermission from './auth/RequirePermission'
import { DASHBOARD_SCREENS } from './dashboard/screens'
import ComingSoon from './pages/dashboard/ComingSoon'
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
          {DASHBOARD_SCREENS.map((screen) => (
            <Route
              key={screen.id}
              path={screen.path.slice(1)}
              element={<RequirePermission permission={screen.permission}><ComingSoon screenId={screen.id} /></RequirePermission>}
            />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  )
}

export default App
