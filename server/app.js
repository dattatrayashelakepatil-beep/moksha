/**
 * Express app factory, used by `npm run chat` locally and by any self-hosted
 * deployment. The public chat route goes through the same guard as the Vercel
 * function, so the two entry points cannot drift apart.
 */

import express from 'express'
import helmet from 'helmet'
import { FALLBACK_ERROR, handleChat } from './chat-core.js'
import { createChatGuard, respond } from './security/chat-guard.js'

function bodyErrorResponse(error) {
  const status = error?.status === 413 || error?.type === 'entity.too.large' ? 413 : 400
  return {
    status,
    body: { error: status === 413 ? 'Request is too large.' : 'Invalid request body.' },
  }
}

export function createApp({ guard = createChatGuard(), log = console } = {}) {
  const app = express()
  app.disable('x-powered-by')

  app.use(helmet())

  // Reflect an allowed Origin only. Never a wildcard, never an unlisted host.
  app.use((req, res, next) => {
    const origin = req.headers.origin
    if (origin && guard.isOriginAllowed({ origin, requestHost: req.headers.host })) {
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Vary', 'Origin')
    }
    next()
  })

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'online',
      service: 'MOKSHA GUIDE API',
      protection: guard.mode,
    })
  })

  app.options('/api/chat', (req, res) => {
    const origin = req.headers.origin
    if (!origin || !guard.isOriginAllowed({ origin, requestHost: req.headers.host })) {
      respond(res, { status: 403, body: { error: 'This request did not come from the MOKSHA X website.' } })
      return
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.setHeader('Access-Control-Max-Age', '600')
    res.status(204).end()
  })

  app.post(
    '/api/chat',
    async (req, res, next) => {
      try {
        const checked = await guard.inspect({
          method: req.method,
          headers: req.headers,
          socketAddress: req.socket?.remoteAddress,
          isVercel: false,
        })
        if (!checked.ok) return respond(res, checked.response)
        return next()
      } catch (error) {
        log.error('MOKSHA GUIDE guard error:', error?.message)
        return respond(res, { status: 503, body: { error: FALLBACK_ERROR } })
      }
    },
    express.json({ limit: '10kb', type: 'application/json' }),
    async (req, res) => {
      try {
        const authorized = await guard.authorizePayload(req.body ?? {})
        if (!authorized.ok) return respond(res, authorized.response)

        const result = await handleChat(req.body ?? {})
        return respond(res, { status: result.status, body: result.body })
      } catch (error) {
        log.error('MOKSHA GUIDE error:', error?.message)
        return respond(res, { status: 500, body: { error: FALLBACK_ERROR } })
      }
    }
  )

  // Malformed JSON and oversized bodies get JSON here, not Express' HTML page.
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error)
    return respond(res, bodyErrorResponse(error))
  })

  return app
}
