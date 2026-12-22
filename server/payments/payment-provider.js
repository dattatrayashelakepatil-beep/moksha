import crypto from 'node:crypto'

/**
 * Provider-neutral payment abstraction for MOKSHA X.
 *
 * Live payments remain disabled until official merchant credentials are configured:
 * - PAYMENT_PROVIDER (e.g. 'razorpay')
 * - PAYMENT_KEY_ID
 * - PAYMENT_KEY_SECRET
 * - PAYMENT_WEBHOOK_SECRET
 *
 * Authoritative prices must always be resolved server-side, never from the browser.
 */

export const SERVER_CATALOG = {
  merchandise: {
    'moksha-x-oversized-tee': { name: 'MOKSHA X · 10th Edition Tee', priceInr: null, open: false },
    'moksha-x-hoodie': { name: 'MOKSHA X · Phoenix Crest Hoodie', priceInr: null, open: false },
    'moksha-x-tote-pack': { name: 'MOKSHA X · Festival Collector Kit', priceInr: null, open: false },
  },
  'fest-pass': {
    'single-day-pass': { name: 'Single-Day Visitor Pass', priceInr: null, open: false },
    'full-fest-pass': { name: 'Full-Festival Pass', priceInr: null, open: false },
    'group-pass': { name: 'Delegation / Group Pass', priceInr: null, open: false },
  },
}

export const COMPETITION_STATUS = {
  'nlc-debate': { title: 'NLC DEBATE', open: false },
  mun: { title: 'MODEL UNITED NATIONS (MUN)', open: false },
  'short-film': { title: 'SHORT FILM COMPETITION', open: false },
  dance: { title: 'DANCE COMPETITION', open: false },
  'open-mic': { title: 'OPEN MIC', open: false },
  'nita-got-latent': { title: 'NITA GOT LATENT', open: false },
}

export function getPaymentGatewayStatus() {
  const provider = (process.env.PAYMENT_PROVIDER || '').trim().toLowerCase()
  const keyId = (process.env.PAYMENT_KEY_ID || '').trim()
  const keySecret = (process.env.PAYMENT_KEY_SECRET || '').trim()
  const webhookSecret = (process.env.PAYMENT_WEBHOOK_SECRET || '').trim()

  const configured = Boolean(provider && keyId && keySecret && webhookSecret)
  return {
    configured,
    provider: provider || 'unconfigured',
    missingEnv: [
      !provider && 'PAYMENT_PROVIDER',
      !keyId && 'PAYMENT_KEY_ID',
      !keySecret && 'PAYMENT_KEY_SECRET',
      !webhookSecret && 'PAYMENT_WEBHOOK_SECRET',
    ].filter(Boolean),
  }
}

export function verifyWebhookSignature(rawBody, signatureHeader) {
  const { configured, webhookSecret } = getPaymentGatewayStatus()
  if (!configured || !signatureHeader || typeof rawBody !== 'string') {
    return false
  }
  const secret = (process.env.PAYMENT_WEBHOOK_SECRET || '').trim()
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(String(signatureHeader), 'utf8')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}
