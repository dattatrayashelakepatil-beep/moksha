import { createChatGuard, respond } from '../../server/security/chat-guard.js'
import { COMPETITION_STATUS } from '../../server/payments/payment-provider.js'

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
    if (checked.preflight) return respond(res, { status: 204 })

    const parsed = readBody(guard, req)
    if (!parsed.ok) return respond(res, parsed.response)

    const payload = parsed.payload || {}
    if (typeof payload.website === 'string' && payload.website.trim().length > 0) {
      return respond(res, { status: 400, body: { error: 'Invalid submission.' } })
    }

    const comp = typeof payload.competitionSlug === 'string' ? COMPETITION_STATUS[payload.competitionSlug] : null
    if (!comp) {
      return respond(res, { status: 400, body: { error: 'Unknown competition.' } })
    }

    if (
      typeof payload.fullName !== 'string' ||
      !payload.fullName.trim() ||
      typeof payload.email !== 'string' ||
      !EMAIL_RE.test(payload.email.trim()) ||
      typeof payload.phone !== 'string' ||
      payload.phone.trim().length < 7 ||
      typeof payload.college !== 'string' ||
      !payload.college.trim() ||
      typeof payload.city !== 'string' ||
      !payload.city.trim() ||
      payload.consentAccepted !== true
    ) {
      return respond(res, { status: 400, body: { error: 'Please complete all required fields and consent.' } })
    }

    if (!comp.open) {
      return respond(res, {
        status: 409,
        body: {
          error: `Registration for ${comp.title} is not yet open. Official dates and guidelines will be confirmed by the organisers.`,
        },
      })
    }

    return respond(res, {
      status: 503,
      body: { error: 'Competition registration storage is awaiting official activation.' },
    })
  } catch (err) {
    console.error('Competition register error:', err?.message)
    return respond(res, { status: 500, body: { error: 'Unable to process competition registration.' } })
  }
}
