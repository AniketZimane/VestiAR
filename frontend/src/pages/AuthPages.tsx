import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAppStore } from '@/store'
import { authApi } from '@/services/api'
import { Button, Input, Card } from '@/components/ui'

export function LoginPage() {
  const navigate = useNavigate()
  const { setAuth } = useAppStore()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await authApi.login(form)
      setAuth(data.user, data.token)
      navigate(data.user.hasBodyProfile ? '/dashboard' : '/scan/setup')
    } catch (err: any) {
      // Demo fallback — allow login without backend
      if (!err.response || err.response?.status >= 500) {
        const demoUser = { id: 'demo-user', email: form.email, name: form.email.split('@')[0], hasBodyProfile: false, createdAt: new Date().toISOString() }
        setAuth(demoUser, 'demo-token')
        navigate('/scan/setup')
      } else {
        setError(err.response?.data?.detail ?? 'Invalid credentials.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your VestiAR account">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Email" type="email" placeholder="you@example.com" value={form.email}
          onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
        <Input label="Password" type="password" placeholder="••••••••" value={form.password}
          onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <Button type="submit" className="w-full" loading={loading}>Sign In</Button>
        <p className="text-center text-sm text-white/40">
          No account? <Link to="/register" className="text-[#00d4ff] hover:underline">Create one</Link>
        </p>
      </form>
    </AuthLayout>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const { setAuth } = useAppStore()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  function validate() {
    const e: Record<string, string> = {}
    if (!form.name.trim()) e.name = 'Name is required.'
    if (!form.email.includes('@')) e.email = 'Valid email required.'
    if (form.password.length < 8) e.password = 'Password must be at least 8 characters.'
    if (form.password !== form.confirm) e.confirm = 'Passwords do not match.'
    if (!consent) e.consent = 'You must accept the terms to continue.'
    return e
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setLoading(true)
    try {
      const { data } = await authApi.register({ email: form.email, password: form.password, name: form.name })
      setAuth(data.user, data.token)
      navigate('/scan/setup')
    } catch (err: any) {
      if (!err.response || err.response?.status >= 500) {
        const demoUser = { id: `user-${Date.now()}`, email: form.email, name: form.name, hasBodyProfile: false, createdAt: new Date().toISOString() }
        setAuth(demoUser, `demo-${Date.now()}`)
        navigate('/scan/setup')
      } else {
        setErrors({ submit: err.response?.data?.detail ?? 'Registration failed.' })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Start your virtual fashion journey">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Full Name" placeholder="Alex Johnson" value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))} error={errors.name} />
        <Input label="Email" type="email" placeholder="you@example.com" value={form.email}
          onChange={e => setForm(f => ({ ...f, email: e.target.value }))} error={errors.email} />
        <Input label="Password" type="password" placeholder="Min. 8 characters" value={form.password}
          onChange={e => setForm(f => ({ ...f, password: e.target.value }))} error={errors.password} />
        <Input label="Confirm Password" type="password" placeholder="Repeat password" value={form.confirm}
          onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))} error={errors.confirm} />

        {/* Consent */}
        <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
          <p className="text-xs text-white/60 font-medium">Data & Privacy Consent</p>
          <p className="text-xs text-white/40 leading-relaxed">
            VestiAR will use your camera to capture body images for 3D avatar generation. Source images are stored separately from your avatar and can be deleted at any time. Your body data is encrypted and never shared without explicit consent.
          </p>
          <label className="flex items-start gap-2 cursor-pointer">
            <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}
              className="mt-0.5 accent-[#00d4ff]" />
            <span className="text-xs text-white/60">I understand and consent to camera access, image processing, and body measurement estimation.</span>
          </label>
          {errors.consent && <p className="text-xs text-red-400">{errors.consent}</p>}
        </div>

        {errors.submit && <p className="text-sm text-red-400">{errors.submit}</p>}
        <Button type="submit" className="w-full" loading={loading}>Create Account</Button>
        <p className="text-center text-sm text-white/40">
          Already have an account? <Link to="/login" className="text-[#00d4ff] hover:underline">Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  )
}

function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-[#0a0e1a]">
      <div className="absolute inset-0 camera-grid opacity-10" />
      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-6">
            <div className="w-10 h-10 rounded-xl bg-[#00d4ff] flex items-center justify-center">
              <span className="text-[#0a0e1a] font-bold">V</span>
            </div>
            <span className="font-bold text-white text-xl">VestiAR</span>
          </Link>
          <h1 className="text-2xl font-bold text-white">{title}</h1>
          <p className="text-white/50 mt-1">{subtitle}</p>
        </div>
        <Card className="p-6">{children}</Card>
      </div>
    </div>
  )
}
