import { Router, Response } from 'express'
import { v4 as uuid } from 'uuid'
import { db } from '../db/pool'
import { requireAuth, AuthRequest } from '../middleware/auth'

export const tryonRouter = Router()
tryonRouter.use(requireAuth)

tryonRouter.post('/sessions', async (req: AuthRequest, res: Response): Promise<void> => {
  const { productId, size, color } = req.body
  if (!productId || !size) { res.status(400).json({ detail: 'productId and size required' }); return }
  try {
    const id = uuid()
    await db.query(
      'INSERT INTO tryon_sessions (id, user_id, product_id, selected_size, selected_color) VALUES ($1,$2,$3,$4,$5)',
      [id, req.userId, productId, size, color ?? '']
    )
    res.status(201).json({ id, productId, selectedSize: size, selectedColor: color, createdAt: new Date().toISOString() })
  } catch (err) {
    res.status(500).json({ detail: 'Failed to create try-on session' })
  }
})

tryonRouter.get('/fit/:productId/:size', async (req: AuthRequest, res: Response): Promise<void> => {
  // Returns a basic fit prediction — full logic is in the frontend fitScoring.ts
  res.json({
    overallFit: 'relaxed_fit',
    recommendedSize: req.params.size,
    confidence: 0.5,
    details: [],
    warnings: ['Connect body profile for personalized fit analysis.'],
    explanation: `Size ${req.params.size} selected. Create a body profile for accurate recommendations.`,
  })
})

tryonRouter.post('/sessions/:sessionId/feedback', async (req: AuthRequest, res: Response): Promise<void> => {
  const { fitAsExpected, notes } = req.body
  try {
    await db.query(
      'INSERT INTO product_feedback (id, user_id, session_id, fit_as_expected, notes) VALUES ($1,$2,$3,$4,$5)',
      [uuid(), req.userId, req.params.sessionId, fitAsExpected, notes ?? '']
    )
    res.json({ detail: 'Feedback recorded. Thank you.' })
  } catch (err) {
    res.status(500).json({ detail: 'Failed to save feedback' })
  }
})
