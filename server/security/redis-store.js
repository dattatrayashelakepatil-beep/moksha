/**
 * Minimal Upstash Redis REST client.
 *
 * Why not @upstash/redis: this project needs only EVAL, so a small client
 * avoids adding another dependency. The protocol is documented at
 * https://upstash.com/docs/redis/features/restapi
 *
 * Scripts are sent as a single EVAL command so counter increments and expiry
 * happen atomically in Redis.
 */

const DEFAULT_TIMEOUT_MS = 2_500

export class SharedStoreUnavailableError extends Error {
  constructor(message = 'Shared rate-limit store is unavailable') {
    super(message)
    this.name = 'SharedStoreUnavailableError'
  }
}

export function createRedisStore({ url, token, fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  if (!url || !token) throw new Error('createRedisStore needs a URL and a token')
  const endpoint = url.replace(/\/+$/, '')

  async function send(path, payload) {
    let response
    try {
      response = await fetchImpl(endpoint + path, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(timeoutMs) : undefined,
      })
    } catch (error) {
      throw new SharedStoreUnavailableError(`Redis request failed: ${error?.message ?? 'network error'}`)
    }

    if (!response.ok) {
      throw new SharedStoreUnavailableError(`Redis responded ${response.status}`)
    }

    let json
    try {
      json = await response.json()
    } catch {
      throw new SharedStoreUnavailableError('Redis returned an unreadable body')
    }

    const items = Array.isArray(json) ? json : [json]
    const results = []
    for (const item of items) {
      if (item && typeof item === 'object' && 'error' in item) {
        throw new SharedStoreUnavailableError(`Redis command failed: ${item.error}`)
      }
      results.push(item?.result ?? null)
    }
    return results
  }

  return {
    /** POST a Redis EVAL command as a JSON-array command body. */
    async eval(script, keys, args) {
      const [result] = await send('', ['EVAL', script, keys.length, ...keys, ...args])
      return result
    },
  }
}
