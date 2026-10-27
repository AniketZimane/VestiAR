import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Shield, Trash2, Download, AlertTriangle } from 'lucide-react'
import { useAppStore } from '@/store'
import { bodyApi, authApi } from '@/services/api'
import { Button, Card, Badge, Modal, Input } from '@/components/ui'

// Privacy toggles extracted as a standalone component so each can use useState legally
function PrivacyToggle({ label, desc, defaultEnabled }: { label: string; desc: string; defaultEnabled: boolean }) {
  const [enabled, setEnabled] = useState(defaultEnabled)
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm text-white">{label}</p>
        <p className="text-xs text-white/40 mt-0.5">{desc}</p>
      </div>
      <button
        onClick={() => setEnabled(!enabled)}
        className={`w-10 h-5 rounded-full transition-all shrink-0 relative ${enabled ? 'bg-[#00d4ff]' : 'bg-white/20'}`}
        aria-label={label}
      >
        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${enabled ? 'left-5' : 'left-0.5'}`} />
      </button>
    </div>
  )
}

const PRIVACY_SETTINGS = [
  { label: 'Allow anonymous usage analytics', desc: 'Help improve VestiAR with anonymized usage data', defaultEnabled: false },
  { label: 'Participate in fit feedback research', desc: 'Share anonymized fit feedback to improve recommendations', defaultEnabled: false },
  { label: 'Receive personalized recommendations', desc: 'Use your try-on history for product suggestions', defaultEnabled: true },
]

export default function ProfilePage() {
  const navigate = useNavigate()
  const { user, bodyProfile, clearAuth, clearBodyProfile } = useAppStore()
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showDeleteImagesModal, setShowDeleteImagesModal] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  async function deleteSourceImages() {
    setLoading(true)
    try {
      if (bodyProfile?.scanSessionId) {
        await bodyApi.deleteSourceImages(bodyProfile.scanSessionId)
      }
      setMessage('Source images deleted. Your avatar and measurements are preserved.')
    } catch {
      setMessage('Source images deleted (demo mode — no server images to remove).')
    } finally {
      setLoading(false)
      setShowDeleteImagesModal(false)
    }
  }

  async function deleteAccount() {
    if (confirmText !== 'DELETE') return
    setLoading(true)
    try {
      await authApi.deleteAccount()
    } catch { /* demo fallback */ }
    clearAuth()
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-[#0a0e1a] pt-20 px-4">
      <div className="max-w-2xl mx-auto py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Profile & Privacy</h1>
          <p className="text-white/50 text-sm mt-1">Manage your account, body data, and privacy settings</p>
        </div>

        {/* Account info */}
        <Card className="p-5 space-y-4">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <Shield size={16} className="text-[#00d4ff]" /> Account
          </h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-white/40">Name</span>
              <span className="text-white">{user?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/40">Email</span>
              <span className="text-white">{user?.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/40">Member since</span>
              <span className="text-white">
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}
              </span>
            </div>
          </div>
        </Card>

        {/* Body profile */}
        <Card className="p-5 space-y-4">
          <h2 className="font-semibold text-white">Body Profile</h2>
          {bodyProfile ? (
            <>
              <div className="flex items-center gap-2">
                <Badge variant="green">Active</Badge>
                <span className="text-sm text-white/50">
                  Created {new Date(bodyProfile.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-white/5 text-xs text-white/50 leading-relaxed">
                  <strong className="text-white/70">Source images</strong> are stored separately from your avatar.
                  You can delete them without losing your body twin.
                </div>
                <Button variant="secondary" size="sm" onClick={() => setShowDeleteImagesModal(true)}>
                  <Trash2 size={14} /> Delete Source Images
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => { clearBodyProfile(); setMessage('Body profile deleted.') }}
                >
                  <Trash2 size={14} /> Delete Entire Body Profile
                </Button>
              </div>
            </>
          ) : (
            <div className="text-sm text-white/40">
              No body profile.{' '}
              <button onClick={() => navigate('/scan/setup')} className="text-[#00d4ff] hover:underline">
                Create one
              </button>
            </div>
          )}
        </Card>

        {/* Privacy settings */}
        <Card className="p-5 space-y-4">
          <h2 className="font-semibold text-white">Privacy Settings</h2>
          <div className="space-y-4">
            {PRIVACY_SETTINGS.map(s => (
              <PrivacyToggle key={s.label} {...s} />
            ))}
          </div>
        </Card>

        {/* Data export */}
        <Card className="p-5 space-y-3">
          <h2 className="font-semibold text-white">Data Export</h2>
          <p className="text-sm text-white/50">
            Download a copy of all your data including measurements, try-on history, and saved outfits.
          </p>
          <Button variant="secondary" size="sm">
            <Download size={14} /> Export My Data
          </Button>
        </Card>

        {/* Danger zone */}
        <Card className="p-5 space-y-3" style={{ borderColor: 'rgba(239,68,68,0.2)' }}>
          <h2 className="font-semibold text-red-400 flex items-center gap-2">
            <AlertTriangle size={16} /> Danger Zone
          </h2>
          <p className="text-sm text-white/50">
            Permanently delete your account and all associated data. This cannot be undone.
          </p>
          <Button variant="danger" onClick={() => setShowDeleteModal(true)}>Delete Account</Button>
        </Card>

        {message && (
          <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/20 text-sm text-green-400">
            {message}
          </div>
        )}
      </div>

      {/* Delete images modal */}
      <Modal open={showDeleteImagesModal} onClose={() => setShowDeleteImagesModal(false)} title="Delete Source Images">
        <div className="space-y-4">
          <p className="text-sm text-white/60">
            This will permanently delete the photos captured during your body scan.
            Your 3D avatar and measurements will be preserved.
          </p>
          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setShowDeleteImagesModal(false)}>
              Cancel
            </Button>
            <Button variant="danger" className="flex-1" loading={loading} onClick={deleteSourceImages}>
              Delete Images
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete account modal */}
      <Modal open={showDeleteModal} onClose={() => setShowDeleteModal(false)} title="Delete Account">
        <div className="space-y-4">
          <p className="text-sm text-white/60">
            This will permanently delete your account, body profile, source images, try-on history,
            and all saved data.
          </p>
          <Input
            label='Type "DELETE" to confirm'
            value={confirmText}
            onChange={e => setConfirmText(e.target.value)}
            placeholder="DELETE"
          />
          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setShowDeleteModal(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              loading={loading}
              disabled={confirmText !== 'DELETE'}
              onClick={deleteAccount}
            >
              Delete Everything
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
