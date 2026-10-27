import { useNavigate } from 'react-router-dom'
import { Scan, Shirt, Heart, ShoppingBag, Layers, ArrowRight, AlertTriangle } from 'lucide-react'
import { useAppStore } from '@/store'
import { Button, Card, Badge } from '@/components/ui'
import { AvatarViewer } from '@/components/avatar/AvatarViewer'

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user, bodyProfile, wishlist, tryOnHistory, savedOutfits, wardrobe } = useAppStore()

  const QUICK_ACTIONS = [
    { icon: Scan, label: 'Rescan Body', desc: 'Update your 3D body twin', to: '/scan/setup', color: 'text-[#00d4ff]' },
    { icon: Shirt, label: 'Browse Catalog', desc: 'Discover new garments', to: '/catalog', color: 'text-purple-400' },
    { icon: Layers, label: 'Try-On Studio', desc: 'Virtual fitting room', to: '/tryon', color: 'text-green-400' },
    { icon: ShoppingBag, label: 'My Wardrobe', desc: 'Manage your clothes', to: '/wardrobe', color: 'text-amber-400' },
  ]

  return (
    <div className="min-h-screen bg-[#0a0e1a] pt-20 px-4">
      <div className="max-w-7xl mx-auto py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Welcome back, {user?.name?.split(' ')[0]}</h1>
            <p className="text-white/50 mt-1">Your virtual fashion dashboard</p>
          </div>
          {!bodyProfile && (
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <AlertTriangle size={14} className="text-amber-400" />
              <span className="text-sm text-amber-400">No body profile</span>
              <Button size="sm" onClick={() => navigate('/scan/setup')}>Create Now</Button>
            </div>
          )}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Avatar panel */}
          <div className="lg:col-span-1 space-y-4">
            <Card className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-white">My Body Twin</h2>
                {bodyProfile && <Badge variant="green">Active</Badge>}
              </div>
              <div className="h-64">
                <AvatarViewer profile={bodyProfile} autoRotate />
              </div>
              {bodyProfile ? (
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  {bodyProfile.measurements.height_cm && (
                    <div className="flex justify-between"><span className="text-white/40">Height</span><span className="text-white">{bodyProfile.measurements.height_cm.value}cm</span></div>
                  )}
                  {bodyProfile.measurements.chest_cm && (
                    <div className="flex justify-between"><span className="text-white/40">Chest</span><span className="text-white">{bodyProfile.measurements.chest_cm.value}cm</span></div>
                  )}
                </div>
              ) : (
                <Button className="w-full mt-3" size="sm" onClick={() => navigate('/scan/setup')}>
                  <Scan size={14} /> Create Body Twin
                </Button>
              )}
            </Card>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Try-Ons', value: tryOnHistory.length, icon: Layers },
                { label: 'Wishlist', value: wishlist.length, icon: Heart },
                { label: 'Outfits', value: savedOutfits.length, icon: Shirt },
                { label: 'Wardrobe', value: wardrobe.length, icon: ShoppingBag },
              ].map(({ label, value, icon: Icon }) => (
                <Card key={label} className="p-3 text-center">
                  <Icon size={16} className="text-[#00d4ff] mx-auto mb-1" />
                  <div className="text-xl font-bold text-white">{value}</div>
                  <div className="text-xs text-white/40">{label}</div>
                </Card>
              ))}
            </div>
          </div>

          {/* Main content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Quick actions */}
            <Card className="p-5">
              <h2 className="font-semibold text-white mb-4">Quick Actions</h2>
              <div className="grid grid-cols-2 gap-3">
                {QUICK_ACTIONS.map(({ icon: Icon, label, desc, to, color }) => (
                  <button key={to} onClick={() => navigate(to)}
                    className="flex items-center gap-3 p-4 rounded-xl bg-white/5 border border-white/10 hover:border-[#00d4ff]/30 hover:bg-white/8 transition-all text-left group">
                    <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center shrink-0">
                      <Icon size={18} className={color} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">{label}</p>
                      <p className="text-xs text-white/40">{desc}</p>
                    </div>
                    <ArrowRight size={14} className="text-white/20 group-hover:text-white/60 ml-auto transition-colors" />
                  </button>
                ))}
              </div>
            </Card>

            {/* Recent try-ons */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-white">Recent Try-Ons</h2>
                <Button variant="ghost" size="sm" onClick={() => navigate('/tryon')}>View All</Button>
              </div>
              {tryOnHistory.length === 0 ? (
                <div className="text-center py-8">
                  <Layers size={32} className="text-white/20 mx-auto mb-2" />
                  <p className="text-white/40 text-sm">No try-ons yet</p>
                  <Button size="sm" className="mt-3" onClick={() => navigate('/catalog')}>Browse Catalog</Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {tryOnHistory.slice(0, 3).map(session => (
                    <div key={session.id} className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
                      <div className="w-10 h-10 rounded-lg bg-[#0d1224] flex items-center justify-center">
                        <Shirt size={16} className="text-white/40" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm text-white">{session.productId}</p>
                        <p className="text-xs text-white/40">Size {session.selectedSize} · {new Date(session.createdAt).toLocaleDateString()}</p>
                      </div>
                      {session.fitPrediction && (
                        <Badge variant={session.fitPrediction.overallFit === 'close_fit' ? 'green' : 'amber'}>
                          {session.fitPrediction.recommendedSize}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Saved outfits */}
            {savedOutfits.length > 0 && (
              <Card className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold text-white">Saved Outfits</h2>
                  <Button variant="ghost" size="sm" onClick={() => navigate('/outfits')}>View All</Button>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {savedOutfits.slice(0, 3).map(outfit => (
                    <div key={outfit.id} className="aspect-square rounded-xl bg-[#0d1224] border border-white/10 flex items-center justify-center">
                      <div className="text-center">
                        <Shirt size={20} className="text-white/30 mx-auto mb-1" />
                        <p className="text-xs text-white/40">{outfit.name}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
