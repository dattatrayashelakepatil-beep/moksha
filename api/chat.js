/**
 * Vercel serverless entry point for MOKSHA GUIDE.
 *
 * Every request passes the shared guard before the model is touched:
 * method, origin, content type, body size, shared rate limit, payload
 * validation, then the daily AI budget. See server/security/chat-guard.js.
 */

import { FALLBACK_ERROR, handleChat } from '../server/chat-core.js'
import { createChatGuard, respond } from '../server/security/chat-guard.js'

const FUNCTION_TIMEOUT_MS = 45_000

function withTimeout(promise, ms) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('MOKSHA GUIDE timed out')), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

function readPayload(guard, req) {
  const body = req.body

  // Vercel parses application/json for us; a string arrives when parsing failed.
  if (body && typeof body === 'object' && !Buffer.isBuffer(body)) {
    const size = guard.checkBodySize(Buffer.byteLength(JSON.stringify(body), 'utf8'))
    if (!size.ok) return size
    return { ok: true, payload: body }
  }

  const text = Buffer.isBuffer(body) ? body.toString('utf8') : body
  if (typeof text !== 'string' || !text.length) {
    return { ok: false, response: { status: 400, body: { error: 'Invalid request body.' } } }
  }
  return guard.parseBody(text)
}

function setCorsHeaders(guard, req, res, preflight = false) {
  const origin = req.headers.origin
  if (!origin || !guard.isOriginAllowed({ origin, requestHost: req.headers.host })) return false

  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Vary', 'Origin')
  if (preflight) {
    res.setHeader('Access-Control-Allow-Methods', 'POST')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.setHeader('Access-Control-Max-Age', '600')
  }
  return true
}

export function createChatHandler(guard = createChatGuard()) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store')

    try {
      const checked = await guard.inspect({
        method: req.method,
        headers: req.headers,
        socketAddress: req.socket?.remoteAddress,
        isVercel: true,
      })

      if (!checked.ok) return respond(res, checked.response)
      if (checked.preflight) {
        if (!setCorsHeaders(guard, req, res, true)) {
          return respond(res, {
            status: 403,
            body: { error: 'This request did not come from the MOKSHA X website.' },
          })
        }
        return respond(res, { status: 204 })
      }
      setCorsHeaders(guard, req, res)

      const parsed = readPayload(guard, req)
      if (!parsed.ok) return respond(res, parsed.response)

      const authorized = await guard.authorizePayload(parsed.payload)
      if (!authorized.ok) return respond(res, authorized.response)

      const result = await withTimeout(handleChat(parsed.payload), FUNCTION_TIMEOUT_MS)
      return respond(res, { status: result.status, body: result.body })
    } catch (error) {
      console.error('MOKSHA GUIDE function error:', error?.message)
      return respond(res, { status: 500, body: { error: FALLBACK_ERROR } })
    }
  }
}

export default createChatHandler()
