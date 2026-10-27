import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAppStore } from '@/store'
import { Navbar } from '@/components/ui/Navbar'
import LandingPage from '@/pages/LandingPage'
import { LoginPage, RegisterPage } from '@/pages/AuthPages'
import ScanSetupPage from '@/pages/ScanSetupPage'
import DashboardPage from '@/pages/DashboardPage'
import CatalogPage from '@/pages/CatalogPage'
import ProductDetailPage from '@/pages/ProductDetailPage'
import TryOnStudioPage from '@/pages/TryOnStudioPage'
import { WardrobePage, WishlistPage, OutfitComposerPage } from '@/pages/WardrobePages'
import ProfilePage from '@/pages/ProfilePage'
import QRScanPage from '@/pages/QRScanPage'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAppStore()
  const location = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  return <>{children}</>
}

function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      {children}
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppLayout>
        <Routes>
          {/* Public */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Protected */}
          <Route path="/scan/setup" element={<ProtectedRoute><ScanSetupPage /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/catalog" element={<ProtectedRoute><CatalogPage /></ProtectedRoute>} />
          <Route path="/catalog/:id" element={<ProtectedRoute><ProductDetailPage /></ProtectedRoute>} />
          <Route path="/tryon" element={<ProtectedRoute><TryOnStudioPage /></ProtectedRoute>} />
          <Route path="/wardrobe" element={<ProtectedRoute><WardrobePage /></ProtectedRoute>} />
          <Route path="/wishlist" element={<ProtectedRoute><WishlistPage /></ProtectedRoute>} />
          <Route path="/outfits" element={<ProtectedRoute><OutfitComposerPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/scan/qr" element={<ProtectedRoute><QRScanPage /></ProtectedRoute>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>
    </BrowserRouter>
  )
}
