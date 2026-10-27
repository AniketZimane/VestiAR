import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { QrCode, Camera, CheckCircle, AlertTriangle } from 'lucide-react'
import { catalogApi } from '@/services/api'
import { DEMO_PRODUCTS } from '@/lib/demoData'
import { Button, Card, Spinner } from '@/components/ui'
import type { Product } from '@/types'

interface StoreInfo { name?: string; address?: string }

export default function QRScanPage() {
  const navigate = useNavigate()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [scanning, setScanning] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ product: Product; store?: StoreInfo } | null>(null)
  const [error, setError] = useState('')

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play() }
      setScanning(true)
    } catch {
      setError('Camera access denied. Use manual code entry below.')
    }
  }

  async function resolveCode(code: string) {
    if (!code.trim()) return
    setLoading(true)
    setError('')
    try {
      const { data } = await catalogApi.resolveQr(code)
      setResult(data as { product: Product; store?: StoreInfo })
    } catch {
      // Demo fallback
      const demoProduct = DEMO_PRODUCTS[0]
      setResult({ product: demoProduct, store: { name: 'Demo Store', address: '123 Fashion St' } })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0e1a] pt-20 px-4">
      <div className="max-w-md mx-auto py-8 space-y-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#00d4ff]/10 border border-[#00d4ff]/20 flex items-center justify-center mx-auto mb-4">
            <QrCode size={28} className="text-[#00d4ff]" />
          </div>
          <h1 className="text-2xl font-bold text-white">Store QR Scanner</h1>
          <p className="text-white/50 text-sm mt-2">Scan a store QR code to try on garments virtually</p>
        </div>

        {!result ? (
          <>
            {/* Camera scanner */}
            <Card className="p-4">
              {scanning ? (
                <div className="relative aspect-square rounded-xl overflow-hidden bg-black">
                  <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                  <div className="absolute inset-8 border-2 border-[#00d4ff] rounded-xl">
                    <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-[#00d4ff] rounded-tl-lg" />
                    <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-[#00d4ff] rounded-tr-lg" />
                    <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-[#00d4ff] rounded-bl-lg" />
                    <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-[#00d4ff] rounded-br-lg" />
                  </div>
                  <p className="absolute bottom-4 left-0 right-0 text-center text-xs text-white/60">Point at QR code</p>
                </div>
              ) : (
                <div className="text-center py-8">
                  <Camera size={32} className="text-white/20 mx-auto mb-3" />
                  <Button onClick={startCamera}><Camera size={14} /> Start Camera</Button>
                </div>
              )}
            </Card>

            {/* Manual entry */}
            <Card className="p-4 space-y-3">
              <p className="text-sm font-medium text-white">Or enter code manually</p>
              <div className="flex gap-2">
                <input value={manualCode} onChange={e => setManualCode(e.target.value)}
                  placeholder="Enter QR code or product ID"
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-[#00d4ff]/50" />
                <Button size="sm" loading={loading} onClick={() => resolveCode(manualCode)}>Lookup</Button>
              </div>
              <Button variant="secondary" size="sm" className="w-full" onClick={() => resolveCode('demo-001')}>
                Try Demo Code
              </Button>
            </Card>

            {error && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-sm text-amber-400">
                <AlertTriangle size={14} /> {error}
              </div>
            )}
          </>
        ) : (
          /* Result */
          <div className="space-y-4">
            <div className="flex items-center gap-2 p-3 rounded-xl bg-green-500/10 border border-green-500/20 text-sm text-green-400">
              <CheckCircle size={14} /> Product found!
            </div>

            <Card className="p-4">
              <div className="flex gap-4">
                <img src={result.product.images[0]} alt={result.product.name}
                  className="w-20 h-24 rounded-xl object-cover bg-[#0d1224]"
                  onError={e => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/80x96/0d1224/00d4ff?text=?' }} />
                <div className="flex-1">
                  <p className="text-xs text-white/40">{result.product.brand}</p>
                  <h3 className="font-semibold text-white">{result.product.name}</h3>
                  <p className="text-[#00d4ff] font-medium mt-1">
                    {result.product.variants[0]?.currency} {Math.min(...result.product.variants.map(v => v.price)).toFixed(2)}
                  </p>
                  {result.store && (
                    <p className="text-xs text-white/40 mt-1">📍 {result.store.name ?? 'Store'}</p>
                  )}
                </div>
              </div>
            </Card>

            <div className="flex gap-3">
              <Button className="flex-1" onClick={() => navigate(`/tryon?product=${result.product.id}`)}>
                Virtual Try-On
              </Button>
              <Button variant="secondary" onClick={() => navigate(`/catalog/${result.product.id}`)}>
                View Details
              </Button>
            </div>

            <Button variant="ghost" className="w-full" onClick={() => { setResult(null); setManualCode('') }}>
              Scan Another
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
