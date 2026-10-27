import { Router, Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { v4 as uuid } from 'uuid'
import { db } from '../db/pool'
import { requireAuth, AuthRequest } from '../middleware/auth'

export const authRouter = Router()

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret'
const JWT_EXPIRES = '7d'

authRouter.post('/register', async (req: Request, res: Response): Promise<void> => {
  const { email, password, name } = req.body
  if (!email || !password || !name) { res.status(400).json({ detail: 'email, password, name required' }); return }
  if (password.length < 8) { res.status(400).json({ detail: 'Password must be at least 8 characters' }); return }
  try {
    const exists = await db.query('SELECT id FROM users WHERE email=$1', [email])
    if (exists.rows.length) { res.status(409).json({ detail: 'Email already registered' }); return }
    const hash = await bcrypt.hash(password, 12)
    const id = uuid()
    await db.query(
      'INSERT INTO users (id, email, password_hash, name) VALUES ($1,$2,$3,$4)',
      [id, email, hash, name]
    )
    const token = jwt.sign({ userId: id }, JWT_SECRET, { expiresIn: JWT_EXPIRES })
    res.status(201).json({ user: { id, email, name, hasBodyProfile: false, createdAt: new Date().toISOString() }, token })
  } catch (err) {
    console.error(err)
    res.status(500).json({ detail: 'Registration failed' })
  }
})

authRouter.post('/login', async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body
  if (!email || !password) { res.status(400).json({ detail: 'email and password required' }); return }
  try {
    const result = await db.query('SELECT id, email, name, password_hash FROM users WHERE email=$1', [email])
    const user = result.rows[0]
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      res.status(401).json({ detail: 'Invalid credentials' }); return
    }
    const profileResult = await db.query('SELECT id FROM body_profiles WHERE user_id=$1 LIMIT 1', [user.id])
    const hasBodyProfile = profileResult.rows.length > 0
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: JWT_EXPIRES })
    res.json({ user: { id: user.id, email: user.email, name: user.name, hasBodyProfile, createdAt: user.created_at }, token })
  } catch (err) {
    console.error(err)
    res.status(500).json({ detail: 'Login failed' })
  }
})

authRouter.get('/me', requireAuth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await db.query('SELECT id, email, name, created_at FROM users WHERE id=$1', [req.userId])
    if (!result.rows.length) { res.status(404).json({ detail: 'User not found' }); return }
    const user = result.rows[0]
    const profileResult = await db.query('SELECT id FROM body_profiles WHERE user_id=$1 LIMIT 1', [user.id])
    res.json({ ...user, hasBodyProfile: profileResult.rows.length > 0, createdAt: user.created_at })
  } catch (err) {
    res.status(500).json({ detail: 'Failed to fetch user' })
  }
})

authRouter.delete('/account', requireAuth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await db.query('DELETE FROM users WHERE id=$1', [req.userId])
    res.json({ detail: 'Account deleted' })
  } catch (err) {
    res.status(500).json({ detail: 'Failed to delete account' })
  }
})
