import { Router, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { db } from '../db/pool'
import { requireAuth, AuthRequest } from '../middleware/auth'

export const outfitRouter = Router()
outfitRouter.use(requireAuth)

outfitRouter.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await db.query('SELECT * FROM saved_outfits WHERE user_id=$1 ORDER BY created_at DESC', [req.userId])
    res.json(result.rows)
  } catch { res.status(500).json({ detail: 'Failed to fetch outfits' }) }
})

outfitRouter.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, items } = req.body
  if (!name) { res.status(400).json({ detail: 'name required' }); return }
  try {
    const id = uuid()
    await db.query('INSERT INTO saved_outfits (id, user_id, name, items) VALUES ($1,$2,$3,$4)', [id, req.userId, name, JSON.stringify(items ?? [])])
    res.status(201).json({ id, name, items, createdAt: new Date().toISOString() })
  } catch { res.status(500).json({ detail: 'Failed to save outfit' }) }
})

outfitRouter.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await db.query('DELETE FROM saved_outfits WHERE id=$1 AND user_id=$2', [req.params.id, req.userId])
    res.json({ detail: 'Outfit deleted' })
  } catch { res.status(500).json({ detail: 'Failed to delete outfit' }) }
})

// ─── Wardrobe ─────────────────────────────────────────────────────────────────
export const wardrobeRouter = Router()
wardrobeRouter.use(requireAuth)

wardrobeRouter.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await db.query('SELECT * FROM wardrobe_items WHERE user_id=$1 ORDER BY created_at DESC', [req.userId])
    res.json(result.rows)
  } catch { res.status(500).json({ detail: 'Failed to fetch wardrobe' }) }
})

wardrobeRouter.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { productId } = req.body
  if (!productId) { res.status(400).json({ detail: 'productId required' }); return }
  try {
    const id = uuid()
    await db.query('INSERT INTO wardrobe_items (id, user_id, product_id) VALUES ($1,$2,$3)', [id, req.userId, productId])
    res.status(201).json({ id, productId, createdAt: new Date().toISOString() })
  } catch { res.status(500).json({ detail: 'Failed to add to wardrobe' }) }
})

wardrobeRouter.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await db.query('DELETE FROM wardrobe_items WHERE id=$1 AND user_id=$2', [req.params.id, req.userId])
    res.json({ detail: 'Item removed' })
  } catch { res.status(500).json({ detail: 'Failed to remove item' }) }
})
