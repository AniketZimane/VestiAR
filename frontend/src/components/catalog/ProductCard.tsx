import { useState } from 'react'
import { Heart, Eye, ShoppingBag, Star } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '@/store'
import { Badge, Button } from '@/components/ui'
import type { Product } from '@/types'

interface ProductCardProps {
  product: Product
  onTryOn?: (product: Product) => void
}

export function ProductCard({ product, onTryOn }: ProductCardProps) {
  const navigate = useNavigate()
  const { wishlist, toggleWishlist, addToCompare } = useAppStore()
  const [imgIdx, setImgIdx] = useState(0)
  const isWishlisted = wishlist.includes(product.id)

  const lowestPrice = Math.min(...product.variants.map(v => v.price))
  const currency = product.variants[0]?.currency ?? 'USD'

  return (
    <div className="group bg-white/5 backdrop-blur border border-white/10 rounded-2xl overflow-hidden hover:border-[#00d4ff]/30 transition-all duration-300">
      {/* Image */}
      <div className="relative aspect-[3/4] overflow-hidden bg-[#0d1224]">
        <img
          src={product.images[imgIdx] ?? '/placeholder.jpg'}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          onError={e => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/400x533/0d1224/00d4ff?text=No+Image' }}
        />

        {/* Image dots */}
        {product.images.length > 1 && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
            {product.images.map((_, i) => (
              <button key={i} onClick={() => setImgIdx(i)}
                className={`w-1.5 h-1.5 rounded-full transition-all ${i === imgIdx ? 'bg-[#00d4ff]' : 'bg-white/40'}`} />
            ))}
          </div>
        )}

        {/* Source badge */}
        {product.source === 'demo' && (
          <div className="absolute top-2 left-2">
            <Badge variant="blue">Demo</Badge>
          </div>
        )}

        {/* Wishlist */}
        <button
          onClick={() => toggleWishlist(product.id)}
          className="absolute top-2 right-2 p-1.5 rounded-full bg-black/40 backdrop-blur hover:bg-black/60 transition-all"
        >
          <Heart size={14} className={isWishlisted ? 'fill-red-400 text-red-400' : 'text-white/60'} />
        </button>

        {/* Quick actions overlay */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          <Button size="sm" onClick={() => onTryOn?.(product)}>
            <Eye size={13} /> Try On
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate(`/catalog/${product.id}`)}>
            View
          </Button>
        </div>
      </div>

      {/* Info */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-1">
          <div>
            <p className="text-xs text-white/40 uppercase tracking-wide">{product.brand}</p>
            <h3 className="text-sm font-medium text-white leading-tight">{product.name}</h3>
          </div>
          <span className="text-sm font-semibold text-[#00d4ff] whitespace-nowrap">
            {currency} {lowestPrice.toFixed(2)}
          </span>
        </div>

        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <Badge variant="neutral">{product.fitCategory}</Badge>
          <Badge variant="neutral">{product.gender}</Badge>
          {product.fabric?.stretchCategory !== 'none' && (
            <Badge variant="blue">{product.fabric?.stretchCategory} stretch</Badge>
          )}
        </div>

        {/* Sizes */}
        <div className="flex gap-1 mt-3 flex-wrap">
          {[...new Set(product.variants.map(v => v.size))].slice(0, 5).map(size => (
            <span key={size} className="px-2 py-0.5 text-xs bg-white/5 border border-white/10 rounded text-white/60">{size}</span>
          ))}
        </div>

        <div className="flex gap-2 mt-3">
          <Button size="sm" className="flex-1" onClick={() => onTryOn?.(product)}>
            Try On
          </Button>
          <button
            onClick={() => addToCompare(product)}
            className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-all"
            title="Add to compare"
          >
            <ShoppingBag size={13} className="text-white/60" />
          </button>
        </div>
      </div>
    </div>
  )
}
