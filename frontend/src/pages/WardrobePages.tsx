import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Trash2, Plus, Heart, ShoppingBag, Layers } from 'lucide-react'
import { useAppStore } from '@/store'
import { DEMO_PRODUCTS } from '@/lib/demoData'
import { Button, Card, Badge } from '@/components/ui'
import { ProductCard } from '@/components/catalog/ProductCard'

// ─── Digital Wardrobe ─────────────────────────────────────────────────────────
export function WardrobePage() {
  const navigate = useNavigate()
  const { wardrobe, removeFromWardrobe } = useAppStore()

  return (
    <div className="min-h-screen bg-[#0a0e1a] pt-20 px-4">
      <div className="max-w-6xl mx-auto py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Digital Wardrobe</h1>
            <p className="text-white/50 text-sm mt-1">{wardrobe.length} items</p>
          </div>
          <Button onClick={() => navigate('/catalog')}><Plus size={14} /> Add Items</Button>
        </div>

        {wardrobe.length === 0 ? (
          <div className="text-center py-20">
            <ShoppingBag size={48} className="text-white/20 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-white/50 mb-2">Your wardrobe is empty</h2>
            <p className="text-white/30 mb-6">Add garments from the catalog to build your digital wardrobe.</p>
            <Button onClick={() => navigate('/catalog')}>Browse Catalog</Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {wardrobe.map(item => (
              <div key={item.id} className="relative group">
                <ProductCard product={item.product} onTryOn={p => navigate(`/tryon?product=${p.id}`)} />
                <button onClick={() => removeFromWardrobe(item.id)}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-red-500/20 border border-red-500/30 text-red-400 opacity-0 group-hover:opacity-100 transition-all">
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Wishlist ─────────────────────────────────────────────────────────────────
export function WishlistPage() {
  const navigate = useNavigate()
  const { wishlist, toggleWishlist } = useAppStore()
  const wishlisted = DEMO_PRODUCTS.filter(p => wishlist.includes(p.id))

  return (
    <div className="min-h-screen bg-[#0a0e1a] pt-20 px-4">
      <div className="max-w-6xl mx-auto py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Wishlist</h1>
            <p className="text-white/50 text-sm mt-1">{wishlisted.length} saved items</p>
          </div>
        </div>

        {wishlisted.length === 0 ? (
          <div className="text-center py-20">
            <Heart size={48} className="text-white/20 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-white/50 mb-2">No saved items</h2>
            <p className="text-white/30 mb-6">Heart products in the catalog to save them here.</p>
            <Button onClick={() => navigate('/catalog')}>Browse Catalog</Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {wishlisted.map(product => (
              <ProductCard key={product.id} product={product} onTryOn={p => navigate(`/tryon?product=${p.id}`)} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Outfit Composer ──────────────────────────────────────────────────────────
export function OutfitComposerPage() {
  const navigate = useNavigate()
  const { savedOutfits, addOutfit, removeOutfit } = useAppStore()
  const [outfitName, setOutfitName] = useState('')
  const [selectedItems, setSelectedItems] = useState<string[]>([])

  function saveOutfit() {
    if (!outfitName.trim() || selectedItems.length === 0) return
    addOutfit({
      id: `outfit-${Date.now()}`,
      name: outfitName,
      items: selectedItems.map(id => ({ productId: id, variantId: '', layer: 'top' as const })),
      createdAt: new Date().toISOString(),
    })
    setOutfitName('')
    setSelectedItems([])
  }

  function toggleItem(id: string) {
    setSelectedItems(s => s.includes(id) ? s.filter(i => i !== id) : [...s, id])
  }

  return (
    <div className="min-h-screen bg-[#0a0e1a] pt-20 px-4">
      <div className="max-w-6xl mx-auto py-8">
        <h1 className="text-2xl font-bold text-white mb-6">Outfit Composer</h1>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Compose */}
          <div className="lg:col-span-2 space-y-4">
            <Card className="p-4">
              <p className="text-sm font-medium text-white mb-3">Select garments for your outfit</p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {DEMO_PRODUCTS.map(product => (
                  <button key={product.id} onClick={() => toggleItem(product.id)}
                    className={`relative rounded-xl overflow-hidden aspect-[3/4] border-2 transition-all ${selectedItems.includes(product.id) ? 'border-[#00d4ff]' : 'border-transparent'}`}>
                    <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover"
                      onError={e => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/200x267/0d1224/00d4ff?text=?' }} />
                    {selectedItems.includes(product.id) && (
                      <div className="absolute inset-0 bg-[#00d4ff]/20 flex items-center justify-center">
                        <div className="w-8 h-8 rounded-full bg-[#00d4ff] flex items-center justify-center text-[#0a0e1a] font-bold">✓</div>
                      </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                      <p className="text-xs text-white truncate">{product.name}</p>
                    </div>
                  </button>
                ))}
              </div>
            </Card>
          </div>

          {/* Save panel */}
          <div className="space-y-4">
            <Card className="p-4 space-y-3">
              <p className="text-sm font-medium text-white">Save Outfit</p>
              <input value={outfitName} onChange={e => setOutfitName(e.target.value)}
                placeholder="Outfit name…"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-[#00d4ff]/50" />
              <p className="text-xs text-white/40">{selectedItems.length} items selected</p>
              <Button className="w-full" onClick={saveOutfit} disabled={!outfitName.trim() || selectedItems.length === 0}>
                Save Outfit
              </Button>
            </Card>

            {/* Saved outfits */}
            {savedOutfits.length > 0 && (
              <Card className="p-4 space-y-3">
                <p className="text-sm font-medium text-white">Saved Outfits</p>
                {savedOutfits.map(outfit => (
                  <div key={outfit.id} className="flex items-center justify-between p-2 rounded-lg bg-white/5">
                    <div>
                      <p className="text-sm text-white">{outfit.name}</p>
                      <p className="text-xs text-white/40">{outfit.items.length} items</p>
                    </div>
                    <button onClick={() => removeOutfit(outfit.id)} className="p-1 text-red-400/60 hover:text-red-400 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
