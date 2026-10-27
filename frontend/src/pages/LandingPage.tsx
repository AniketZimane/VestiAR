import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Scan, Layers, ShoppingBag, Zap, Shield, Globe } from 'lucide-react'
import { Button } from '@/components/ui'
import { AvatarViewer } from '@/components/avatar/AvatarViewer'

const FEATURES = [
  { icon: Scan, title: '3D Body Twin', desc: 'Scan your body once. Try on unlimited garments with your personalized digital avatar.' },
  { icon: Layers, title: 'Virtual Try-On', desc: 'See how garments look and fit before purchasing — powered by AI and 3D visualization.' },
  { icon: Zap, title: 'Fit Intelligence', desc: 'Get size recommendations based on your measurements and garment data, not guesswork.' },
  { icon: ShoppingBag, title: 'Digital Wardrobe', desc: 'Save outfits, compare styles, and manage your entire wardrobe in one place.' },
  { icon: Globe, title: 'Cross-Store Discovery', desc: 'Browse garments from multiple merchants and compare price, fit, and fabric.' },
  { icon: Shield, title: 'Privacy First', desc: 'Your body data stays yours. Delete source images anytime. Full consent control.' },
]

export default function LandingPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-[#0a0e1a]">
      {/* Hero */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden px-4">
        {/* Background grid */}
        <div className="absolute inset-0 camera-grid opacity-20" />
        <div className="absolute inset-0 bg-gradient-radial from-[#00d4ff]/5 via-transparent to-transparent" />

        <div className="relative z-10 max-w-6xl mx-auto grid lg:grid-cols-2 gap-12 items-center pt-20">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#00d4ff]/10 border border-[#00d4ff]/20 text-[#00d4ff] text-sm mb-6">
              <span className="w-2 h-2 rounded-full bg-[#00d4ff] animate-pulse" />
              AI-Powered Virtual Fashion
            </div>

            <h1 className="text-5xl lg:text-6xl font-bold text-white leading-tight mb-6">
              Your Body.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00d4ff] to-[#00ffcc]">
                Your Style.
              </span>
              <br />Before You Buy.
            </h1>

            <p className="text-lg text-white/60 leading-relaxed mb-8 max-w-lg">
              Explore fashion across stores, create your digital body twin, and discover how garments may look and fit before making a purchase.
            </p>

            <div className="flex flex-wrap gap-3">
              <Button size="lg" onClick={() => navigate('/register')}>
                Create My 3D Body Twin
              </Button>
              <Button variant="secondary" size="lg" onClick={() => navigate('/catalog')}>
                Explore Virtual Try-On
              </Button>
            </div>

            <div className="flex items-center gap-6 mt-8 text-sm text-white/40">
              <span>✓ No credit card required</span>
              <span>✓ Delete data anytime</span>
              <span>✓ Demo catalog included</span>
            </div>
          </motion.div>

          {/* 3D Avatar preview */}
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, delay: 0.3 }}
            className="relative h-[500px] hidden lg:block">
            <div className="absolute inset-0 rounded-3xl overflow-hidden border border-[#00d4ff]/20">
              <AvatarViewer autoRotate />
            </div>
            {/* Floating badges */}
            <div className="absolute top-8 -left-4 bg-[#0d1224] border border-white/10 rounded-xl px-3 py-2 text-xs text-white/70">
              <span className="text-[#00d4ff] font-medium">Chest: 96cm</span> · Estimated
            </div>
            <div className="absolute bottom-16 -right-4 bg-[#0d1224] border border-white/10 rounded-xl px-3 py-2 text-xs text-white/70">
              <span className="text-green-400 font-medium">Size M</span> · Recommended
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-white mb-4">Everything you need to shop with confidence</h2>
            <p className="text-white/50 max-w-xl mx-auto">From body scanning to fit analysis — VestiAR brings the fitting room to your screen.</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <motion.div key={title} whileHover={{ y: -4 }}
                className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-6 hover:border-[#00d4ff]/30 transition-all">
                <div className="w-10 h-10 rounded-xl bg-[#00d4ff]/10 flex items-center justify-center mb-4">
                  <Icon size={20} className="text-[#00d4ff]" />
                </div>
                <h3 className="font-semibold text-white mb-2">{title}</h3>
                <p className="text-sm text-white/50 leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-4">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Ready to try before you buy?</h2>
          <p className="text-white/50 mb-8">Create your free account and scan your body twin in minutes.</p>
          <Button size="lg" onClick={() => navigate('/register')}>Get Started — It's Free</Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 px-4 text-center text-white/30 text-sm">
        <p>VestiAR — AI-Powered Virtual Fashion Platform · Demo prototype · Body measurements are estimated, not clinically accurate.</p>
      </footer>
    </div>
  )
}
