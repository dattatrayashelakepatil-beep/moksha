import express from 'express'
import { rateLimit } from 'express-rate-limit'
import cors from 'cors'
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import helmet from 'helmet'
import { FALLBACK_ERROR, handleChat } from './chat-core.js'

// Load server/.env no matter which folder the command is started from.
dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) })

const app = express()
const PORT = process.env.PORT || 4000

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please try again later.',
  },
})

const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  process.env.CLIENT_ORIGIN,
].filter(Boolean)

const isLocalOrigin = (origin) => {
  try {
    const { hostname } = new URL(origin)
    return hostname === 'localhost' || hostname === '127.0.0.1'
  } catch {
    return false
  }
}

app.use(helmet())
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || isLocalOrigin(origin)) {
        callback(null, true)
      } else {
        callback(null, false)
      }
    },
  })
)

app.use(express.json({ limit: '10kb' }))
app.use('/api', apiLimiter)

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    service: 'MOKSHA GUIDE API',
  })
})

// Gemini chatbot
app.post('/api/chat', async (req, res) => {
  try {
    const result = await handleChat(req.body ?? {})
    res.status(result.status).json(result.body)
  } catch (error) {
    console.error('MOKSHA GUIDE error:', error?.message)
    res.status(500).json({ error: FALLBACK_ERROR })
  }
})

app.listen(PORT, () => {
  console.log(`MOKSHA GUIDE backend running on port ${PORT}`)
})
