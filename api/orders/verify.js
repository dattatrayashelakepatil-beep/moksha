import { respond } from '../../server/security/chat-guard.js'
import { getPaymentGatewayStatus, verifyWebhookSignature } from '../../server/payments/payment-provider.js'

const MAX_WEBHOOK_BYTES = 16_384

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  try {
    if (req.method !== 'POST') {
      return respond(res, { status: 405, body: { verified: false, error: 'Method not allowed.' } })
    }

    const gateway = getPaymentGatewayStatus()
    if (!gateway.configured) {
      return respond(res, {
        status: 503,
        body: { verified: false, error: 'Payment verification is disabled until merchant credentials are configured.' },
      })
    }

    const raw = Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body || {})

    if (Buffer.byteLength(raw, 'utf8') > MAX_WEBHOOK_BYTES) {
      return respond(res, { status: 413, body: { verified: false, error: 'Payload too large.' } })
    }

    const sig = req.headers['x-payment-signature']
    if (!verifyWebhookSignature(raw, sig)) {
      return respond(res, { status: 401, body: { verified: false, error: 'Invalid payment signature.' } })
    }

    return respond(res, { status: 503, body: { verified: false, error: 'Verification handler awaiting merchant integration.' } })
  } catch (err) {
    console.error('Order verify error:', err?.message)
    return respond(res, { status: 500, body: { verified: false, error: 'Payment verification failed.' } })
  }
}
