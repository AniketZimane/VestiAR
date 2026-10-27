import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { authRouter } from './routes/auth'
import { bodyRouter } from './routes/body'
import { catalogRouter } from './routes/catalog'
import { tryonRouter } from './routes/tryon'
import { outfitRouter } from './routes/outfits'
import { wardrobeRouter } from './routes/wardrobe'

dotenv.config()

const app = express()
const PORT = process.env.PORT ?? 3001

app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:4173'], credentials: true }))
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

// Health check
app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'vestiar-api', ts: new Date().toISOString() }))

// Routes
app.use('/api/auth', authRouter)
app.use('/api/body', bodyRouter)
app.use('/api/catalog', catalogRouter)
app.use('/api/tryon', tryonRouter)
app.use('/api/outfits', outfitRouter)
app.use('/api/wardrobe', wardrobeRouter)

// 404
app.use((_req, res) => res.status(404).json({ detail: 'Not found' }))

// Error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err.stack)
  res.status(500).json({ detail: err.message ?? 'Internal server error' })
})

app.listen(PORT, () => console.log(`VestiAR API running on http://localhost:${PORT}`))

export default app
