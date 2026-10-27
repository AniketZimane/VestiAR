import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, ChevronLeft, RotateCcw, Check } from 'lucide-react'
import { useAppStore } from '@/store'
import { bodyApi } from '@/services/api'
import { Button, Input, Select, Progress, Card, Badge, Spinner } from '@/components/ui'
import { CameraScanner } from '@/components/camera/CameraScanner'
import { AvatarViewer } from '@/components/avatar/AvatarViewer'
import type { ScanAngle, ScanFrame, BodyProfile, MeasurementWithConfidence } from '@/types'

const SCAN_SEQUENCE: ScanAngle[] = ['front', 'left', 'right', 'back']
const ANGLE_LABELS: Record<ScanAngle, string> = { front: 'Front View', left: 'Left Side', right: 'Right Side', back: 'Back View' }

type Step = 'intro' | 'measurements' | 'consent' | 'scan' | 'review' | 'generating' | 'complete'

export default function ScanSetupPage() {
  const navigate = useNavigate()
  const { user, setBodyProfile } = useAppStore()

  const [step, setStep] = useState<Step>('intro')
  const [measurements, setMeasurements] = useState({ height_cm: '', weight_kg: '', chest_cm: '', waist_cm: '', hips_cm: '' })
  const [skinTone, setSkinTone] = useState('#c8956c')
  const [frames, setFrames] = useState<Partial<Record<ScanAngle, ScanFrame>>>({})
  const [currentAngleIdx, setCurrentAngleIdx] = useState(0)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [jobId, setJobId] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [generatedProfile, setGeneratedProfile] = useState<BodyProfile | null>(null)

  const currentAngle = SCAN_SEQUENCE[currentAngleIdx]
  const capturedCount = Object.values(frames).filter(f => f?.imageDataUrl).length

  async function startScan() {
    // Skip API call in demo mode (no auth token = no backend)
    const token = useAppStore.getState().token
    if (!token) {
      setSessionId(`demo-session-${Date.now()}`)
      setStep('scan')
      return
    }
    try {
      const { data } = await bodyApi.createScanSession({
        height_cm: parseFloat(measurements.height_cm),
        weight_kg: measurements.weight_kg ? parseFloat(measurements.weight_kg) : undefined,
      })
      setSessionId(data.sessionId)
    } catch {
      setSessionId(`demo-session-${Date.now()}`)
    }
    setStep('scan')
  }

  const handleCapture = useCallback((imageDataUrl: string) => {
    setFrames(f => ({ ...f, [currentAngle]: { angle: currentAngle, imageDataUrl, capturedAt: new Date().toISOString() } }))
  }, [currentAngle])

  function nextAngle() {
    if (currentAngleIdx < SCAN_SEQUENCE.length - 1) {
      setCurrentAngleIdx(i => i + 1)
    } else {
      setStep('review')
    }
  }

  function retakeAngle(angle: ScanAngle) {
    setFrames(f => { const n = { ...f }; delete n[angle]; return n })
    setCurrentAngleIdx(SCAN_SEQUENCE.indexOf(angle))
    setStep('scan')
  }

  async function submitScan() {
    setStep('generating')
    setProgress(10)
    // Demo mode — skip backend entirely
    if (!sessionId || sessionId.startsWith('demo')) {
      await simulateGeneration()
      return
    }
    try {
        for (const [angle, frame] of Object.entries(frames)) {
          if (frame?.imageDataUrl) {
            const blob = await fetch(frame.imageDataUrl).then(r => r.blob())
            await bodyApi.uploadScanImage(sessionId, angle, blob)
          }
        }
        setProgress(40)
        const { data: job } = await bodyApi.submitScan(sessionId)
        setJobId(job.jobId)
        pollJob(job.jobId)
    } catch {
      await simulateGeneration()
    }
  }

  async function simulateGeneration() {
    for (let p = 10; p <= 90; p += 10) {
      await new Promise(r => setTimeout(r, 300))
      setProgress(p)
    }
    const profile = buildDemoProfile()
    setGeneratedProfile(profile)
    setBodyProfile(profile)
    setProgress(100)
    setStep('complete')
  }

  async function pollJob(jid: string) {
    const poll = async () => {
      try {
        const { data } = await bodyApi.getReconstructionJob(jid)
        setProgress(data.progress)
        if (data.status === 'completed' && data.profile) {
          setGeneratedProfile(data.profile)
          setBodyProfile(data.profile)
          setStep('complete')
        } else if (data.status === 'failed') {
          await simulateGeneration()
        } else {
          setTimeout(poll, 2000)
        }
      } catch {
        await simulateGeneration()
      }
    }
    poll()
  }

  function buildDemoProfile(): BodyProfile {
    const h = parseFloat(measurements.height_cm) || 170
    const scale = h / 170
    function est(base: number, manual?: string): MeasurementWithConfidence {
      const v = manual ? parseFloat(manual) : base * scale
      return { value: Math.round(v * 10) / 10, unit: 'cm', confidence: manual ? 'high' : 'low', source: manual ? 'manual' : 'inferred' }
    }
    return {
      id: `profile-${Date.now()}`,
      userId: user?.id ?? 'demo',
      skinTone,
      frontPhotoUrl: frames['front']?.imageDataUrl,
      measurements: {
        height_cm: { value: h, unit: 'cm', confidence: 'high', source: 'manual' },
        weight_kg: measurements.weight_kg ? { value: parseFloat(measurements.weight_kg), unit: 'kg', confidence: 'high', source: 'manual' } : { value: 70, unit: 'kg', confidence: 'low', source: 'inferred' },
        chest_cm: est(96, measurements.chest_cm),
        waist_cm: est(80, measurements.waist_cm),
        hips_cm: est(96, measurements.hips_cm),
        shoulder_width_cm: est(44),
        inseam_cm: est(80),
        sleeve_length_cm: est(64),
        neck_cm: est(38),
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0e1a] pt-20 px-4">
      <div className="max-w-2xl mx-auto py-8">
        {/* Progress bar */}
        <div className="flex items-center gap-2 mb-8">
          {(['intro', 'measurements', 'consent', 'scan', 'review', 'generating', 'complete'] as Step[]).map((s, i) => (
            <div key={s} className={`flex-1 h-1 rounded-full transition-all ${
              ['intro', 'measurements', 'consent', 'scan', 'review', 'generating', 'complete'].indexOf(step) >= i
                ? 'bg-[#00d4ff]' : 'bg-white/10'
            }`} />
          ))}
        </div>

        {/* Step: Intro */}
        {step === 'intro' && (
          <div className="text-center space-y-6">
            <div className="w-20 h-20 rounded-2xl bg-[#00d4ff]/10 border border-[#00d4ff]/20 flex items-center justify-center mx-auto">
              <span className="text-4xl">🧍</span>
            </div>
            <h1 className="text-3xl font-bold text-white">Create Your 3D Body Twin</h1>
            <p className="text-white/60 max-w-md mx-auto leading-relaxed">
              We'll guide you through a quick body scan to create your personalized digital avatar. This takes about 2 minutes.
            </p>
            <div className="grid grid-cols-3 gap-4 text-center">
              {[['📏', 'Enter measurements'], ['📸', 'Scan 4 angles'], ['🧍', 'Get your avatar']].map(([icon, label]) => (
                <div key={label} className="p-4 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-2xl mb-2">{icon}</div>
                  <p className="text-xs text-white/60">{label}</p>
                </div>
              ))}
            </div>
            <Button size="lg" onClick={() => setStep('measurements')}>Get Started <ChevronRight size={16} /></Button>
          </div>
        )}

        {/* Step: Measurements */}
        {step === 'measurements' && (
          <Card className="p-6 space-y-5">
            <h2 className="text-xl font-bold text-white">Your Measurements</h2>
            <p className="text-sm text-white/50">Height is required. Other measurements improve fit accuracy.</p>
            <Input label="Height (cm) *" type="number" placeholder="170" value={measurements.height_cm}
              onChange={e => setMeasurements(m => ({ ...m, height_cm: e.target.value }))} />
            <Input label="Weight (kg) — optional" type="number" placeholder="70" value={measurements.weight_kg}
              onChange={e => setMeasurements(m => ({ ...m, weight_kg: e.target.value }))} />
            <div className="grid grid-cols-3 gap-3">
              <Input label="Chest (cm)" type="number" placeholder="96" value={measurements.chest_cm}
                onChange={e => setMeasurements(m => ({ ...m, chest_cm: e.target.value }))} />
              <Input label="Waist (cm)" type="number" placeholder="80" value={measurements.waist_cm}
                onChange={e => setMeasurements(m => ({ ...m, waist_cm: e.target.value }))} />
              <Input label="Hips (cm)" type="number" placeholder="96" value={measurements.hips_cm}
                onChange={e => setMeasurements(m => ({ ...m, hips_cm: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm text-white/70 font-medium block mb-2">Skin Tone</label>
              <div className="flex gap-2">
                {['#f5d5b8', '#c8956c', '#a0674a', '#7a4a2e', '#4a2c1a', '#2c1a0e'].map(tone => (
                  <button key={tone} onClick={() => setSkinTone(tone)}
                    className={`w-8 h-8 rounded-full border-2 transition-all ${skinTone === tone ? 'border-[#00d4ff] scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: tone }} />
                ))}
              </div>
            </div>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setStep('intro')}><ChevronLeft size={16} /> Back</Button>
              <Button className="flex-1" onClick={() => setStep('consent')}
                disabled={!measurements.height_cm}>
                Continue <ChevronRight size={16} />
              </Button>
            </div>
          </Card>
        )}

        {/* Step: Consent */}
        {step === 'consent' && (
          <Card className="p-6 space-y-5">
            <h2 className="text-xl font-bold text-white">Before We Scan</h2>
            <div className="space-y-3 text-sm text-white/60 leading-relaxed">
              <p>📸 <strong className="text-white">Camera access:</strong> We'll use your device camera to capture 4 photos of your body.</p>
              <p>🔒 <strong className="text-white">Image storage:</strong> Source photos are stored separately from your avatar and can be deleted at any time from your profile settings.</p>
              <p>📐 <strong className="text-white">Measurements:</strong> Body measurements are estimated from your photos and entered data. They are approximations, not clinical measurements.</p>
              <p>🚫 <strong className="text-white">No sharing:</strong> Your body data is never shared with merchants or third parties without your explicit consent.</p>
              <p>🗑️ <strong className="text-white">Deletion:</strong> You can delete your body profile, source images, and avatar at any time from Profile & Privacy settings.</p>
            </div>
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
              ⚠️ Measurements generated from photos are estimates with varying confidence levels. Always check garment size charts before purchasing.
            </div>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setStep('measurements')}><ChevronLeft size={16} /> Back</Button>
              <Button className="flex-1" onClick={startScan}>I Understand — Start Scan <ChevronRight size={16} /></Button>
            </div>
          </Card>
        )}

        {/* Step: Scan */}
        {step === 'scan' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">{ANGLE_LABELS[currentAngle]}</h2>
              <Badge variant="blue">{currentAngleIdx + 1} / {SCAN_SEQUENCE.length}</Badge>
            </div>

            {/* Angle progress */}
            <div className="flex gap-2">
              {SCAN_SEQUENCE.map((a, i) => (
                <div key={a} className={`flex-1 h-1 rounded-full ${
                  i < currentAngleIdx ? 'bg-green-400' : i === currentAngleIdx ? 'bg-[#00d4ff]' : 'bg-white/10'
                }`} />
              ))}
            </div>

            <CameraScanner angle={currentAngle} onCapture={handleCapture} onError={setError} />

            {error && <p className="text-sm text-red-400 text-center">{error}</p>}

            <div className="flex gap-3">
              {currentAngleIdx > 0 && (
                <Button variant="secondary" onClick={() => setCurrentAngleIdx(i => i - 1)}>
                  <ChevronLeft size={16} /> Previous
                </Button>
              )}
              <Button className="flex-1" onClick={nextAngle} disabled={!frames[currentAngle]?.imageDataUrl}>
                {currentAngleIdx < SCAN_SEQUENCE.length - 1 ? 'Next Angle' : 'Review Scan'}
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        )}

        {/* Step: Review */}
        {step === 'review' && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-white">Review Your Scan</h2>
            <div className="grid grid-cols-2 gap-3">
              {SCAN_SEQUENCE.map(angle => (
                <div key={angle} className="relative rounded-xl overflow-hidden bg-[#0d1224] aspect-[3/4]">
                  {frames[angle]?.imageDataUrl ? (
                    <>
                      <img src={frames[angle]!.imageDataUrl} alt={angle} className="w-full h-full object-cover" />
                      <div className="absolute top-2 left-2"><Badge variant="green"><Check size={10} /> {ANGLE_LABELS[angle]}</Badge></div>
                      <button onClick={() => retakeAngle(angle)}
                        className="absolute top-2 right-2 p-1 rounded-lg bg-black/50 text-white/60 hover:text-white">
                        <RotateCcw size={12} />
                      </button>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full gap-2">
                      <span className="text-white/30 text-sm">{ANGLE_LABELS[angle]}</span>
                      <Button size="sm" variant="secondary" onClick={() => { setCurrentAngleIdx(SCAN_SEQUENCE.indexOf(angle)); setStep('scan') }}>
                        Capture
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <Button className="w-full" onClick={submitScan} disabled={capturedCount < 1}>
              Generate My 3D Avatar ({capturedCount}/4 captured)
            </Button>
          </div>
        )}

        {/* Step: Generating */}
        {step === 'generating' && (
          <div className="text-center space-y-6 py-12">
            <Spinner size="lg" className="mx-auto" />
            <h2 className="text-xl font-bold text-white">Generating Your 3D Body Twin</h2>
            <p className="text-white/50">Analyzing your scan and building your personalized avatar…</p>
            <Progress value={progress} label="Reconstruction progress" className="max-w-sm mx-auto" />
            <p className="text-xs text-white/30">This may take up to 30 seconds</p>
          </div>
        )}

        {/* Step: Complete */}
        {step === 'complete' && generatedProfile && (
          <div className="space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-green-400/20 border-2 border-green-400 flex items-center justify-center mx-auto mb-4">
                <Check size={28} className="text-green-400" />
              </div>
              <h2 className="text-2xl font-bold text-white">Your Body Twin is Ready!</h2>
              <p className="text-white/50 mt-2">Measurements are estimated — adjust them in your profile if needed.</p>
            </div>

            <div className="h-80">
              <AvatarViewer profile={generatedProfile} showMeasurements autoRotate />
            </div>

            {/* Measurements summary */}
            <Card className="p-4">
              <p className="text-sm font-medium text-white/70 mb-3">Estimated Measurements</p>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(generatedProfile.measurements).map(([key, m]) => (
                  <div key={key} className="flex justify-between text-sm">
                    <span className="text-white/50 capitalize">{key.replace('_cm', '').replace('_', ' ')}</span>
                    <span className={`font-medium ${m.confidence === 'high' ? 'text-green-400' : m.confidence === 'medium' ? 'text-[#00d4ff]' : 'text-amber-400'}`}>
                      {m.value}{m.unit}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-white/30 mt-3">Color indicates confidence: green = high, blue = medium, amber = estimated</p>
            </Card>

            <Button className="w-full" size="lg" onClick={() => navigate('/dashboard')}>
              Go to Dashboard <ChevronRight size={16} />
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
