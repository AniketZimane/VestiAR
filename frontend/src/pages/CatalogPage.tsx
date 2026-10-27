import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { DEMO_PRODUCTS, DEMO_CATEGORIES } from '@/lib/demoData'
import { ProductCard } from '@/components/catalog/ProductCard'
import { Input, Select, Badge, Button } from '@/components/ui'
import type { Product, GarmentCategory, Gender } from '@/types'

const SORT_OPTIONS = [
  { value: 'default', label: 'Default' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'name', label: 'Name A–Z' },
]

export default function CatalogPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string>('all')
  const [gender, setGender] = useState<string>('all')
  const [sort, setSort] = useState('default')
  const [showFilters, setShowFilters] = useState(false)

  const filtered = useMemo(() => {
    let products = [...DEMO_PRODUCTS]
    if (search) products = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.brand.toLowerCase().includes(search.toLowerCase()) || p.tags.some(t => t.includes(search.toLowerCase())))
    if (category !== 'all') products = products.filter(p => p.category === category)
    if (gender !== 'all') products = products.filter(p => p.gender === gender || p.gender === 'unisex')
    if (sort === 'price_asc') products.sort((a, b) => Math.min(...a.variants.map(v => v.price)) - Math.min(...b.variants.map(v => v.price)))
    if (sort === 'price_desc') products.sort((a, b) => Math.min(...b.variants.map(v => v.price)) - Math.min(...a.variants.map(v => v.price)))
    if (sort === 'name') products.sort((a, b) => a.name.localeCompare(b.name))
    return products
  }, [search, category, gender, sort])

  function handleTryOn(product: Product) {
    navigate(`/tryon?product=${product.id}`)
  }

  return (
    <div className="min-h-screen bg-[#0a0e1a] pt-20 px-4">
      <div className="max-w-7xl mx-auto py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Fashion Catalog</h1>
            <p className="text-white/50 text-sm mt-1">{filtered.length} products · Demo catalog</p>
          </div>
          <Badge variant="blue">Demo Products</Badge>
        </div>

        {/* Search + filters bar */}
        <div className="flex gap-3 mb-6 flex-wrap">
          <div className="flex-1 min-w-48 relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search garments, brands, tags…"
              className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-[#00d4ff]/50"
            />
            {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white"><X size={14} /></button>}
          </div>
          <Select options={[{ value: 'all', label: 'All Genders' }, { value: 'men', label: 'Men' }, { value: 'women', label: 'Women' }, { value: 'unisex', label: 'Unisex' }]}
            value={gender} onChange={e => setGender(e.target.value)} className="w-36" />
          <Select options={SORT_OPTIONS} value={sort} onChange={e => setSort(e.target.value)} className="w-44" />
          <Button variant="secondary" size="sm" onClick={() => setShowFilters(!showFilters)}>
            <SlidersHorizontal size={14} /> Filters
          </Button>
        </div>

        {/* Category pills */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          <button onClick={() => setCategory('all')}
            className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition-all ${category === 'all' ? 'bg-[#00d4ff] text-[#0a0e1a] font-medium' : 'bg-white/5 border border-white/10 text-white/60 hover:text-white'}`}>
            All
          </button>
          {DEMO_CATEGORIES.map(cat => (
            <button key={cat.id} onClick={() => setCategory(cat.id)}
              className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition-all flex items-center gap-1.5 ${category === cat.id ? 'bg-[#00d4ff] text-[#0a0e1a] font-medium' : 'bg-white/5 border border-white/10 text-white/60 hover:text-white'}`}>
              {cat.icon} {cat.label}
            </button>
          ))}
        </div>

        {/* Product grid */}
        {filtered.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-white/30 text-lg">No products found</p>
            <Button variant="ghost" className="mt-4" onClick={() => { setSearch(''); setCategory('all'); setGender('all') }}>Clear filters</Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {filtered.map(product => (
              <ProductCard key={product.id} product={product} onTryOn={handleTryOn} />
            ))}
          </div>
        )}

        {/* Demo notice */}
        <div className="mt-8 p-4 rounded-xl bg-[#00d4ff]/5 border border-[#00d4ff]/20 text-center">
          <p className="text-sm text-white/50">
            Showing demo catalog. Connect merchant APIs in the admin dashboard to display real products.
          </p>
        </div>
      </div>
    </div>
  )
}
