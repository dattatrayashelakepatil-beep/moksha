import { createChatGuard, respond } from '../../server/security/chat-guard.js'
import { getPaymentGatewayStatus, verifyWebhookSignature } from '../../server/payments/payment-provider.js'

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

    const gateway = getPaymentGatewayStatus()
    if (!gateway.configured) {
      return respond(res, {
        status: 503,
        body: { verified: false, error: 'Payment verification is disabled until merchant credentials are configured.' },
      })
    }

    const sig = req.headers['x-payment-signature']
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {})
    if (!verifyWebhookSignature(raw, sig)) {
      return respond(res, { status: 401, body: { verified: false, error: 'Invalid payment signature.' } })
    }

    return respond(res, { status: 503, body: { verified: false, error: 'Verification handler awaiting merchant integration.' } })
  } catch (err) {
    console.error('Order verify error:', err?.message)
    return respond(res, { status: 500, body: { verified: false, error: 'Payment verification failed.' } })
  }
}
