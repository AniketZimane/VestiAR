import { useState, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { RotateCcw, Sun, Moon, Zap, Save, Share2, ChevronLeft, ChevronRight, Info } from 'lucide-react'
import { DEMO_PRODUCTS } from '@/lib/demoData'
import { useAppStore } from '@/store'
import { calculateFit } from '@/lib/fitScoring'
import { AvatarViewer } from '@/components/avatar/AvatarViewer'
import { FitPanel } from '@/components/tryon/FitPanel'
import { ARTryOnView } from '@/components/tryon/ARTryOnView'
import { Button, Card, Tabs, Spinner } from '@/components/ui'
import type { Product, FitPrediction } from '@/types'

const LIGHTING_PRESETS = [
  { id: 'city', label: 'Daylight', icon: Sun },
  { id: 'night', label: 'Indoor', icon: Moon },
  { id: 'warehouse', label: 'Warm', icon: Zap },
]

const POSE_OPTIONS = [
  { id: 'standing', label: 'Standing' },
  { id: 'walking', label: 'Walking' },
  { id: 'arms_raised', label: 'Arms Raised' },
] as const

export default function TryOnStudioPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { bodyProfile, addTryOnHistory, setActiveTryOn } = useAppStore()

  const productId = params.get('product') ?? DEMO_PRODUCTS[0].id
  const [product, setProduct] = useState<Product | null>(null)
  const [selectedSize, setSelectedSize] = useState(params.get('size') ?? '')
  const [selectedColor, setSelectedColor] = useState(params.get('color') ?? '')
  const [lighting, setLighting] = useState('city')
  const [pose, setPose] = useState<'standing' | 'walking' | 'arms_raised'>('standing')
  const [tab, setTab] = useState('fit')
  const [fitPrediction, setFitPrediction] = useState<FitPrediction | null>(null)
  const [autoRotate, setAutoRotate] = useState(false)
  const [showMeasurements, setShowMeasurements] = useState(false)
  const [viewMode, setViewMode] = useState<'ar' | '3d'>(bodyProfile?.frontPhotoUrl ? 'ar' : '3d')

  useEffect(() => {
    const p = DEMO_PRODUCTS.find(p => p.id === productId) ?? DEMO_PRODUCTS[0]
    setProduct(p)
    if (!selectedSize && p.variants[0]) setSelectedSize(p.variants[0].size)
    if (!selectedColor && p.variants[0]) setSelectedColor(p.variants[0].color)
  }, [productId])

  useEffect(() => {
    if (!product || !selectedSize) return
    const variant = product.variants.find(v => v.size === selectedSize)
    if (!variant || !product.garmentMeasurements || !product.sizeChart) {
      setFitPrediction(null)
      return
    }
    const bodyMeasurements = bodyProfile ? Object.fromEntries(
      Object.entries(bodyProfile.measurements).map(([k, v]) => [k, v.value])
    ) : {}
    const prediction = calculateFit(bodyMeasurements, product.garmentMeasurements, product.sizeChart, product.category)
    setFitPrediction(prediction)
  }, [product, selectedSize, bodyProfile])

  function handleSaveSession() {
    if (!product) return
    addTryOnHistory({
      id: `session-${Date.now()}`,
      productId: product.id,
      selectedSize,
      selectedColor,
      fitPrediction: fitPrediction ?? undefined,
      createdAt: new Date().toISOString(),
    })
  }

  const garmentColor = product?.variants.find(v => v.color === selectedColor)?.colorHex ?? '#1e3a5f'
  const sizes = product ? [...new Set(product.variants.map(v => v.size))] : []
  const colors = product ? [...new Set(product.variants.map(v => v.color))] : []

  if (!product) return <div className="min-h-screen bg-[#0a0e1a] pt-20 flex items-center justify-center"><Spinner size="lg" /></div>

  return (
    <div className="min-h-screen bg-[#0a0e1a] pt-20">
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate(-1)} className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all">
              <ChevronLeft size={16} className="text-white/60" />
            </button>
            <div>
              <h1 className="font-bold text-white">{product.name}</h1>
              <p className="text-xs text-white/40">{product.brand} · Virtual Try-On Studio</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={handleSaveSession}><Save size={14} /> Save</Button>
            <Button variant="secondary" size="sm"><Share2 size={14} /> Share</Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Viewer column */}
          <div className="lg:col-span-2 space-y-3">

            {/* AR / 3D toggle */}
            <div className="flex gap-1 p-1 bg-white/5 rounded-xl border border-white/10">
              <button onClick={() => setViewMode('ar')}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                  viewMode === 'ar' ? 'bg-[#00d4ff] text-[#0a0e1a]' : 'text-white/50 hover:text-white'
                }`}>
                📸 AR Try-On
              </button>
              <button onClick={() => setViewMode('3d')}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                  viewMode === '3d' ? 'bg-[#00d4ff] text-[#0a0e1a]' : 'text-white/50 hover:text-white'
                }`}>
                🧍 3D Avatar
              </button>
            </div>

            {/* Viewer */}
            <div className="relative h-[520px] rounded-2xl overflow-hidden">
              {viewMode === 'ar' ? (
                <ARTryOnView
                  profile={bodyProfile}
                  product={product}
                  selectedColor={selectedColor}
                />
              ) : (
                <>
                  <AvatarViewer
                    profile={bodyProfile}
                    garmentColor={garmentColor}
                    showMeasurements={showMeasurements}
                    autoRotate={autoRotate}
                    pose={pose}
                  />

                  {/* 3D controls overlay */}
                  <div className="absolute top-4 left-4 flex flex-col gap-2">
                    {LIGHTING_PRESETS.map(({ id, label, icon: Icon }) => (
                      <button key={id} onClick={() => setLighting(id)}
                        className={`p-2 rounded-lg backdrop-blur transition-all ${lighting === id ? 'bg-[#00d4ff]/20 border border-[#00d4ff]/40' : 'bg-black/30 border border-white/10'}`}
                        title={label}>
                        <Icon size={14} className={lighting === id ? 'text-[#00d4ff]' : 'text-white/60'} />
                      </button>
                    ))}
                  </div>

                  <div className="absolute top-4 right-4 flex flex-col gap-2">
                    <button onClick={() => setAutoRotate(!autoRotate)}
                      className={`p-2 rounded-lg backdrop-blur transition-all ${autoRotate ? 'bg-[#00d4ff]/20 border border-[#00d4ff]/40' : 'bg-black/30 border border-white/10'}`}
                      title="Auto rotate">
                      <RotateCcw size={14} className={autoRotate ? 'text-[#00d4ff]' : 'text-white/60'} />
                    </button>
                    <button onClick={() => setShowMeasurements(!showMeasurements)}
                      className={`p-2 rounded-lg backdrop-blur transition-all ${showMeasurements ? 'bg-[#00d4ff]/20 border border-[#00d4ff]/40' : 'bg-black/30 border border-white/10'}`}
                      title="Show measurements">
                      <Info size={14} className={showMeasurements ? 'text-[#00d4ff]' : 'text-white/60'} />
                    </button>
                  </div>

                  {!bodyProfile && (
                    <div className="absolute bottom-4 left-4 right-4">
                      <div className="bg-amber-500/20 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-400 text-center">
                        No body profile — showing parametric placeholder.{' '}
                        <button onClick={() => navigate('/scan/setup')} className="underline">Create your body twin</button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Pose selector — only for 3D */}
            {viewMode === '3d' && (
              <div className="flex gap-2">
                {POSE_OPTIONS.map(p => (
                  <button key={p.id} onClick={() => setPose(p.id)}
                    className={`flex-1 py-2 rounded-xl text-sm transition-all ${pose === p.id ? 'bg-[#00d4ff] text-[#0a0e1a] font-medium' : 'bg-white/5 border border-white/10 text-white/60 hover:text-white'}`}>
                    {p.label}
                  </button>
                ))}
              </div>
            )}

            {/* AR hint — only when no photo */}
            {viewMode === 'ar' && !bodyProfile?.frontPhotoUrl && (
              <Card className="p-4">
                <div className="flex items-start gap-3">
                  <Info size={16} className="text-[#00d4ff] mt-0.5 shrink-0" />
                  <p className="text-xs text-white/50 leading-relaxed">
                    <strong className="text-white/70">To see AR try-on:</strong> Complete the body scan — your front photo will be used as the base layer with the garment overlaid on top.
                  </p>
                </div>
              </Card>
            )}
          </div>

          {/* Right panel */}
          <div className="space-y-4">
            {/* Product info */}
            <Card className="p-4">
              <div className="flex gap-3">
                <img src={product.images[0]} alt={product.name} className="w-16 h-20 rounded-xl object-cover bg-[#0d1224]"
                  onError={e => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/64x80/0d1224/00d4ff?text=?' }} />
                <div className="flex-1">
                  <p className="text-xs text-white/40">{product.brand}</p>
                  <p className="text-sm font-medium text-white">{product.name}</p>
                  <p className="text-[#00d4ff] font-semibold mt-1">
                    {product.variants[0]?.currency} {Math.min(...product.variants.map(v => v.price)).toFixed(2)}
                  </p>
                </div>
              </div>
            </Card>

            {/* Size selector */}
            <Card className="p-4 space-y-3">
              <p className="text-sm font-medium text-white">Size</p>
              <div className="flex gap-2 flex-wrap">
                {sizes.map(size => (
                  <button key={size} onClick={() => setSelectedSize(size)}
                    className={`px-3 py-1.5 rounded-lg text-sm border transition-all ${selectedSize === size ? 'bg-[#00d4ff] text-[#0a0e1a] border-[#00d4ff] font-medium' : 'bg-white/5 border-white/10 text-white/60 hover:border-[#00d4ff]/50'}`}>
                    {size}
                  </button>
                ))}
              </div>
              {fitPrediction && (
                <p className="text-xs text-[#00d4ff]">
                  Recommended: <strong>{fitPrediction.recommendedSize}</strong>
                </p>
              )}
            </Card>

            {/* Color selector */}
            <Card className="p-4 space-y-3">
              <p className="text-sm font-medium text-white">Color — {selectedColor}</p>
              <div className="flex gap-2 flex-wrap">
                {colors.map(color => {
                  const variant = product.variants.find(v => v.color === color)
                  return (
                    <button key={color} onClick={() => setSelectedColor(color)}
                      className={`w-8 h-8 rounded-full border-2 transition-all ${selectedColor === color ? 'border-[#00d4ff] scale-110' : 'border-white/20'}`}
                      style={{ backgroundColor: variant?.colorHex ?? '#888' }}
                      title={color} />
                  )
                })}
              </div>
            </Card>

            {/* Fit panel */}
            <Tabs tabs={[{ id: 'fit', label: 'Fit Analysis' }, { id: 'fabric', label: 'Fabric' }]}
              active={tab} onChange={setTab} />

            {tab === 'fit' && (
              fitPrediction ? (
                <FitPanel prediction={fitPrediction} productName={product.name} selectedSize={selectedSize} />
              ) : (
                <Card className="p-4 text-center text-sm text-white/40">
                  <p>Select a size to see fit analysis</p>
                  {!bodyProfile && <p className="mt-1 text-xs">Create a body profile for personalized recommendations</p>}
                </Card>
              )
            )}

            {tab === 'fabric' && product.fabric && (
              <Card className="p-4 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-white/40">Composition</span><span className="text-white">{product.fabric.composition}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Stretch</span><span className="text-white capitalize">{product.fabric.stretchCategory}</span></div>
                {product.fabric.weight_gsm && <div className="flex justify-between"><span className="text-white/40">Weight</span><span className="text-white">{product.fabric.weight_gsm} gsm</span></div>}
              </Card>
            )}

            <Button className="w-full" onClick={() => navigate(`/catalog/${product.id}`)}>
              View Product Details <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
