import { useRef, useEffect, useState, useCallback } from 'react'
import { Camera, RotateCcw, CheckCircle, AlertTriangle, XCircle, Zap } from 'lucide-react'
import { Button, Badge, Progress } from '@/components/ui'
import { evaluatePoseQuality, usePoseStability } from '@/lib/poseAnalysis'
import type { ScanAngle, PoseQuality, CaptureReadiness } from '@/types'

interface CameraScannerProps {
  angle: ScanAngle
  onCapture: (imageDataUrl: string) => void
  onError: (msg: string) => void
  autoCapture?: boolean
}

const ANGLE_INSTRUCTIONS: Record<ScanAngle, string> = {
  front: 'Face the camera directly. Arms slightly away from body.',
  left: 'Turn to show your left side. Keep arms relaxed.',
  right: 'Turn to show your right side. Keep arms relaxed.',
  back: 'Turn your back to the camera. Stand straight.',
}

const ANGLE_ARROWS: Record<ScanAngle, string> = {
  front: '⬆', left: '⬅', right: '➡', back: '⬇',
}

const READINESS_COLORS: Record<CaptureReadiness, string> = {
  blue: 'border-[#00d4ff] shadow-[0_0_20px_rgba(0,212,255,0.3)]',
  amber: 'border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.3)]',
  green: 'border-green-400 shadow-[0_0_30px_rgba(74,222,128,0.5)]',
  red: 'border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.3)]',
}

const READINESS_ICONS: Record<CaptureReadiness, typeof Camera> = {
  blue: Camera, amber: AlertTriangle, green: CheckCircle, red: XCircle,
}

