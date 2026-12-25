import { createChatGuard, respond } from '../../server/security/chat-guard.js'
import { getPaymentGatewayStatus, SERVER_CATALOG } from '../../server/payments/payment-provider.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function readBody(guard, req) {
  const body = req.body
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

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const guard = createChatGuard()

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
        return respond(res, { status: 403, body: { error: 'Origin not allowed.' } })
      }
      return respond(res, { status: 204 })
    }
    setCorsHeaders(guard, req, res)

    const parsed = readBody(guard, req)
    if (!parsed.ok) return respond(res, parsed.response)

    const payload = parsed.payload || {}
    if (typeof payload.website === 'string' && payload.website.trim().length > 0) {
      return respond(res, { status: 400, body: { error: 'Invalid submission.' } })
    }

    const kind = payload.kind === 'merchandise' || payload.kind === 'fest-pass' ? payload.kind : null
    const catalogGroup = kind ? SERVER_CATALOG[kind] : null
    const item = catalogGroup && typeof payload.itemId === 'string' ? catalogGroup[payload.itemId] : null

    if (!item) {
      return respond(res, { status: 400, body: { error: 'Unknown item selected.' } })
    }

    const qty = Number(payload.quantity)
    if (!Number.isInteger(qty) || qty < 1 || qty > 5) {
      return respond(res, { status: 400, body: { error: 'Quantity must be between 1 and 5.' } })
    }

    const customer = payload.customer || {}
    if (
      typeof customer.fullName !== 'string' ||
      !customer.fullName.trim() ||
      typeof customer.email !== 'string' ||
      !EMAIL_RE.test(customer.email.trim()) ||
      typeof customer.phone !== 'string' ||
      customer.phone.trim().length < 7
    ) {
      return respond(res, { status: 400, body: { error: 'Valid name, email, and phone are required.' } })
    }

    if (!item.open || item.priceInr === null) {
      return respond(res, {
        status: 503,
        body: {
          configured: false,
          error: 'Official pricing and checkout for this item have not yet been opened by the organisers.',
        },
      })
    }

    const gateway = getPaymentGatewayStatus()
    if (!gateway.configured) {
      return respond(res, {
        status: 503,
        body: {
          configured: false,
          error: 'Online payment gateway is not yet configured.',
        },
      })
    }

    // Provider order creation point when merchant credentials are configured.
    return respond(res, {
      status: 503,
      body: {
        configured: false,
        error: 'Merchant payment adapter not yet enabled.',
      },
    })
  } catch (err) {
    console.error('Order create error:', err?.message)
    return respond(res, { status: 500, body: { error: 'Unable to process order request.' } })
  }
}
