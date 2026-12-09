import { lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import RequireAuth from './auth/RequireAuth'
import RequirePermission from './auth/RequirePermission'
import { RowsSkeleton } from './components/Skeleton'
import { SkipLink } from './components/SkipLink'
import { DASHBOARD_SCREENS } from './dashboard/screens'
import ComingSoon from './pages/dashboard/ComingSoon'
import DashboardHome from './pages/dashboard/DashboardHome'
import DashboardLayout from './pages/dashboard/DashboardLayout'
import InventoryPage from './pages/dashboard/inventory/InventoryPage'
import OrdersPage from './pages/dashboard/orders/OrdersPage'
import CartPage from './pages/CartPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import VerifyEmailPage from './pages/VerifyEmailPage'
import NotFoundPage from './pages/NotFoundPage'
import StorefrontPage from './pages/StorefrontPage'
import RequireShopperAuth from './auth/RequireShopperAuth'
import ShopperAccountPage from './pages/shopper/ShopperAccountPage'
import ShopperOrdersPage from './pages/shopper/ShopperOrdersPage'
import PasswordRecoveryPage from './pages/PasswordRecoveryPage'
import InvitationPage from './pages/InvitationPage'

const CatalogAdminPage = lazy(() => import('./pages/dashboard/catalog/CatalogAdminPage'))
const AdminReportsPage = lazy(() => import('./pages/dashboard/reports/AdminReportsPage'))
const AdminStoresPage = lazy(() => import('./pages/dashboard/stores/AdminStoresPage'))
const AdminUsersPage = lazy(() => import('./pages/dashboard/users/AdminUsersPage'))
const AdminAuditPage = lazy(() => import('./pages/dashboard/audit/AdminAuditPage'))
const ApplicationReviewPage = lazy(() => import('./pages/dashboard/applications/ApplicationReviewPage'))
const DeliveriesPage = lazy(() => import('./pages/dashboard/deliveries/DeliveriesPage'))
const StoreStaffPage = lazy(() => import('./pages/dashboard/stores/StoreStaffPage'))
const PickupConfigPage = lazy(() => import('./pages/dashboard/stores/PickupConfigPage'))
const PaymentsPage = lazy(() => import('./pages/dashboard/payments/PaymentsPage'))
const StoreApplicationPage = lazy(() => import('./pages/storeApplication/StoreApplicationPage'))
const StoreApplicationStatusPage = lazy(() => import('./pages/storeApplication/StoreApplicationStatusPage'))
const LegalTextPage = lazy(() => import('./pages/storeApplication/LegalTextPage'))

function DashboardLoading() {
  const { t } = useTranslation()
  return <RowsSkeleton label={t('adminContent.loading')} />
}

/** Fallback of the public lazy pages (the store application): neutral text, not the dashboard's. */
function PublicLoading() {
  const { t } = useTranslation()
  return <RowsSkeleton className="page-container py-10" label={t('storeApplication.pageLoading')} />
}

/** Screens that are built (the rest show the placeholder). The optional `:id` keeps the orders list mounted while an order opens. */
const BUILT_SCREENS: Record<string, { path: string; element: ReactNode }> = {
  'pedidos-sucursal': { path: 'sucursal/pedidos/:id?', element: <OrdersPage /> },
  inventario: { path: 'sucursal/inventario', element: <InventoryPage /> },
  productos: { path: 'admin/catalogo', element: <Suspense fallback={<DashboardLoading />}><CatalogAdminPage /></Suspense> },
  reportes: { path: 'admin/reportes', element: <Suspense fallback={<DashboardLoading />}><AdminReportsPage /></Suspense> },
  sucursales: { path: 'admin/sucursales', element: <Suspense fallback={<DashboardLoading />}><AdminStoresPage /></Suspense> },
  personal: { path: 'sucursal/personal', element: <Suspense fallback={<DashboardLoading />}><StoreStaffPage /></Suspense> },
  'sucursales-owner': { path: 'sucursal/sucursales', element: <Suspense fallback={<DashboardLoading />}><PickupConfigPage /></Suspense> },
  pagos: { path: 'sucursal/pagos', element: <Suspense fallback={<DashboardLoading />}><PaymentsPage /></Suspense> },
  usuarios: { path: 'admin/usuarios', element: <Suspense fallback={<DashboardLoading />}><AdminUsersPage /></Suspense> },
  auditoria: { path: 'admin/auditoria', element: <Suspense fallback={<DashboardLoading />}><AdminAuditPage /></Suspense> },
  'solicitudes-tiendas': { path: 'admin/solicitudes/:id?', element: <Suspense fallback={<DashboardLoading />}><ApplicationReviewPage /></Suspense> },
  entregas: { path: 'reparto/entregas', element: <Suspense fallback={<DashboardLoading />}><DeliveriesPage /></Suspense> },
}

/** Keeps the query string (if any) when sending the owner to the payments screen inside the dashboard. */
function PaymentsReturnRedirect() {
  const { search } = useLocation()
  return <Navigate to={{ pathname: '/app/sucursal/pagos', search }} replace />
}

function App() {
  return (
    <AuthProvider>
      <SkipLink />
      <Routes>
        <Route path="/" element={<StorefrontPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registro" element={<RegisterPage />} />
        <Route path="/register" element={<Navigate to="/registro" replace />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/password-recovery" element={<PasswordRecoveryPage />} />
        <Route path="/reset-password" element={<PasswordRecoveryPage />} />
        <Route path="/registrar-tienda" element={<Suspense fallback={<PublicLoading />}><StoreApplicationPage /></Suspense>} />
        <Route path="/registrar-tienda/estado" element={<Suspense fallback={<PublicLoading />}><StoreApplicationStatusPage /></Suspense>} />
        {/* Where Stripe sends an owner back (the dashboard link's refresh URL); the screen lives under /app. */}
        <Route path="/sucursal/pagos" element={<PaymentsReturnRedirect />} />
        <Route path="/invitacion/:token" element={<InvitationPage />} />
        <Route path="/legal/:kind" element={<Suspense fallback={<PublicLoading />}><LegalTextPage /></Suspense>} />
        <Route path="/carrito" element={<RequireShopperAuth><CartPage /></RequireShopperAuth>} />
        <Route path="/cuenta" element={<RequireShopperAuth><ShopperAccountPage /></RequireShopperAuth>} />
        <Route path="/mis-pedidos/:id?" element={<RequireShopperAuth><ShopperOrdersPage /></RequireShopperAuth>} />
        <Route path="/app" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
          <Route index element={<DashboardHome />} />
          {DASHBOARD_SCREENS.map((screen) => {
            const built = BUILT_SCREENS[screen.id]
            return (
              <Route
                key={screen.id}
                path={built?.path ?? screen.path.slice(1)}
                element={<RequirePermission permission={screen.permission}>{built?.element ?? <ComingSoon screenId={screen.id} />}</RequirePermission>}
              />
            )
          })}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="*" element={<main><NotFoundPage /></main>} />
      </Routes>
    </AuthProvider>
  )
}

export default App
