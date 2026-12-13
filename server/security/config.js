/**
 * Configuration for the MOKSHA GUIDE abuse controls.
 *
 * Every value can be set through an environment variable so the limits can be
 * tuned without a code change. Defaults are deliberately conservative: a real
 * visitor rarely sends more than a few messages in ten minutes, and the daily
 * budget is sized for a small festival site, not for a public LLM proxy.
 */

const LIMITS = {
  ipLimit: { min: 1, max: 1000, fallback: 12 },
  ipWindowSeconds: { min: 30, max: 86_400, fallback: 600 },
  globalPerMinute: { min: 1, max: 10_000, fallback: 40 },
  dailyAiBudget: { min: 1, max: 10_000_000, fallback: 3_000 },
  aiOpsPerRequest: { min: 1, max: 10, fallback: 3 },
}

function readInt(env, name, spec) {
  const raw = env[name]
  if (raw === undefined || raw === '') return spec.fallback
  const value = Number(raw)
  if (!Number.isFinite(value)) return spec.fallback
  const rounded = Math.floor(value)
  if (rounded < spec.min || rounded > spec.max) return spec.fallback
  return rounded
}

function readFlag(env, name, fallback = false) {
  const raw = env[name]
  if (raw === undefined || raw === '') return fallback
  return /^(1|true|yes|on)$/i.test(String(raw).trim())
}

function readOrigins(env) {
  return String(env.CHAT_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

/**
 * Vercel sets `VERCEL` in every deployment. Preview deployments share the same
 * Gemini key as production, so they are treated as production too: shared
 * storage is required and a misconfiguration fails closed.
 */
export function isDeployedEnvironment(env = process.env) {
  if (env.VERCEL) return true
  return String(env.NODE_ENV ?? '').toLowerCase() === 'production'
}

export function readConfig(env = process.env) {
  const upstashUrl = String(env.UPSTASH_REDIS_REST_URL ?? '').trim().replace(/\/+$/, '')
  const upstashToken = String(env.UPSTASH_REDIS_REST_TOKEN ?? '').trim()

  return {
    upstashUrl,
    upstashToken,
    hasSharedStore: Boolean(upstashUrl && upstashToken),
    deployed: isDeployedEnvironment(env),

    ipLimit: readInt(env, 'CHAT_IP_LIMIT', LIMITS.ipLimit),
    ipWindowSeconds: readInt(env, 'CHAT_IP_WINDOW_SECONDS', LIMITS.ipWindowSeconds),
    globalPerMinute: readInt(env, 'CHAT_GLOBAL_PER_MINUTE', LIMITS.globalPerMinute),
    dailyAiBudget: readInt(env, 'CHAT_DAILY_AI_BUDGET', LIMITS.dailyAiBudget),
    aiOpsPerRequest: readInt(env, 'CHAT_AI_OPS_PER_REQUEST', LIMITS.aiOpsPerRequest),

    allowedOrigins: readOrigins(env),
    allowMissingOrigin: readFlag(env, 'CHAT_ALLOW_MISSING_ORIGIN', false),
    trustProxy: readFlag(env, 'CHAT_TRUST_PROXY', false),

    // Optional secret that keys the IP hash. When unset, a secret that already
    // exists on the server is reused so the hash still cannot be brute-forced.
    ipHashSecret:
      String(env.RATE_LIMIT_SALT ?? '').trim() ||
      upstashToken ||
      String(env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim() ||
      'moksha-local-development',
  }
}
