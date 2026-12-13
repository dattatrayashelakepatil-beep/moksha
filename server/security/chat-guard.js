/**
 * One request guard shared by both public entry points:
 *   - api/chat.js      (Vercel serverless)
 *   - server/app.js    (Express, local and self-hosted)
 *
 * Order matters. Everything cheap runs first, the shared rate counter runs
 * before the body is parsed, and the daily AI budget is reserved only after
 * the payload has passed validation. A request that fails any step never
 * reaches Gemini.
 */

import { createHmac } from 'node:crypto'
import { validateChatPayload } from '../chat-core.js'
import { createChatLimiter, REASONS } from './limiter.js'
import { readConfig } from './config.js'

export const MAX_BODY_BYTES = 10 * 1024

const MESSAGES = {
  method: 'Method not allowed.',
  origin: 'This request did not come from the MOKSHA X website.',
  mediaType: 'Unsupported content type. Send application/json.',
  tooLarge: 'Request is too large.',
  ip: 'You are sending messages too quickly. Please wait a moment and try again.',
  global: 'MOKSHA GUIDE is very busy right now. Please try again in a moment.',
  budget: 'MOKSHA GUIDE has reached its daily limit. Please try again tomorrow.',
  unavailable: 'MOKSHA GUIDE is temporarily unavailable. Please try again shortly.',
  malformed: 'Invalid request body.',
}

function jsonResponse(status, error, headers) {
  return { status, body: { error }, headers }
}

function firstToken(value) {
  return String(value).split(',')[0].trim()
}

function lastToken(value) {
  const parts = String(value).split(',').map((part) => part.trim()).filter(Boolean)
  return parts.length ? parts[parts.length - 1] : ''
}

function headerValue(headers, name) {
  const raw = headers?.[name] ?? headers?.[name.toLowerCase()]
  return Array.isArray(raw) ? raw[0] : raw
}

export function isLocalHostname(hostname) {
  const value = String(hostname ?? '').toLowerCase()
  return value === 'localhost' || value === '127.0.0.1' || value === '::1' || value === '[::1]'
}

/** Vercel overwrites x-forwarded-for; x-vercel-forwarded-for survives a proxy. */
export function resolveClientIp({ headers, socketAddress, isVercel = false, trustProxy = false }) {
  if (isVercel) {
    // Only headers the platform itself sets. A client-supplied x-forwarded-for
    // never reaches this branch, so spoofing it changes nothing.
    const vercelIp = headerValue(headers, 'x-vercel-forwarded-for') ?? headerValue(headers, 'x-real-ip')
    if (vercelIp) return firstToken(vercelIp)
    return socketAddress || 'unknown'
  }

  if (trustProxy) {
    const forwarded = headerValue(headers, 'x-forwarded-for')
    if (forwarded) return lastToken(forwarded)
  }

  return socketAddress || 'unknown'
}

/** Daily-rotating HMAC so no raw IP is ever stored and days are not linkable. */
export function hashClientIp(ip, secret, nowMs = Date.now()) {
  const day = new Date(nowMs).toISOString().slice(0, 10)
  const dailyKey = createHmac('sha256', secret).update(day).digest('hex')
  return createHmac('sha256', dailyKey).update(String(ip)).digest('hex').slice(0, 20)
}

export function isAllowedOrigin({ origin, requestHost, config, deployed }) {
  if (!origin) return config.allowMissingOrigin
  if (origin === 'null') return false

  let parsed
  try {
    parsed = new URL(origin)
  } catch {
    return false
  }

  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalHostname(parsed.hostname))) {
    return false
  }

  const normalized = origin.replace(/\/+$/, '')
  if (config.allowedOrigins.some((allowed) => allowed.replace(/\/+$/, '') === normalized)) {
    return true
  }

  // Same-origin requests: the browser's Host header must match the Origin.
  if (requestHost && parsed.host.toLowerCase() === String(requestHost).toLowerCase()) {
    return true
  }

  if (!deployed && isLocalHostname(parsed.hostname)) return true

  return false
}

export function isJsonContentType(value) {
  if (!value) return false
  return /^\s*application\/json\s*(;.*)?$/i.test(String(value))
}

