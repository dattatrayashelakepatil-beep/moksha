/**
 * Vercel serverless entry point for MOKSHA GUIDE.
 *
 * The browser calls the same origin (`/api/chat`), so there is no CORS hop and
 * no separate host to keep alive. Local development uses `npm run chat`
 * instead (see server/index.js) with a Vite proxy.
 */
import { FALLBACK_ERROR, handleChat } from '../server/chat-core.js'

const FUNCTION_TIMEOUT_MS = 45_000
const RATE_WINDOW_MS = 15 * 60 * 1000
const RATE_LIMIT = 60

// Best effort only: serverless instances do not share memory. The real guard is
// the rate limit on the Express server plus the per-instance cap below.
const hits = new Map()

function isRateLimited(ip) {
  const now = Date.now()

  if (hits.size > 5000) {
    for (const [key, value] of hits) {
      if (now - value.start > RATE_WINDOW_MS) hits.delete(key)
    }
  }

  const entry = hits.get(ip)
  if (!entry || now - entry.start > RATE_WINDOW_MS) {
    hits.set(ip, { start: now, count: 1 })
    return false
  }

  entry.count += 1
  return entry.count > RATE_LIMIT
}

function withTimeout(promise, ms) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('MOKSHA GUIDE timed out')), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).json({ error: 'Method not allowed.' })
    return
  }

  const forwarded = req.headers['x-forwarded-for']
  const ip =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
    req.socket?.remoteAddress ||
    'unknown'

  if (isRateLimited(ip)) {
    res.status(429).json({ error: 'Too many requests. Please try again later.' })
    return
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
    const result = await withTimeout(handleChat(body ?? {}), FUNCTION_TIMEOUT_MS)
    res.status(result.status).json(result.body)
  } catch (error) {
    console.error('MOKSHA GUIDE function error:', error?.message)
    res.status(500).json({ error: FALLBACK_ERROR })
  }
}
