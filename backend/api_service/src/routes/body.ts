import { Router, Response } from 'express'
import multer from 'multer'
import { v4 as uuid } from 'uuid'
import { db } from '../db/pool'
import { requireAuth, AuthRequest } from '../middleware/auth'

const upload = multer({ storage: multer.memoryStorage() })

export const bodyRouter = Router()
bodyRouter.use(requireAuth)

bodyRouter.get('/profile', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await db.query('SELECT * FROM body_profiles WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1', [req.userId])
    if (!result.rows.length) { res.status(404).json({ detail: 'No body profile found' }); return }
    const profile = result.rows[0]
    const measurements = await db.query('SELECT * FROM estimated_measurements WHERE profile_id=$1', [profile.id])
    const measurementMap: Record<string, unknown> = {}
    for (const m of measurements.rows) {
      measurementMap[m.measurement_key] = { value: parseFloat(m.value), unit: m.unit, confidence: m.confidence, source: m.source }
    }
    res.json({ ...profile, measurements: measurementMap })
  } catch (err) {
    res.status(500).json({ detail: 'Failed to fetch profile' })
  }
})

bodyRouter.patch('/profile', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await db.query('SELECT id FROM body_profiles WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1', [req.userId])
    if (!result.rows.length) { res.status(404).json({ detail: 'No profile to update' }); return }
    const profileId = result.rows[0].id
    const { skinTone } = req.body
    if (skinTone) await db.query('UPDATE body_profiles SET skin_tone=$1, updated_at=NOW() WHERE id=$2', [skinTone, profileId])
    res.json({ detail: 'Profile updated' })
  } catch (err) {
    res.status(500).json({ detail: 'Failed to update profile' })
  }
})

bodyRouter.post('/scan-sessions', async (req: AuthRequest, res: Response): Promise<void> => {
  const { height_cm, weight_kg } = req.body
  if (!height_cm) { res.status(400).json({ detail: 'height_cm required' }); return }
  try {
    const sessionId = uuid()
    await db.query(
      'INSERT INTO body_scan_sessions (id, user_id, height_cm, weight_kg, status) VALUES ($1,$2,$3,$4,$5)',
      [sessionId, req.userId, height_cm, weight_kg ?? null, 'pending']
    )
    res.status(201).json({ sessionId })
  } catch (err) {
    res.status(500).json({ detail: 'Failed to create scan session' })
  }
})

bodyRouter.post('/scan-sessions/:sessionId/images', upload.single('image'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { sessionId } = req.params
  const angle = req.body?.angle ?? 'front'
  try {
    const session = await db.query('SELECT id FROM body_scan_sessions WHERE id=$1 AND user_id=$2', [sessionId, req.userId])
    if (!session.rows.length) { res.status(404).json({ detail: 'Session not found' }); return }
    const imageId = uuid()
    await db.query(
      'INSERT INTO scan_image_metadata (id, session_id, angle, storage_key) VALUES ($1,$2,$3,$4)',
      [imageId, sessionId, angle, `scans/${req.userId}/${sessionId}/${angle}.jpg`]
    )
    res.status(201).json({ imageId })
  } catch (err) {
    res.status(500).json({ detail: 'Failed to save image metadata' })
  }
})

bodyRouter.post('/scan-sessions/:sessionId/submit', async (req: AuthRequest, res: Response): Promise<void> => {
  const { sessionId } = req.params
  try {
    const session = await db.query(
      'SELECT * FROM body_scan_sessions WHERE id=$1 AND user_id=$2', [sessionId, req.userId]
    )
    if (!session.rows.length) { res.status(404).json({ detail: 'Session not found' }); return }
    const jobId = uuid()
    await db.query('UPDATE body_scan_sessions SET status=$1, job_id=$2 WHERE id=$3', ['processing', jobId, sessionId])
    // In production: enqueue reconstruction job here
    // For now: create a parametric profile immediately
    await createParametricProfile(req.userId!, session.rows[0], jobId)
    res.json({ jobId })
  } catch (err) {
    res.status(500).json({ detail: 'Failed to submit scan' })
  }
})

bodyRouter.get('/jobs/:jobId', async (req: AuthRequest, res: Response): Promise<void> => {
  const { jobId } = req.params
  try {
    const session = await db.query('SELECT * FROM body_scan_sessions WHERE job_id=$1 AND user_id=$2', [jobId, req.userId])
    if (!session.rows.length) { res.status(404).json({ detail: 'Job not found' }); return }
    const s = session.rows[0]
    if (s.status === 'completed') {
      const profile = await db.query('SELECT * FROM body_profiles WHERE scan_session_id=$1', [s.id])
      res.json({ status: 'completed', progress: 100, profile: profile.rows[0] ?? null })
    } else {
      res.json({ status: s.status, progress: s.status === 'processing' ? 50 : 0 })
    }
  } catch (err) {
    res.status(500).json({ detail: 'Failed to get job status' })
  }
})

bodyRouter.delete('/scan-sessions/:sessionId/images', async (req: AuthRequest, res: Response): Promise<void> => {
  const { sessionId } = req.params
  try {
    await db.query('DELETE FROM scan_image_metadata WHERE session_id=$1', [sessionId])
    res.json({ detail: 'Source images deleted' })
  } catch (err) {
    res.status(500).json({ detail: 'Failed to delete images' })
  }
})

async function createParametricProfile(userId: string, session: Record<string, unknown>, jobId: string) {
  const h = parseFloat(String(session.height_cm)) || 170
  const scale = h / 170
  const profileId = uuid()
  await db.query(
    'INSERT INTO body_profiles (id, user_id, scan_session_id, skin_tone) VALUES ($1,$2,$3,$4)',
    [profileId, userId, session.id, '#c8956c']
  )
  const measurements = [
    { key: 'height_cm', value: h, unit: 'cm', confidence: 'high', source: 'manual' },
    { key: 'chest_cm', value: Math.round(96 * scale * 10) / 10, unit: 'cm', confidence: 'low', source: 'inferred' },
    { key: 'waist_cm', value: Math.round(80 * scale * 10) / 10, unit: 'cm', confidence: 'low', source: 'inferred' },
    { key: 'hips_cm', value: Math.round(96 * scale * 10) / 10, unit: 'cm', confidence: 'low', source: 'inferred' },
    { key: 'shoulder_width_cm', value: Math.round(44 * scale * 10) / 10, unit: 'cm', confidence: 'low', source: 'inferred' },
    { key: 'inseam_cm', value: Math.round(80 * scale * 10) / 10, unit: 'cm', confidence: 'low', source: 'inferred' },
  ]
  for (const m of measurements) {
    await db.query(
      'INSERT INTO estimated_measurements (id, profile_id, measurement_key, value, unit, confidence, source) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [uuid(), profileId, m.key, m.value, m.unit, m.confidence, m.source]
    )
  }
  await db.query('UPDATE body_scan_sessions SET status=$1 WHERE id=$2', ['completed', session.id])
}
