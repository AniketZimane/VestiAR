import React from 'react'
import { clsx } from 'clsx'

// ─── Button ───────────────────────────────────────────────────────────────────
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
}

export function Button({ variant = 'primary', size = 'md', loading, children, className, disabled, ...props }: ButtonProps) {
  const base = 'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed'
  const variants = {
    primary: 'bg-[#00d4ff] text-[#0a0e1a] hover:bg-[#00ffcc]',
    secondary: 'bg-white/5 backdrop-blur border border-white/10 text-white hover:bg-white/10',
    ghost: 'text-white/70 hover:text-white hover:bg-white/5',
    danger: 'bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30',
  }
  const sizes = { sm: 'px-3 py-1.5 text-sm', md: 'px-5 py-2.5 text-sm', lg: 'px-7 py-3.5 text-base' }

  return (
    <button className={clsx(base, variants[variant], sizes[size], className)} disabled={disabled || loading} {...props}>
      {loading && <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />}
      {children}
    </button>
  )
}

// ─── Card ─────────────────────────────────────────────────────────────────────
export function Card({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx('bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl', className)} {...props}>
      {children}
    </div>
  )
}

// ─── Badge ────────────────────────────────────────────────────────────────────
interface BadgeProps { children: React.ReactNode; variant?: 'blue' | 'green' | 'amber' | 'red' | 'neutral'; className?: string }
export function Badge({ children, variant = 'neutral', className }: BadgeProps) {
  const variants = {
    blue: 'bg-[#00d4ff]/20 text-[#00d4ff] border border-[#00d4ff]/30',
    green: 'bg-green-500/20 text-green-400 border border-green-500/30',
    amber: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
    red: 'bg-red-500/20 text-red-400 border border-red-500/30',
    neutral: 'bg-white/10 text-white/70 border border-white/10',
  }
  return <span className={clsx('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium', variants[variant], className)}>{children}</span>
}

// ─── Input ────────────────────────────────────────────────────────────────────
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> { label?: string; error?: string }
export function Input({ label, error, className, ...props }: InputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-sm text-white/70 font-medium">{label}</label>}
      <input
        className={clsx(
          'bg-white/5 backdrop-blur border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30',
          'focus:outline-none focus:ring-2 focus:ring-[#00d4ff]/50 focus:border-[#00d4ff]/50 transition-all',
          error && 'border-red-500/50 focus:ring-red-500/30',
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  )
}

// ─── Select ───────────────────────────────────────────────────────────────────
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> { label?: string; options: { value: string; label: string }[] }
export function Select({ label, options, className, ...props }: SelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-sm text-white/70 font-medium">{label}</label>}
      <select
        className={clsx(
          'bg-[#0d1224] border border-white/10 rounded-xl px-4 py-3 text-white',
          'focus:outline-none focus:ring-2 focus:ring-[#00d4ff]/50 transition-all',
          className
        )}
        {...props}
      >
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

// ─── Progress ─────────────────────────────────────────────────────────────────
export function Progress({ value, max = 100, label, className }: { value: number; max?: number; label?: string; className?: string }) {
  const pct = Math.min(100, (value / max) * 100)
  return (
    <div className={clsx('flex flex-col gap-1', className)}>
      {label && <div className="flex justify-between text-xs text-white/60"><span>{label}</span><span>{Math.round(pct)}%</span></div>}
      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
        <div className="h-full bg-[#00d4ff] rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

// ─── Spinner ──────────────────────────────────────────────────────────────────
export function Spinner({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const sizes = { sm: 'w-4 h-4', md: 'w-8 h-8', lg: 'w-12 h-12' }
  return <div className={clsx('border-2 border-[#00d4ff]/30 border-t-[#00d4ff] rounded-full animate-spin', sizes[size], className)} />
}

// ─── Modal ────────────────────────────────────────────────────────────────────
interface ModalProps { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; className?: string }
export function Modal({ open, onClose, title, children, className }: ModalProps) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={clsx('relative bg-[#0d1224] border border-white/10 rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto', className)}>
        {title && (
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            <button onClick={onClose} className="text-white/40 hover:text-white transition-colors text-xl">✕</button>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
interface TabsProps { tabs: { id: string; label: string }[]; active: string; onChange: (id: string) => void; className?: string }
export function Tabs({ tabs, active, onChange, className }: TabsProps) {
  return (
    <div className={clsx('flex gap-1 bg-white/5 rounded-xl p-1', className)}>
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={clsx(
            'flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-all',
            active === tab.id ? 'bg-[#00d4ff] text-[#0a0e1a]' : 'text-white/60 hover:text-white'
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

// ─── Confidence Meter ─────────────────────────────────────────────────────────
export function ConfidenceMeter({ value, label = 'Fit Confidence' }: { value: number; label?: string }) {
  const pct = Math.round(value * 100)
  const color = pct >= 70 ? '#00d4ff' : pct >= 40 ? '#f59e0b' : '#ef4444'
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between items-center">
        <span className="text-sm text-white/70">{label}</span>
        <span className="text-sm font-semibold" style={{ color }}>{pct}%</span>
      </div>
      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <p className="text-xs text-white/40">
        {pct >= 70 ? 'High confidence — sufficient measurement data available.'
          : pct >= 40 ? 'Medium confidence — some measurements estimated.'
          : 'Low confidence — limited data. Provide body measurements for better accuracy.'}
      </p>
    </div>
  )
}
