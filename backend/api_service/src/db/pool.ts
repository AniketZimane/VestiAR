import { Pool } from 'pg'
import dotenv from 'dotenv'
dotenv.config()

export const db = new Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgresql://vestiar:vestiar@localhost:5432/vestiar',
  max: 10,
  idleTimeoutMillis: 30000,
})

db.on('error', (err) => console.error('DB pool error:', err))