export function CameraScanner({ angle, onCapture, onError, autoCapture = true }: CameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number>(0)
  const countdownRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [quality, setQuality] = useState<PoseQuality>({
    bodyVisible: false, bodyInFrame: false, poseStable: false,
    lightingOk: true, sharpnessOk: true, facingCorrect: false,
    readiness: 'blue', message: 'Starting camera…',
  })
  const [countdown, setCountdown] = useState<number | null>(null)
  const [captured, setCaptured] = useState(false)
  const [cameraReady, setCameraReady] = useState(false)

  const { updateStability, reset: resetStability } = usePoseStability()

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play()
          setCameraReady(true)
        }
      }
    } catch {
      onError('Camera access denied. Please allow camera permissions and try again.')
      setQuality(q => ({ ...q, readiness: 'red', message: 'Camera access failed.' }))
    }
  }, [onError])

  // Simulate pose detection (replace with MediaPipe in production)
  const analyzePose = useCallback(() => {
    if (!videoRef.current || !cameraReady) return

    // In production: run MediaPipe Pose Landmarker here
    // For MVP: simulate progressive readiness based on time
    const elapsed = Date.now() % 10000
    const simulatedLandmarks = elapsed > 3000 ? generateSimulatedLandmarks() : null
    const stableFrames = updateStability(simulatedLandmarks)
    const pq = evaluatePoseQuality(simulatedLandmarks, angle, stableFrames)
    setQuality(pq)

    if (autoCapture && pq.readiness === 'green' && !captured && !countdown) {
      startCountdown()
    }
    if (pq.readiness !== 'green' && countdown !== null) {
      clearCountdown()
    }
  }, [cameraReady, angle, autoCapture, captured, countdown, updateStability])

  useEffect(() => {
    startCamera()
    return () => {
      streamRef.current?.getTracks().forEach(t => t.stop())
      cancelAnimationFrame(rafRef.current)
      clearCountdown()
    }
  }, [startCamera])

  useEffect(() => {
    if (!cameraReady) return
    const interval = setInterval(analyzePose, 100)
    return () => clearInterval(interval)
  }, [cameraReady, analyzePose])

  function startCountdown() {
    let count = 3
    setCountdown(count)
    const tick = () => {
      count--
      if (count > 0) {
        setCountdown(count)
        countdownRef.current = setTimeout(tick, 1000)
      } else {
        setCountdown(null)
        captureImage()
      }
    }
    countdownRef.current = setTimeout(tick, 1000)
  }

  function clearCountdown() {
    if (countdownRef.current) clearTimeout(countdownRef.current)
    setCountdown(null)
  }

  function captureImage() {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(video, 0, 0)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92)
    setCaptured(true)
    onCapture(dataUrl)
  }

  function handleRetake() {
    setCaptured(false)
    resetStability()
    clearCountdown()
  }

  const ReadinessIcon = READINESS_ICONS[quality.readiness]

  return (
    <div className="relative w-full aspect-[9/16] max-w-sm mx-auto rounded-2xl overflow-hidden bg-black">
      {/* Video feed */}
      <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" muted playsInline />
      <canvas ref={canvasRef} className="hidden" />

      {/* Blue grid overlay */}
      <div className="absolute inset-0 camera-grid opacity-60 pointer-events-none" />

      {/* Perspective floor grid */}
      <div className="absolute bottom-0 left-0 right-0 h-24 perspective-grid opacity-40 pointer-events-none" />

      {/* Body alignment silhouette */}
      <div className={`absolute inset-4 border-2 rounded-xl transition-all duration-300 pointer-events-none ${READINESS_COLORS[quality.readiness]}`}>
        {/* Head guide */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 w-12 h-12 border-2 border-[#00d4ff]/60 rounded-full" />
        {/* Shoulder guides */}
        <div className="absolute top-[22%] left-4 w-6 h-1 bg-[#00d4ff]/50 rounded" />
        <div className="absolute top-[22%] right-4 w-6 h-1 bg-[#00d4ff]/50 rounded" />
        {/* Hip guides */}
        <div className="absolute top-[55%] left-6 w-4 h-1 bg-[#00d4ff]/50 rounded" />
        <div className="absolute top-[55%] right-6 w-4 h-1 bg-[#00d4ff]/50 rounded" />
        {/* Knee guides */}
        <div className="absolute top-[72%] left-8 w-3 h-1 bg-[#00d4ff]/40 rounded" />
        <div className="absolute top-[72%] right-8 w-3 h-1 bg-[#00d4ff]/40 rounded" />
        {/* Central vertical line */}
        <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[#00d4ff]/30" />
        {/* Foot guides */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-6">
          <div className="w-8 h-1 bg-[#00d4ff]/50 rounded" />
          <div className="w-8 h-1 bg-[#00d4ff]/50 rounded" />
        </div>
      </div>

      {/* Status indicators */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
        <Badge variant={quality.readiness === 'green' ? 'green' : quality.readiness === 'amber' ? 'amber' : quality.readiness === 'red' ? 'red' : 'blue'}>
          <ReadinessIcon size={10} />
          {quality.readiness === 'green' ? 'Ready' : quality.readiness === 'amber' ? 'Adjust' : quality.readiness === 'red' ? 'Error' : 'Scanning'}
        </Badge>
        <div className="flex gap-1">
          <div className={`w-2 h-2 rounded-full ${quality.bodyVisible ? 'bg-green-400' : 'bg-white/20'}`} title="Body visible" />
          <div className={`w-2 h-2 rounded-full ${quality.bodyInFrame ? 'bg-green-400' : 'bg-white/20'}`} title="In frame" />
          <div className={`w-2 h-2 rounded-full ${quality.poseStable ? 'bg-green-400' : 'bg-white/20'}`} title="Stable" />
          <div className={`w-2 h-2 rounded-full ${quality.lightingOk ? 'bg-green-400' : 'bg-amber-400'}`} title="Lighting" />
        </div>
      </div>

      {/* Angle indicator */}
      <div className="absolute top-14 left-1/2 -translate-x-1/2 text-2xl">{ANGLE_ARROWS[angle]}</div>

      {/* Countdown */}
      {countdown !== null && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-20 h-20 rounded-full bg-green-400/20 border-4 border-green-400 flex items-center justify-center">
            <span className="text-4xl font-bold text-green-400">{countdown}</span>
          </div>
        </div>
      )}

      {/* Captured overlay */}
      {captured && (
        <div className="absolute inset-0 bg-white/10 flex items-center justify-center">
          <div className="text-center">
            <CheckCircle size={48} className="text-green-400 mx-auto mb-2" />
            <p className="text-white font-medium">Captured!</p>
          </div>
        </div>
      )}

      {/* Bottom instruction */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
        <p className="text-white/80 text-xs text-center mb-3">{quality.message}</p>
        <div className="flex gap-2">
          {!captured ? (
            <>
              <Button variant="secondary" size="sm" className="flex-1" onClick={captureImage}>
                <Camera size={14} /> Manual Capture
              </Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" className="flex-1" onClick={handleRetake}>
              <RotateCcw size={14} /> Retake
            </Button>
          )}
        </div>
      </div>

      {/* Lighting quality indicator */}
      <div className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col gap-1 items-center">
        <Zap size={12} className="text-[#00d4ff]/60" />
        <div className="w-1 h-16 bg-white/10 rounded-full overflow-hidden">
          <div className="w-full bg-[#00d4ff] rounded-full transition-all" style={{ height: '70%', marginTop: '30%' }} />
        </div>
      </div>
    </div>
  )
}

// Simulate pose landmarks for MVP (replace with MediaPipe)
function generateSimulatedLandmarks() {
  const base = Array.from({ length: 33 }, (_, i) => ({
    x: 0.5 + (Math.random() - 0.5) * 0.01,
    y: i / 33 + (Math.random() - 0.5) * 0.005,
    z: 0,
    visibility: 0.9,
  }))
  // Key landmarks for body detection
  base[0] = { x: 0.5, y: 0.05, z: 0, visibility: 0.95 }  // nose
  base[11] = { x: 0.62, y: 0.25, z: 0, visibility: 0.9 } // left shoulder
  base[12] = { x: 0.38, y: 0.25, z: 0, visibility: 0.9 } // right shoulder
  base[23] = { x: 0.58, y: 0.55, z: 0, visibility: 0.9 } // left hip
  base[24] = { x: 0.42, y: 0.55, z: 0, visibility: 0.9 } // right hip
  base[27] = { x: 0.56, y: 0.88, z: 0, visibility: 0.85 } // left ankle
  base[28] = { x: 0.44, y: 0.88, z: 0, visibility: 0.85 } // right ankle
  return base
}
