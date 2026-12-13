/**
 * In-memory stand-in for an Upstash Redis REST endpoint.
 *
 * It speaks the same JSON protocol the real client speaks and implements the
 * four commands the limiter uses (SET with EX/NX, INCR, INCRBY, TTL). Each
 * command runs synchronously inside the response handler, which matches the
 * single-threaded guarantee that makes INCR/INCRBY atomic in real Redis.
 */

export function createFakeRedis({ now = () => Date.now() } = {}) {
  const data = new Map()
  let failing = false
  let clock = now
  const requests = { evaluations: 0, commands: [] }

  function read(key) {
    const entry = data.get(key)
    if (!entry) return undefined
    if (entry.expiresAt <= clock()) {
      data.delete(key)
      return undefined
    }
    return entry
  }

  function increment(key, ttlSeconds, amount) {
    const entry = read(key)
    if (!entry) {
      data.set(key, { value: amount, expiresAt: clock() + ttlSeconds * 1000 })
      return amount
    }
    entry.value += amount
    return entry.value
  }

  async function fetchImpl(url, init) {
    if (failing) throw new TypeError('fetch failed')
    if (!String(url).endsWith('.io')) throw new Error(`fake redis: unexpected url ${url}`)

    const command = JSON.parse(init.body)
    if (String(command[0]).toUpperCase() !== 'EVAL') {
      throw new Error(`fake redis: expected EVAL, got ${command[0]}`)
    }

    requests.evaluations += 1
    requests.commands.push('EVAL')
    const keyCount = Number(command[2])
    const keys = command.slice(3, 3 + keyCount)
    const args = command.slice(3 + keyCount)
    let result

    if (keyCount === 2) {
      result = [
        increment(keys[0], Number(args[0]), 1),
        increment(keys[1], Number(args[1]), 1),
      ]
    } else if (keyCount === 1) {
      result = increment(keys[0], Number(args[1]), Number(args[0]))
    } else {
      throw new Error(`fake redis: unsupported EVAL key count ${keyCount}`)
    }

    return new Response(JSON.stringify({ result }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }

  return {
    fetchImpl,
    requests,
    setClock(next) {
      clock = next
    },
    setFailing(value) {
      failing = value
    },
    get(key) {
      return read(key)?.value ?? null
    },
    keyForBudget(day = new Date(clock()).toISOString().slice(0, 10)) {
      return `moksha:chat:budget:${day}`
    },
  }
}
