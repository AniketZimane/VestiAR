import { Router, Request, Response } from 'express'
import { requireAuth } from '../middleware/auth'

export const catalogRouter = Router()
catalogRouter.use(requireAuth)

// Demo products — mirrors frontend demoData.ts
const DEMO_PRODUCTS = [
  { id: 'demo-001', name: 'Classic Oxford Shirt', brand: 'VestiDemo', category: 'shirts', gender: 'men', fitCategory: 'regular', source: 'demo', images: ['https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=600'], variants: [{ id: 'v1', size: 'S', color: 'White', colorHex: '#ffffff', stock: 10, price: 59.99, currency: 'USD' }, { id: 'v2', size: 'M', color: 'White', colorHex: '#ffffff', stock: 15, price: 59.99, currency: 'USD' }, { id: 'v3', size: 'L', color: 'White', colorHex: '#ffffff', stock: 8, price: 59.99, currency: 'USD' }], garmentMeasurements: { chest_cm: 102, waist_cm: 96, shoulder_cm: 44, length_cm: 76 }, fabric: { composition: '100% Cotton', stretchCategory: 'none' }, tags: ['casual', 'formal'] },
  { id: 'demo-002', name: 'Slim Fit Jeans', brand: 'VestiDemo', category: 'jeans', gender: 'men', fitCategory: 'slim', source: 'demo', images: ['https://images.unsplash.com/photo-1542272604-787c3835535d?w=600'], variants: [{ id: 'v6', size: '30x32', color: 'Indigo', colorHex: '#4f46e5', stock: 10, price: 79.99, currency: 'USD' }, { id: 'v7', size: '32x32', color: 'Indigo', colorHex: '#4f46e5', stock: 14, price: 79.99, currency: 'USD' }], garmentMeasurements: { waist_cm: 82, hips_cm: 96, inseam_cm: 81 }, fabric: { composition: '98% Cotton, 2% Elastane', stretchCategory: 'low' }, tags: ['denim', 'casual'] },
  { id: 'demo-003', name: 'Floral Wrap Dress', brand: 'VestiDemo', category: 'dresses', gender: 'women', fitCategory: 'regular', source: 'demo', images: ['https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=600'], variants: [{ id: 'v10', size: 'XS', color: 'Floral Blue', colorHex: '#60a5fa', stock: 6, price: 89.99, currency: 'USD' }, { id: 'v11', size: 'S', color: 'Floral Blue', colorHex: '#60a5fa', stock: 10, price: 89.99, currency: 'USD' }], garmentMeasurements: { chest_cm: 90, waist_cm: 72, hips_cm: 96 }, fabric: { composition: '100% Viscose', stretchCategory: 'none' }, tags: ['floral', 'summer'] },
  { id: 'demo-004', name: 'Oversized Bomber Jacket', brand: 'VestiDemo', category: 'jackets', gender: 'unisex', fitCategory: 'oversized', source: 'demo', images: ['https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600'], variants: [{ id: 'v14', size: 'S', color: 'Olive', colorHex: '#6b7c3a', stock: 7, price: 129.99, currency: 'USD' }, { id: 'v15', size: 'M', color: 'Olive', colorHex: '#6b7c3a', stock: 9, price: 129.99, currency: 'USD' }], garmentMeasurements: { chest_cm: 120, shoulder_cm: 50, length_cm: 68 }, fabric: { composition: '100% Polyester', stretchCategory: 'none' }, tags: ['streetwear', 'outerwear'] },
  { id: 'demo-005', name: 'Performance Running Tee', brand: 'VestiDemo', category: 'sportswear', gender: 'unisex', fitCategory: 'slim', source: 'demo', images: ['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600'], variants: [{ id: 'v17', size: 'S', color: 'Cyan', colorHex: '#00d4ff', stock: 20, price: 34.99, currency: 'USD' }, { id: 'v18', size: 'M', color: 'Cyan', colorHex: '#00d4ff', stock: 25, price: 34.99, currency: 'USD' }], garmentMeasurements: { chest_cm: 100, length_cm: 70 }, fabric: { composition: '88% Polyester, 12% Elastane', stretchCategory: 'high' }, tags: ['sport', 'running'] },
  { id: 'demo-006', name: 'Kurta Set', brand: 'VestiDemo', category: 'ethnic', gender: 'men', fitCategory: 'relaxed', source: 'demo', images: ['https://images.unsplash.com/photo-1583391733956-6c78276477e2?w=600'], variants: [{ id: 'v21', size: 'M', color: 'Ivory', colorHex: '#fffff0', stock: 8, price: 69.99, currency: 'USD' }, { id: 'v22', size: 'L', color: 'Ivory', colorHex: '#fffff0', stock: 6, price: 69.99, currency: 'USD' }], garmentMeasurements: { chest_cm: 104, length_cm: 90 }, fabric: { composition: '100% Cotton', stretchCategory: 'none' }, tags: ['ethnic', 'traditional'] },
]

catalogRouter.get('/products', (_req: Request, res: Response) => {
  const { category, gender, search, page = '1', limit = '20', sort } = _req.query as Record<string, string>
  let products = [...DEMO_PRODUCTS]
  if (category) products = products.filter(p => p.category === category)
  if (gender) products = products.filter(p => p.gender === gender || p.gender === 'unisex')
  if (search) products = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.brand.toLowerCase().includes(search.toLowerCase()))
  if (sort === 'price_asc') products.sort((a, b) => a.variants[0].price - b.variants[0].price)
  if (sort === 'price_desc') products.sort((a, b) => b.variants[0].price - a.variants[0].price)
  const pageNum = parseInt(page)
  const limitNum = parseInt(limit)
  const total = products.length
  const paginated = products.slice((pageNum - 1) * limitNum, pageNum * limitNum)
  res.json({ products: paginated, total, page: pageNum })
})

catalogRouter.get('/products/:id', (req: Request, res: Response) => {
  const product = DEMO_PRODUCTS.find(p => p.id === req.params.id)
  if (!product) { res.status(404).json({ detail: 'Product not found' }); return }
  res.json(product)
})

catalogRouter.get('/qr/:code', (req: Request, res: Response) => {
  const { code } = req.params
  const product = DEMO_PRODUCTS.find(p => p.id === code) ?? DEMO_PRODUCTS[0]
  res.json({ product, store: { id: 'store-001', name: 'VestiAR Demo Store', address: '123 Fashion Street' } })
})

catalogRouter.post('/import-url', (_req: Request, res: Response) => {
  res.status(501).json({ detail: 'URL import requires merchant API integration. Not available in demo mode.' })
})
