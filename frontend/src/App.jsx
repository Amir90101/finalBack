import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'

import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import VerifyEmailPage from './pages/VerifyEmailPage'
import DashboardPage from './pages/DashboardPage'
import ProductsPage from './pages/ProductsPage'
import InventoryPage from './pages/InventoryPage'
import LocationsPage from './pages/LocationsPage'
import SuppliersPage from './pages/SuppliersPage'
import SalesPage from './pages/SalesPage'
import TransfersPage from './pages/TransfersPage'
import UsersPage from './pages/UsersPage'
import ShopPage from './pages/ShopPage'

function RootRedirect() {
  const { user } = useAuth()
  if (user?.role === 'USER') return <Navigate to="/shop" replace />
  return <Navigate to="/dashboard" replace />
}

export default function App() {
  const { loading } = useAuth()
  if (loading) return <div className="app-loader"><div className="spinner" /></div>

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/locations" element={<LocationsPage />} />
          <Route path="/suppliers" element={<SuppliersPage />} />
          <Route path="/sales" element={<SalesPage />} />
          <Route path="/transfers" element={<TransfersPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/shop" element={<ShopPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
