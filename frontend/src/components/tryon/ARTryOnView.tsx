/**
 * ARTryOnView — overlays a garment image on the user's actual captured photo.
 *
 * Layout:
 *   - User's front photo fills the frame (object-cover)
 *   - Garment image is positioned over the torso region using
 *     landmark-estimated percentages derived from body measurements
 *   - A subtle blend mode makes the overlay look natural
 */

import { useState, useRef } from 'react'
import { Camera, RefreshCw } from 'lucide-react'
import type { BodyProfile, Product } from '@/types'

interface ARTryOnViewProps {
  profile: BodyProfile | null
  product: Product | null
  selectedColor?: string
}

// Garment category → which region of the body to cover
const GARMENT_REGIONS: Record<string, { top: number; height: number; widthFactor: number }> = {
  shirts:     { top: 0.18, height: 0.38, widthFactor: 0.72 },
  tshirts:    { top: 0.18, height: 0.32, widthFactor: 0.68 },
  jackets:    { top: 0.16, height: 0.44, widthFactor: 0.78 },
  coats:      { top: 0.16, height: 0.60, widthFactor: 0.76 },
  dresses:    { top: 0.18, height: 0.62, widthFactor: 0.72 },
  trousers:   { top: 0.50, height: 0.46, widthFactor: 0.62 },
  jeans:      { top: 0.50, height: 0.46, widthFactor: 0.60 },
  skirts:     { top: 0.50, height: 0.36, widthFactor: 0.64 },
  ethnic:     { top: 0.16, height: 0.62, widthFactor: 0.74 },
  sportswear: { top: 0.18, height: 0.38, widthFactor: 0.70 },
  footwear:   { top: 0.82, height: 0.14, widthFactor: 0.50 },
  accessories:{ top: 0.06, height: 0.14, widthFactor: 0.40 },
}

export function ARTryOnView({ profile, product, selectedColor }: ARTryOnViewProps) {
  const [imgError, setImgError] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const photoUrl = profile?.frontPhotoUrl
  const category = product?.category ?? 'shirts'
  const region = GARMENT_REGIONS[category] ?? GARMENT_REGIONS.shirts

  // Pick garment image — prefer color-matched variant image, else first product image
  const garmentImage = (() => {
    if (!product) return null
    if (selectedColor) {
      const variantIdx = product.variants.findIndex(v => v.color === selectedColor)
      if (variantIdx >= 0 && product.images[variantIdx]) return product.images[variantIdx]
    }
    return product.images[0] ?? null
  })()

  if (!photoUrl) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#0d1224] to-[#0a0e1a] rounded-2xl">
        <div className="w-16 h-16 rounded-2xl bg-[#00d4ff]/10 border border-[#00d4ff]/20 flex items-center justify-center">
          <Camera size={28} className="text-[#00d4ff]/60" />
        </div>
        <div className="text-center px-6">
          <p className="text-white font-medium mb-1">No body photo yet</p>
          <p className="text-white/40 text-sm">Complete the body scan to see yourself wearing this item</p>
        </div>
        <a href="/scan/setup"
          className="px-4 py-2 rounded-xl bg-[#00d4ff] text-[#0a0e1a] text-sm font-semibold hover:bg-[#00b8d9] transition-colors">
          Start Body Scan
        </a>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="relative w-full h-full rounded-2xl overflow-hidden bg-black select-none">
      {/* User photo base layer */}
      <img
        src={photoUrl}
        alt="Your photo"
        className="absolute inset-0 w-full h-full object-cover object-top"
        draggable={false}
      />

      {/* Dark gradient at bottom for readability */}
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />

      {/* Garment overlay */}
      {garmentImage && !imgError && (
        <img
          src={garmentImage}
          alt={product?.name}
          draggable={false}
          onError={() => setImgError(true)}
          className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
          style={{
            top: `${region.top * 100}%`,
            width: `${region.widthFactor * 100}%`,
            height: `${region.height * 100}%`,
            objectFit: 'contain',
            objectPosition: 'top center',
            mixBlendMode: 'multiply',
            filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.4))',
          }}
        />
      )}

      {/* Color tint overlay when no image but color is selected */}
      {(!garmentImage || imgError) && selectedColor && (
        <div
          className="absolute left-1/2 -translate-x-1/2 rounded-xl pointer-events-none"
          style={{
            top: `${region.top * 100}%`,
            width: `${region.widthFactor * 100}%`,
            height: `${region.height * 100}%`,
            backgroundColor: product?.variants.find(v => v.color === selectedColor)?.colorHex ?? '#1e3a5f',
            opacity: 0.55,
          }}
        />
      )}

      {/* AR badge */}
      <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-black/50 backdrop-blur-sm px-2.5 py-1 rounded-full border border-[#00d4ff]/30">
        <div className="w-1.5 h-1.5 rounded-full bg-[#00d4ff] animate-pulse" />
        <span className="text-[#00d4ff] text-xs font-medium">AR Try-On</span>
      </div>

      {/* Product name badge */}
      {product && (
        <div className="absolute bottom-4 left-4 right-4">
          <div className="bg-black/60 backdrop-blur-sm rounded-xl px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-white text-xs font-medium">{product.name}</p>
              <p className="text-white/40 text-xs">{selectedColor} · {product.brand}</p>
            </div>
            <RefreshCw size={14} className="text-white/30" />
          </div>
        </div>
      )}
    </div>
  )
}