/** Writes a guard response on both Express and Vercel, which share this shape. */
export function respond(res, spec) {
  if (spec.headers) {
    for (const [key, value] of Object.entries(spec.headers)) res.setHeader(key, String(value))
  }
  if (spec.status === 204 || spec.body === undefined) {
    res.status(spec.status).end()
    return
  }
  res.status(spec.status).json(spec.body)
}

export function createChatGuard(env = process.env, options = {}) {
  const config = readConfig(env)
  const log = options.log ?? console
  const now = options.now ?? (() => Date.now())
  const { limiter, mode } = createChatLimiter(env, { fetchImpl: options.fetchImpl, now, log })

  function checkBodySize(byteLength) {
    if (Number(byteLength) > MAX_BODY_BYTES) {
      return { ok: false, response: jsonResponse(413, MESSAGES.tooLarge) }
    }
    return { ok: true }
  }

  const rateLimitResponse = (result) => {
    if (result.reason === REASONS.BUDGET) {
      return jsonResponse(503, MESSAGES.budget, { 'Retry-After': result.retryAfter })
    }
    if (result.reason === REASONS.UNAVAILABLE) {
      log.error('MOKSHA GUIDE: rate-limit store unavailable, refusing the request before any AI call.')
      return jsonResponse(503, MESSAGES.unavailable, { 'Retry-After': result.retryAfter ?? 15 })
    }
    return jsonResponse(429, result.reason === REASONS.GLOBAL ? MESSAGES.global : MESSAGES.ip, {
      'Retry-After': result.retryAfter,
    })
  }

  return {
    config,
    mode,

    isOriginAllowed({ origin, requestHost }) {
      return isAllowedOrigin({ origin, requestHost, config, deployed: config.deployed })
    },

    /**
     * Cheap checks plus the shared rate counter. Call before parsing the body.
     */
    async inspect({ method, headers, socketAddress, isVercel = false }) {
      const verb = String(method ?? '').toUpperCase()

      if (verb === 'OPTIONS') return { ok: true, preflight: true }

      if (verb !== 'POST') {
        return {
          ok: false,
          response: {
            ...jsonResponse(405, MESSAGES.method),
            headers: { Allow: 'POST, OPTIONS' },
          },
        }
      }

      if (
        !isAllowedOrigin({
          origin: headerValue(headers, 'origin'),
          requestHost: headerValue(headers, 'host'),
          config,
          deployed: config.deployed,
        })
      ) {
        return { ok: false, response: jsonResponse(403, MESSAGES.origin) }
      }

      if (!isJsonContentType(headerValue(headers, 'content-type'))) {
        return { ok: false, response: jsonResponse(415, MESSAGES.mediaType) }
      }

      const declaredLength = Number(headerValue(headers, 'content-length'))
      if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
        return { ok: false, response: jsonResponse(413, MESSAGES.tooLarge) }
      }

      const ip = resolveClientIp({ headers, socketAddress, isVercel, trustProxy: config.trustProxy })
      const ipHash = hashClientIp(ip, config.ipHashSecret, now())

      const rate = await limiter.checkRate(ipHash)
      if (!rate.ok) return { ok: false, response: rateLimitResponse(rate) }

      return { ok: true, ipHash }
    },

    /** Rejects an oversized body when the length header was absent. */
    checkBodySize,

    /** Parses a raw body; never throws and never echoes the parser message. */
    parseBody(raw) {
      const text = typeof raw === 'string' ? raw : ''
      const size = checkBodySize(Buffer.byteLength(text, 'utf8'))
      if (!size.ok) return size
      try {
        const parsed = JSON.parse(text)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return { ok: false, response: jsonResponse(400, MESSAGES.malformed) }
        }
        return { ok: true, payload: parsed }
      } catch {
        return { ok: false, response: jsonResponse(400, MESSAGES.malformed) }
      }
    },

    /** Validates the payload, then reserves the worst-case AI cost for it. */
    async authorizePayload(payload) {
      const validation = validateChatPayload(payload)
      if (validation.error) {
        return { ok: false, response: jsonResponse(400, validation.error) }
      }

      const reserved = await limiter.reserveBudget(config.aiOpsPerRequest)
      if (!reserved.ok) return { ok: false, response: rateLimitResponse(reserved) }

      return { ok: true, reservedOps: config.aiOpsPerRequest }
    },
  }
}
