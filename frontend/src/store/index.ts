import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, BodyProfile, Product, SavedOutfit, WardrobeItem, TryOnSession } from '@/types'

interface AppStore {
  // Auth
  user: User | null
  token: string | null
  setAuth: (user: User, token: string) => void
  clearAuth: () => void

  // Body Profile
  bodyProfile: BodyProfile | null
  setBodyProfile: (profile: BodyProfile) => void
  clearBodyProfile: () => void

  // Catalog
  wishlist: string[]
  toggleWishlist: (productId: string) => void

  // Try-On
  activeTryOn: TryOnSession | null
  setActiveTryOn: (session: TryOnSession | null) => void
  tryOnHistory: TryOnSession[]
  addTryOnHistory: (session: TryOnSession) => void

  // Outfit
  savedOutfits: SavedOutfit[]
  addOutfit: (outfit: SavedOutfit) => void
  removeOutfit: (id: string) => void

  // Wardrobe
  wardrobe: WardrobeItem[]
  addToWardrobe: (item: WardrobeItem) => void
  removeFromWardrobe: (id: string) => void

  // Comparison
  compareList: Product[]
  addToCompare: (product: Product) => void
  removeFromCompare: (id: string) => void
  clearCompare: () => void
}

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      setAuth: (user, token) => set({ user, token }),
      clearAuth: () => set({ user: null, token: null, bodyProfile: null }),

      bodyProfile: null,
      setBodyProfile: (profile) => set({ bodyProfile: profile }),
      clearBodyProfile: () => set({ bodyProfile: null }),

      wishlist: [],
      toggleWishlist: (id) => {
        const { wishlist } = get()
        set({ wishlist: wishlist.includes(id) ? wishlist.filter(i => i !== id) : [...wishlist, id] })
      },

      activeTryOn: null,
      setActiveTryOn: (session) => set({ activeTryOn: session }),
      tryOnHistory: [],
      addTryOnHistory: (session) => set(s => ({ tryOnHistory: [session, ...s.tryOnHistory].slice(0, 50) })),

      savedOutfits: [],
      addOutfit: (outfit) => set(s => ({ savedOutfits: [...s.savedOutfits, outfit] })),
      removeOutfit: (id) => set(s => ({ savedOutfits: s.savedOutfits.filter(o => o.id !== id) })),

      wardrobe: [],
      addToWardrobe: (item) => set(s => ({ wardrobe: [...s.wardrobe, item] })),
      removeFromWardrobe: (id) => set(s => ({ wardrobe: s.wardrobe.filter(w => w.id !== id) })),

      compareList: [],
      addToCompare: (product) => set(s => ({
        compareList: s.compareList.length < 3 && !s.compareList.find(p => p.id === product.id)
          ? [...s.compareList, product] : s.compareList
      })),
      removeFromCompare: (id) => set(s => ({ compareList: s.compareList.filter(p => p.id !== id) })),
      clearCompare: () => set({ compareList: [] }),
    }),
    { name: 'vestiar-store', partialize: (s) => ({ user: s.user, token: s.token, bodyProfile: s.bodyProfile, wishlist: s.wishlist, savedOutfits: s.savedOutfits, wardrobe: s.wardrobe, tryOnHistory: s.tryOnHistory }) }
  )
)
