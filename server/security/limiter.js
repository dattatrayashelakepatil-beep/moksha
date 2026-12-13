/**
 * Shared rate limiting and the daily AI budget.
 *
 * Design notes, because the details matter:
 *
 * 1. Each Lua script increments and expires its counters atomically, so a
 *    request cannot race another request or leave a counter without a TTL.
 * 2. Reservations are never refunded. A refund under concurrency is a way to
 *    spend the budget twice, and the worst case of not refunding is that the
 *    guide pauses a little earlier than strictly necessary.
 * 3. A rejected request is still counted. That keeps a rejected request from
 *    becoming a free probe, and it only makes the limiter stricter.
 * 4. If the shared store errors, the caller gets `unavailable` and the API
 *    answers 503 before any paid model call. There is no fallback to "allow".
 */

import { createRedisStore } from './redis-store.js'
import { readConfig } from './config.js'

const PREFIX = 'moksha:chat'
const MINUTE_KEY_TTL_SECONDS = 120
const BUDGET_GRACE_SECONDS = 3_600

const RATE_SCRIPT = `
local ipCount = redis.call("INCR", KEYS[1])
if ipCount == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end
local globalCount = redis.call("INCR", KEYS[2])
if globalCount == 1 then redis.call("EXPIRE", KEYS[2], ARGV[2]) end
return {ipCount, globalCount}
`

const BUDGET_SCRIPT = `
local used = redis.call("INCRBY", KEYS[1], ARGV[1])
if used == tonumber(ARGV[1]) then redis.call("EXPIRE", KEYS[1], ARGV[2]) end
return used
`

export const REASONS = Object.freeze({
  IP: 'ip',
  GLOBAL: 'global',
  BUDGET: 'budget',
  UNAVAILABLE: 'unavailable',
})

export function secondsUntilUtcMidnight(nowMs = Date.now()) {
  const now = new Date(nowMs)
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  return Math.max(1, Math.ceil((midnight - nowMs) / 1000))
}

function utcDayKey(nowMs = Date.now()) {
  return new Date(nowMs).toISOString().slice(0, 10)
}

function positiveInt(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : fallback
}

/**
 * @param {{ store: { eval: (script: string, keys: string[], args: (string | number)[]) => Promise<unknown> }, config: ReturnType<typeof readConfig>, now?: () => number }} options
 */
export function createSharedLimiter({ store, config, now = () => Date.now() }) {
  return {
    mode: 'shared',

    async checkRate(ipHash) {
      const nowMs = now()
      const minuteBucket = Math.floor(nowMs / 60_000)
      const ipKey = `${PREFIX}:ip:${ipHash}`
      const minuteKey = `${PREFIX}:minute:${minuteBucket}`

      let results
      try {
        results = await store.eval(
          RATE_SCRIPT,
          [ipKey, minuteKey],
          [config.ipWindowSeconds, MINUTE_KEY_TTL_SECONDS]
        )
      } catch {
        return { ok: false, reason: REASONS.UNAVAILABLE, retryAfter: 15 }
      }

      const ipCount = positiveInt(results?.[0], Number.MAX_SAFE_INTEGER)
      const globalCount = positiveInt(results?.[1], Number.MAX_SAFE_INTEGER)

      if (ipCount > config.ipLimit) {
        return { ok: false, reason: REASONS.IP, retryAfter: config.ipWindowSeconds }
      }
      if (globalCount > config.globalPerMinute) {
        const msLeft = 60_000 - (nowMs % 60_000)
        return { ok: false, reason: REASONS.GLOBAL, retryAfter: Math.max(1, Math.ceil(msLeft / 1000)) }
      }

      return { ok: true }
    },

    async reserveBudget(cost = config.aiOpsPerRequest) {
      const nowMs = now()
      const key = `${PREFIX}:budget:${utcDayKey(nowMs)}`
      const ttl = secondsUntilUtcMidnight(nowMs) + BUDGET_GRACE_SECONDS

      let used
      try {
        used = await store.eval(BUDGET_SCRIPT, [key], [cost, ttl])
      } catch {
        return { ok: false, reason: REASONS.UNAVAILABLE, retryAfter: 15 }
      }

      used = positiveInt(used, Number.MAX_SAFE_INTEGER)
      if (used > config.dailyAiBudget) {
        return { ok: false, reason: REASONS.BUDGET, retryAfter: secondsUntilUtcMidnight(nowMs), used }
      }
      return { ok: true, used }
    },
  }
}

