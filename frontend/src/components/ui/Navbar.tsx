import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAppStore } from '@/store'
import { Button } from '@/components/ui'
import { ShoppingBag, User, Heart, Layers, Home, Camera, Shirt } from 'lucide-react'

const NAV_LINKS = [
  { to: '/catalog', label: 'Catalog', icon: Shirt },
  { to: '/tryon', label: 'Try-On Studio', icon: Layers },
  { to: '/wardrobe', label: 'Wardrobe', icon: ShoppingBag },
]

export function Navbar() {
  const { user, clearAuth } = useAppStore()
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <nav className="fixed top-0 left-0 right-0 z-40 bg-[#0a0e1a]/80 backdrop-blur-xl border-b border-white/5">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#00d4ff] flex items-center justify-center">
            <span className="text-[#0a0e1a] font-bold text-sm">V</span>
          </div>
          <span className="font-bold text-white text-lg tracking-tight">VestiAR</span>
        </Link>

        {/* Center links */}
        {user && (
          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm transition-all ${
                  location.pathname.startsWith(to)
                    ? 'bg-[#00d4ff]/10 text-[#00d4ff]'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon size={15} />
                {label}
              </Link>
            ))}
          </div>
        )}

        {/* Right actions */}
        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link to="/wishlist" className="p-2 text-white/60 hover:text-white transition-colors">
                <Heart size={18} />
              </Link>
              <Link to="/scan" className="p-2 text-white/60 hover:text-white transition-colors">
                <Camera size={18} />
              </Link>
              <Link to="/dashboard" className="p-2 text-white/60 hover:text-white transition-colors">
                <Home size={18} />
              </Link>
              <div className="relative group">
                <button className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all">
                  <div className="w-6 h-6 rounded-full bg-[#00d4ff]/20 flex items-center justify-center">
                    <User size={12} className="text-[#00d4ff]" />
                  </div>
                  <span className="text-sm text-white/80 hidden sm:block">{user.name.split(' ')[0]}</span>
                </button>
                <div className="absolute right-0 top-full mt-2 w-48 bg-[#0d1224] border border-white/10 rounded-xl overflow-hidden opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                  <Link to="/profile" className="block px-4 py-2.5 text-sm text-white/70 hover:text-white hover:bg-white/5">Profile & Privacy</Link>
                  <Link to="/dashboard" className="block px-4 py-2.5 text-sm text-white/70 hover:text-white hover:bg-white/5">Dashboard</Link>
                  <button onClick={() => { clearAuth(); navigate('/') }} className="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10">Sign Out</button>
                </div>
              </div>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>Sign In</Button>
              <Button size="sm" onClick={() => navigate('/register')}>Get Started</Button>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}
