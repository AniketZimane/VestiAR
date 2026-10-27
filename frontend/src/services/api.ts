import axios from 'axios'
import { useAppStore } from '@/store'
import type { User, BodyProfile, Product, TryOnSession, FitPrediction } from '@/types'

const api = axios.create({ baseURL: '/api', timeout: 30000 })
const aiApi = axios.create({ baseURL: '/ai', timeout: 120000 })

api.interceptors.request.use(cfg => {
  const token = useAppStore.getState().token
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

api.interceptors.response.use(r => r, err => {
  if (err.response?.status === 401) useAppStore.getState().clearAuth()
  return Promise.reject(err)
})

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data: { email: string; password: string; name: string }) =>
    api.post<{ user: User; token: string }>('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post<{ user: User; token: string }>('/auth/login', data),
  me: () => api.get<User>('/auth/me'),
  deleteAccount: () => api.delete('/auth/account'),
}

// ─── Body Profile ─────────────────────────────────────────────────────────────
export const bodyApi = {
  getProfile: () => api.get<BodyProfile>('/body/profile'),
  createScanSession: (data: { height_cm: number; weight_kg?: number }) =>
    api.post<{ sessionId: string }>('/body/scan-sessions', data),
  uploadScanImage: (sessionId: string, angle: string, file: Blob) => {
    const form = new FormData()
    form.append('image', file, `${angle}.jpg`)
    form.append('angle', angle)
    return api.post(`/body/scan-sessions/${sessionId}/images`, form)
  },
  submitScan: (sessionId: string) =>
    api.post<{ jobId: string }>(`/body/scan-sessions/${sessionId}/submit`),
  getReconstructionJob: (jobId: string) =>
    api.get<{ status: string; progress: number; profile?: BodyProfile }>(`/body/jobs/${jobId}`),
  updateProfile: (data: Partial<BodyProfile>) => api.patch<BodyProfile>('/body/profile', data),
  deleteSourceImages: (sessionId: string) =>
    api.delete(`/body/scan-sessions/${sessionId}/images`),
}

// ─── Catalog ──────────────────────────────────────────────────────────────────
export const catalogApi = {
  getProducts: (params?: {
    category?: string; gender?: string; search?: string
    page?: number; limit?: number; sort?: string
  }) => api.get<{ products: Product[]; total: number; page: number }>('/catalog/products', { params }),
  getProduct: (id: string) => api.get<Product>(`/catalog/products/${id}`),
  importFromUrl: (url: string) => api.post<Product>('/catalog/import-url', { url }),
  uploadGarmentImage: (file: File, metadata: Partial<Product>) => {
    const form = new FormData()
    form.append('image', file)
    form.append('metadata', JSON.stringify(metadata))
    return api.post<Product>('/catalog/upload', form)
  },
  resolveQr: (code: string) => api.get<{ product: Product; store?: unknown }>(`/catalog/qr/${code}`),
}

// ─── Try-On ───────────────────────────────────────────────────────────────────
export const tryOnApi = {
  startSession: (data: { productId: string; size: string; color: string }) =>
    api.post<TryOnSession>('/tryon/sessions', data),
  generateTryOn: (sessionId: string) =>
    aiApi.post<{ jobId: string }>(`/tryon/${sessionId}/generate`),
  getTryOnJob: (jobId: string) =>
    aiApi.get<{ status: string; progress: number; imageUrl?: string }>(`/tryon/jobs/${jobId}`),
  getFitPrediction: (productId: string, size: string) =>
    api.get<FitPrediction>(`/tryon/fit/${productId}/${size}`),
  submitFeedback: (sessionId: string, data: { fitAsExpected: boolean; notes?: string }) =>
    api.post(`/tryon/sessions/${sessionId}/feedback`, data),
}

// ─── Outfits / Wardrobe ───────────────────────────────────────────────────────
export const outfitApi = {
  saveOutfit: (data: { name: string; items: unknown[] }) =>
    api.post('/outfits', data),
  getOutfits: () => api.get('/outfits'),
  deleteOutfit: (id: string) => api.delete(`/outfits/${id}`),
}

export const wardrobeApi = {
  getWardrobe: () => api.get('/wardrobe'),
  addItem: (productId: string) => api.post('/wardrobe', { productId }),
  removeItem: (id: string) => api.delete(`/wardrobe/${id}`),
}

export default api