/**
 * Development-only fallback. It is a faithful mirror of the shared limiter,
 * but it lives in one process, so it must never be treated as production
 * enforcement. `readConfig().deployed` decides whether it may be used.
 */
export function createMemoryLimiter({ config, now = () => Date.now() }) {
  const counters = new Map()

  function prune(nowMs) {
    for (const [key, entry] of counters) {
      if (entry.expiresAt <= nowMs) counters.delete(key)
    }
  }

  function incr(key, ttlSeconds, amount = 1) {
    const nowMs = now()
    const current = counters.get(key)
    if (!current || current.expiresAt <= nowMs) {
      const entry = { value: amount, expiresAt: nowMs + ttlSeconds * 1000 }
      counters.set(key, entry)
      return entry.value
    }
    current.value += amount
    return current.value
  }

  return {
    mode: 'memory',

    async checkRate(ipHash) {
      prune(now())
      const minuteBucket = Math.floor(now() / 60_000)

      if (counters.size > 10_000) prune(now())

      const ipCount = incr(`${PREFIX}:ip:${ipHash}`, config.ipWindowSeconds)
      const globalCount = incr(`${PREFIX}:minute:${minuteBucket}`, MINUTE_KEY_TTL_SECONDS)

      if (ipCount > config.ipLimit) {
        return { ok: false, reason: REASONS.IP, retryAfter: config.ipWindowSeconds }
      }
      if (globalCount > config.globalPerMinute) {
        const msLeft = 60_000 - (now() % 60_000)
        return { ok: false, reason: REASONS.GLOBAL, retryAfter: Math.max(1, Math.ceil(msLeft / 1000)) }
      }
      return { ok: true }
    },

    async reserveBudget(cost = config.aiOpsPerRequest) {
      prune(now())
      const key = `${PREFIX}:budget:${utcDayKey(now())}`
      const used = incr(key, secondsUntilUtcMidnight(now()) + BUDGET_GRACE_SECONDS, cost)
      if (used > config.dailyAiBudget) {
        return { ok: false, reason: REASONS.BUDGET, retryAfter: secondsUntilUtcMidnight(now()), used }
      }
      return { ok: true, used }
    },
  }
}

/** Used when a deployed environment has no shared store configured. */
export function createUnavailableLimiter() {
  return {
    mode: 'unavailable',
    async checkRate() {
      return { ok: false, reason: REASONS.UNAVAILABLE, retryAfter: 15 }
    },
    async reserveBudget() {
      return { ok: false, reason: REASONS.UNAVAILABLE, retryAfter: 15 }
    },
  }
}

/**
 * Picks the enforcement mode once per process.
 *
 * - shared store configured -> shared
 * - deployed without one    -> unavailable (fail closed)
 * - local development       -> in-memory
 */
export function createChatLimiter(env = process.env, { fetchImpl, now, log = console } = {}) {
  const config = readConfig(env)

  if (config.hasSharedStore) {
    const store = createRedisStore({
      url: config.upstashUrl,
      token: config.upstashToken,
      fetchImpl: fetchImpl ?? globalThis.fetch,
    })
    return { limiter: createSharedLimiter({ store, config, now }), config, mode: 'shared' }
  }

  if (config.deployed) {
    log.error(
      'MOKSHA GUIDE: UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are missing in a deployed environment; chat is failing closed.'
    )
    return { limiter: createUnavailableLimiter(), config, mode: 'unavailable' }
  }

  log.warn(
    'MOKSHA GUIDE: no shared rate-limit store configured. Using an in-memory limiter, which is for local development only.'
  )
  return { limiter: createMemoryLimiter({ config, now }), config, mode: 'memory' }
}
