import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Heart, ArrowLeft, ExternalLink, Info } from 'lucide-react'
import { DEMO_PRODUCTS } from '@/lib/demoData'
import { useAppStore } from '@/store'
import { Button, Badge, Card, Tabs } from '@/components/ui'

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { wishlist, toggleWishlist } = useAppStore()

  const product = DEMO_PRODUCTS.find(p => p.id === id)
  const [imgIdx, setImgIdx] = useState(0)
  const [selectedSize, setSelectedSize] = useState('')
  const [selectedColor, setSelectedColor] = useState('')
  const [tab, setTab] = useState('details')

  if (!product) return (
    <div className="min-h-screen bg-[#0a0e1a] pt-20 flex items-center justify-center">
      <div className="text-center">
        <p className="text-white/50">Product not found</p>
        <Button className="mt-4" onClick={() => navigate('/catalog')}>Back to Catalog</Button>
      </div>
    </div>
  )

  const colors = [...new Set(product.variants.map(v => v.color))]
  const sizes = [...new Set(product.variants.map(v => v.size))]
  const selectedVariant = product.variants.find(v => v.size === selectedSize && v.color === selectedColor)
  const isWishlisted = wishlist.includes(product.id)

  return (
    <div className="min-h-screen bg-[#0a0e1a] pt-20 px-4">
      <div className="max-w-6xl mx-auto py-8">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-white/50 hover:text-white mb-6 transition-colors">
          <ArrowLeft size={16} /> Back
        </button>

        <div className="grid lg:grid-cols-2 gap-10">
          {/* Images */}
          <div className="space-y-3">
            <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#0d1224]">
              <img src={product.images[imgIdx]} alt={product.name}
                className="w-full h-full object-cover"
                onError={e => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/600x800/0d1224/00d4ff?text=No+Image' }} />
            </div>
            {product.images.length > 1 && (
              <div className="flex gap-2">
                {product.images.map((img, i) => (
                  <button key={i} onClick={() => setImgIdx(i)}
                    className={`w-16 h-20 rounded-xl overflow-hidden border-2 transition-all ${i === imgIdx ? 'border-[#00d4ff]' : 'border-transparent'}`}>
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="space-y-5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-white/40 uppercase tracking-wide">{product.brand}</p>
                  <h1 className="text-2xl font-bold text-white mt-1">{product.name}</h1>
                </div>
                <button onClick={() => toggleWishlist(product.id)} className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all">
                  <Heart size={18} className={isWishlisted ? 'fill-red-400 text-red-400' : 'text-white/60'} />
                </button>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <Badge variant="neutral">{product.fitCategory} fit</Badge>
                <Badge variant="neutral">{product.gender}</Badge>
                <Badge variant="neutral">{product.category}</Badge>
                {product.source === 'demo' && <Badge variant="blue">Demo</Badge>}
              </div>
            </div>

            {/* Price */}
            <div className="text-3xl font-bold text-[#00d4ff]">
              {selectedVariant ? `${selectedVariant.currency} ${selectedVariant.price.toFixed(2)}` : `From ${product.variants[0]?.currency} ${Math.min(...product.variants.map(v => v.price)).toFixed(2)}`}
            </div>

            {/* Color selector */}
            <div>
              <p className="text-sm text-white/60 mb-2">Color {selectedColor && <span className="text-white">— {selectedColor}</span>}</p>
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
            </div>

            {/* Size selector */}
            <div>
              <p className="text-sm text-white/60 mb-2">Size {selectedSize && <span className="text-white">— {selectedSize}</span>}</p>
              <div className="flex gap-2 flex-wrap">
                {sizes.map(size => {
                  const available = product.variants.some(v => v.size === size && (!selectedColor || v.color === selectedColor) && v.stock > 0)
                  return (
                    <button key={size} onClick={() => setSelectedSize(size)} disabled={!available}
                      className={`px-4 py-2 rounded-xl text-sm border transition-all ${
                        selectedSize === size ? 'bg-[#00d4ff] text-[#0a0e1a] border-[#00d4ff] font-medium'
                          : available ? 'bg-white/5 border-white/10 text-white hover:border-[#00d4ff]/50'
                          : 'bg-white/5 border-white/5 text-white/20 cursor-not-allowed line-through'
                      }`}>
                      {size}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <Button className="flex-1" size="lg" onClick={() => navigate(`/tryon?product=${product.id}&size=${selectedSize}&color=${encodeURIComponent(selectedColor)}`)}>
                Virtual Try-On
              </Button>
              {product.productUrl && (
                <Button variant="secondary" size="lg" onClick={() => window.open(product.productUrl, '_blank')}>
                  <ExternalLink size={16} />
                </Button>
              )}
            </div>

            {/* Tabs */}
            <Tabs tabs={[{ id: 'details', label: 'Details' }, { id: 'fabric', label: 'Fabric' }, { id: 'sizing', label: 'Size Chart' }]}
              active={tab} onChange={setTab} />

            {tab === 'details' && (
              <div className="space-y-2 text-sm text-white/60">
                <p>{product.description}</p>
                {product.garmentMeasurements && (
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    {Object.entries(product.garmentMeasurements).map(([k, v]) => (
                      <div key={k} className="flex justify-between"><span className="text-white/40 capitalize">{k.replace('_cm', '').replace('_', ' ')}</span><span className="text-white">{v}cm</span></div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'fabric' && product.fabric && (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-white/40">Composition</span><span className="text-white">{product.fabric.composition}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Stretch</span><span className="text-white capitalize">{product.fabric.stretchCategory}</span></div>
                {product.fabric.weight_gsm && <div className="flex justify-between"><span className="text-white/40">Weight</span><span className="text-white">{product.fabric.weight_gsm} gsm</span></div>}
                <div className="flex items-start gap-2 mt-3 p-3 rounded-xl bg-white/5 text-xs text-white/40">
                  <Info size={12} className="mt-0.5 shrink-0" />
                  Fabric properties are based on product listing data. Actual feel and drape may vary.
                </div>
              </div>
            )}

            {tab === 'sizing' && product.sizeChart && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="text-left py-2 text-white/40 font-medium">Size</th>
                      {Object.keys(Object.values(product.sizeChart)[0]).map(k => (
                        <th key={k} className="text-right py-2 text-white/40 font-medium capitalize">{k.replace('_cm', '')}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(product.sizeChart).map(([size, measurements]) => (
                      <tr key={size} className={`border-b border-white/5 ${selectedSize === size ? 'bg-[#00d4ff]/5' : ''}`}>
                        <td className={`py-2 font-medium ${selectedSize === size ? 'text-[#00d4ff]' : 'text-white'}`}>{size}</td>
                        {Object.values(measurements).map((v, i) => (
                          <td key={i} className="text-right py-2 text-white/60">{v}cm</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
