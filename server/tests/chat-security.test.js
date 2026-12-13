import test from 'node:test'
import assert from 'node:assert/strict'

import { createChatGuard } from '../security/chat-guard.js'
import { createChatHandler } from '../../api/chat.js'
import { createApp } from '../app.js'
import { createFakeRedis } from './fake-redis.js'

const silentLog = { error() {}, warn() {}, log() {} }
const realFetch = globalThis.fetch

// Never let a test reach the real provider, even if the machine has a key set.
process.env.GEMINI_API_KEY = 'test-key'
process.env.SUPABASE_URL = 'https://test.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role'

function baseEnv(overrides = {}) {
  return {
    GEMINI_API_KEY: 'test-key',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-service-role',
    UPSTASH_REDIS_REST_URL: 'https://fake-upstash.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: 'fake-token',
    CHAT_IP_LIMIT: '100',
    CHAT_IP_WINDOW_SECONDS: '600',
    CHAT_GLOBAL_PER_MINUTE: '100',
    CHAT_DAILY_AI_BUDGET: '10000',
    CHAT_AI_OPS_PER_REQUEST: '3',
    ...overrides,
  }
}

function fakeResponse() {
  const out = { headers: {}, statusCode: 0, body: undefined, ended: false }
  return {
    setHeader(key, value) {
      out.headers[key.toLowerCase()] = String(value)
    },
    status(code) {
      out.statusCode = code
      return this
    },
    json(body) {
      out.body = body
      return this
    },
    end() {
      out.ended = true
      return this
    },
    out,
  }
}

async function call(handler, { method = 'POST', headers = {}, body, ip = '203.0.113.9' } = {}) {
  const req = {
    method,
    headers: {
      host: 'mokshax.vercel.app',
      origin: 'https://mokshax.vercel.app',
      'content-type': 'application/json',
      ...headers,
    },
    body,
    socket: { remoteAddress: ip },
  }
  const res = fakeResponse()
  await handler(req, res)
  return res.out
}

/** Counts Gemini traffic and answers with a deterministic routing reply. */
function stubGemini() {
  const calls = []
  const original = globalThis.fetch

  globalThis.fetch = async (url, init) => {
    const target = String(url)
    calls.push(target)

    if (target.includes('generativelanguage.googleapis.com')) {
      if (target.includes(':embedContent')) {
        return new Response(JSON.stringify({ embedding: { values: new Array(768).fill(0.01) } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"intent":"CASUAL","query":""}' }] } }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    }

    if (target.includes('test.supabase.co')) {
      return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })
    }

    throw new Error(`unexpected fetch in test: ${target}`)
  }

  return {
    count: () => calls.filter((url) => url.includes('generativelanguage.googleapis.com')).length,
    calls,
    restore() {
      globalThis.fetch = original
    },
  }
}

function buildGuard(env, fake, extra = {}) {
  return createChatGuard(env, {
    fetchImpl: fake.fetchImpl,
    log: silentLog,
    ...extra,
  })
}

// ---------------------------------------------------------------- F1 limits

test('F1.1 one IP eventually receives 429 with Retry-After', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const guard = buildGuard(baseEnv({ CHAT_IP_LIMIT: '3' }), fake)
    const handler = createChatHandler(guard)
    const body = { message: 'hello' }

    for (let i = 0; i < 3; i += 1) {
      const res = await call(handler, { body })
      assert.equal(res.statusCode, 200)
    }

    const blocked = await call(handler, { body })
    assert.equal(blocked.statusCode, 429)
    assert.ok(Number(blocked.headers['retry-after']) > 0)
    assert.match(blocked.body.error, /too quickly/i)
  } finally {
    gemini.restore()
  }
})

test('F1.2 limits are shared across separate serverless instances', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const instanceA = createChatHandler(buildGuard(baseEnv({ CHAT_IP_LIMIT: '2' }), fake))
    const instanceB = createChatHandler(buildGuard(baseEnv({ CHAT_IP_LIMIT: '2' }), fake))

    assert.equal((await call(instanceA, { body: { message: 'hello' } })).statusCode, 200)
    assert.equal((await call(instanceA, { body: { message: 'hello' } })).statusCode, 200)
    assert.equal((await call(instanceB, { body: { message: 'hello' } })).statusCode, 429)
  } finally {
    gemini.restore()
  }
})

test('F1.3 global per-minute limit blocks across different IPs', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(
      buildGuard(baseEnv({ CHAT_IP_LIMIT: '100', CHAT_GLOBAL_PER_MINUTE: '2' }), fake)
    )

    const first = await call(handler, {
      body: { message: 'hello' },
      headers: { 'x-vercel-forwarded-for': '198.51.100.1' },
    })
    const second = await call(handler, {
      body: { message: 'hello' },
      headers: { 'x-vercel-forwarded-for': '198.51.100.2' },
    })
    const third = await call(handler, {
      body: { message: 'hello' },
      headers: { 'x-vercel-forwarded-for': '198.51.100.3' },
    })

    assert.equal(first.statusCode, 200)
    assert.equal(second.statusCode, 200)
    assert.equal(third.statusCode, 429)
    assert.match(third.body.error, /busy/i)
  } finally {
    gemini.restore()
  }
})

test('F1.4 daily AI budget stops every later request', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(
      buildGuard(baseEnv({ CHAT_DAILY_AI_BUDGET: '4', CHAT_IP_LIMIT: '100' }), fake)
    )

    const first = await call(handler, { body: { message: 'hello' } })
    const second = await call(handler, { body: { message: 'hello' } })

    assert.equal(first.statusCode, 200)
    assert.equal(second.statusCode, 503)
    assert.match(second.body.error, /daily limit/i)
    assert.ok(Number(second.headers['retry-after']) > 0)
    assert.equal(gemini.count(), 1, 'only the first request may reach Gemini')
  } finally {
    gemini.restore()
  }
})

test('F1.5 concurrent requests cannot exceed the daily budget', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(
      buildGuard(baseEnv({ CHAT_DAILY_AI_BUDGET: '10', CHAT_IP_LIMIT: '500' }), fake)
    )

    const responses = await Promise.all(
      Array.from({ length: 20 }, () => call(handler, { body: { message: 'hello' } }))
    )
    const allowed = responses.filter((res) => res.statusCode === 200).length
    const refused = responses.filter((res) => res.statusCode === 503).length

    assert.equal(allowed, 3, 'three reservations of 3 operations fit in a budget of 10')
    assert.equal(refused, 17)
    assert.ok(fake.get(fake.keyForBudget()) >= 30, 'rejected attempts are still counted, never refunded')
  } finally {
    gemini.restore()
  }
})

test('F1.6 counters expire and the limit resets', async () => {
  const gemini = stubGemini()
  try {
    let clock = Date.UTC(2026, 11, 14, 12, 0, 0)
    const fake = createFakeRedis({ now: () => clock })
    const guard = buildGuard(baseEnv({ CHAT_IP_LIMIT: '2', CHAT_DAILY_AI_BUDGET: '1000' }), fake, {
      now: () => clock,
    })
    const handler = createChatHandler(guard)
    const body = { message: 'hello' }

    assert.equal((await call(handler, { body })).statusCode, 200)
    assert.equal((await call(handler, { body })).statusCode, 200)
    assert.equal((await call(handler, { body })).statusCode, 429)

    clock += 601_000
    fake.setClock(() => clock)
    assert.equal((await call(handler, { body })).statusCode, 200)
  } finally {
    gemini.restore()
  }
})

test('F1.7 a Redis outage fails closed with 503 and no Gemini call', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    fake.setFailing(true)
    const handler = createChatHandler(buildGuard(baseEnv(), fake))

    const res = await call(handler, { body: { message: 'hello' } })
    assert.equal(res.statusCode, 503)
    assert.ok(Number(res.headers['retry-after']) >= 1)
    assert.equal(gemini.count(), 0)
  } finally {
    gemini.restore()
  }
})

test('F1.8 a deployed environment without a shared store refuses to serve', async () => {
  const gemini = stubGemini()
  try {
    const guard = createChatGuard(
      baseEnv({ VERCEL: '1', UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }),
      { log: silentLog }
    )
    const handler = createChatHandler(guard)
    const res = await call(handler, { body: { message: 'hello' } })

    assert.equal(guard.mode, 'unavailable')
    assert.equal(res.statusCode, 503)
    assert.equal(gemini.count(), 0)
  } finally {
    gemini.restore()
  }
})

test('F1.9 spoofed forwarding headers cannot reset the limit', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv({ CHAT_IP_LIMIT: '2' }), fake))

    await call(handler, { body: { message: 'hello' }, headers: { 'x-forwarded-for': '1.1.1.1' } })
    await call(handler, { body: { message: 'hello' }, headers: { 'x-forwarded-for': '2.2.2.2' } })
    const blocked = await call(handler, {
      body: { message: 'hello' },
      headers: { 'x-forwarded-for': '3.3.3.3' },
    })

    assert.equal(blocked.statusCode, 429)
  } finally {
    gemini.restore()
  }
})

test('F1.10 invalid requests do not consume AI budget', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv({ CHAT_DAILY_AI_BUDGET: '30' }), fake))

    const res = await call(handler, { body: { message: '   ' } })
    assert.equal(res.statusCode, 400)
    assert.equal(fake.get(fake.keyForBudget()), null)
    assert.equal(gemini.count(), 0)
  } finally {
    gemini.restore()
  }
})

test('F1 local development without a store still works, using memory mode', async () => {
  const gemini = stubGemini()
  try {
    const guard = createChatGuard(
      baseEnv({ UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }),
      { log: silentLog }
    )
    const handler = createChatHandler(guard)
    assert.equal(guard.mode, 'memory')

    const res = await call(handler, {
      body: { message: 'hello' },
      headers: { host: 'localhost:4000', origin: 'http://localhost:4000' },
      ip: '127.0.0.1',
    })
    assert.equal(res.statusCode, 200)
    assert.ok(res.body.reply)
  } finally {
    gemini.restore()
  }
})

// -------------------------------------------------------------- F4 route

test('F4.1 valid production origin with JSON succeeds', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv({ VERCEL: '1' }), fake))
    const res = await call(handler, { body: { message: 'hello' } })

    assert.equal(res.statusCode, 200)
    assert.ok(res.body.reply)
    assert.equal(gemini.count(), 1)
  } finally {
    gemini.restore()
  }
})

test('F4.2 localhost origin works during development', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv(), fake))
    const res = await call(handler, {
      body: { message: 'hello' },
      headers: { origin: 'http://localhost:3100', host: 'localhost:4000' },
      ip: '127.0.0.1',
    })

    assert.equal(res.statusCode, 200)
  } finally {
    gemini.restore()
  }
})

test('F4.3 an unrecognised origin receives 403 and never reaches Gemini', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv({ VERCEL: '1' }), fake))
    const res = await call(handler, {
      body: { message: 'hello' },
      headers: { origin: 'https://evil.example' },
    })

    assert.equal(res.statusCode, 403)
    assert.equal(gemini.count(), 0)
  } finally {
    gemini.restore()
  }
})

test('F4.4 a missing Origin is rejected by default and can be allowed explicitly', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const strict = createChatHandler(buildGuard(baseEnv({ VERCEL: '1' }), fake))
    const blocked = await call(strict, { body: { message: 'hello' }, headers: { origin: '' } })
    assert.equal(blocked.statusCode, 403)

    const relaxed = createChatHandler(
      buildGuard(baseEnv({ VERCEL: '1', CHAT_ALLOW_MISSING_ORIGIN: '1' }), fake)
    )
    const allowed = await call(relaxed, { body: { message: 'hello' }, headers: { origin: '' } })
    assert.equal(allowed.statusCode, 200)
  } finally {
    gemini.restore()
  }
})

test('F4.5 text/plain receives 415', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv(), fake))
    const res = await call(handler, {
      body: '{"message":"hello"}',
      headers: { 'content-type': 'text/plain' },
    })

    assert.equal(res.statusCode, 415)
    assert.equal(gemini.count(), 0)
  } finally {
    gemini.restore()
  }
})

test('F4.6 form-encoded bodies receive 415', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv(), fake))
    const res = await call(handler, {
      body: 'message=hello',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    })

    assert.equal(res.statusCode, 415)
    assert.equal(gemini.count(), 0)
  } finally {
    gemini.restore()
  }
})

test('F4.7 malformed JSON is rejected without leaking parser details', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv(), fake))
    const res = await call(handler, {
      body: '{"message": ',
      headers: { 'content-type': 'application/json; charset=utf-8' },
    })

    assert.equal(res.statusCode, 400)
    assert.match(res.body.error, /Invalid request body/i)
    assert.equal(gemini.count(), 0)
  } finally {
    gemini.restore()
  }
})

test('F4.8 OPTIONS never triggers Gemini', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv(), fake))
    const res = await call(handler, { method: 'OPTIONS' })

    assert.equal(res.statusCode, 204)
    assert.equal(res.ended, true)
    assert.equal(res.headers['access-control-allow-origin'], 'https://mokshax.vercel.app')
    assert.equal(gemini.count(), 0)
  } finally {
    gemini.restore()
  }
})

test('F4.8b configured frontend origins receive CORS preflight headers only', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(
      buildGuard(baseEnv({ VERCEL: '1', CHAT_ALLOWED_ORIGINS: 'https://frontend.example' }), fake)
    )
    const res = await call(handler, {
      method: 'OPTIONS',
      headers: { origin: 'https://frontend.example' },
    })

    assert.equal(res.statusCode, 204)
    assert.equal(res.headers['access-control-allow-origin'], 'https://frontend.example')
    assert.equal(res.headers['access-control-allow-methods'], 'POST')
    assert.equal(gemini.count(), 0)
    assert.equal(fake.requests.evaluations, 0)

    const post = await call(handler, {
      body: { message: 'hello' },
      headers: { origin: 'https://frontend.example' },
    })
    assert.equal(post.statusCode, 200)
    assert.equal(post.headers['access-control-allow-origin'], 'https://frontend.example')
  } finally {
    gemini.restore()
  }
})

test('F4.8c disallowed-origin preflight is rejected', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv({ VERCEL: '1' }), fake))
    const res = await call(handler, {
      method: 'OPTIONS',
      headers: { origin: 'https://evil.example' },
    })

    assert.equal(res.statusCode, 403)
    assert.equal(res.headers['access-control-allow-origin'], undefined)
    assert.equal(gemini.count(), 0)
  } finally {
    gemini.restore()
  }
})

test('F4.9 unsupported methods are rejected', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv(), fake))
    const res = await call(handler, { method: 'GET' })

    assert.equal(res.statusCode, 405)
    assert.equal(res.headers.allow, 'POST, OPTIONS')
    assert.equal(gemini.count(), 0)
  } finally {
    gemini.restore()
  }
})

test('F4.10 oversized pre-parsed Vercel bodies are rejected before AI or budget use', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv({ VERCEL: '1' }), fake))
    const res = await call(handler, { body: { message: 'x'.repeat(11 * 1024) } })

    assert.equal(res.statusCode, 413)
    assert.equal(gemini.count(), 0)
    assert.equal(fake.get(fake.keyForBudget()), null)
  } finally {
    gemini.restore()
  }
})

test('F4 rejected requests never invoke paid model operations', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const handler = createChatHandler(buildGuard(baseEnv({ VERCEL: '1' }), fake))

    await call(handler, { body: { message: 'hello' }, headers: { origin: 'https://evil.example' } })
    await call(handler, { body: { message: 'hello' }, headers: { 'content-type': 'text/plain' } })
    await call(handler, { method: 'PUT', body: { message: 'hello' } })

    assert.equal(gemini.count(), 0)
    assert.equal(fake.requests.evaluations, 0, 'header rejections must stop before the rate store')
  } finally {
    gemini.restore()
  }
})

// --------------------------------------------------------- Express parity

async function withExpress(guard, run) {
  const app = createApp({ guard, log: silentLog })
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  const { port } = server.address()
  try {
    await run(`http://127.0.0.1:${port}`)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

test('Express: valid same-origin request succeeds, text/plain gets 415, malformed JSON gets JSON 400', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const guard = buildGuard(baseEnv(), fake)

    await withExpress(guard, async (base) => {
      const ok = await realFetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: base },
        body: JSON.stringify({ message: 'hello' }),
      })
      assert.equal(ok.status, 200)

      const wrongType = await realFetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain', Origin: base },
        body: '{"message":"hello"}',
      })
      assert.equal(wrongType.status, 415)

      const malformed = await realFetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: base },
        body: '{"message": ',
      })
      assert.equal(malformed.status, 400)
      assert.match(malformed.headers.get('content-type') ?? '', /application\/json/)
      assert.doesNotMatch(await malformed.text(), /at parse|node_modules/)
    })
  } finally {
    gemini.restore()
  }
})

test('Express: unknown origin gets 403, OPTIONS gets 204', async () => {
  const gemini = stubGemini()
  try {
    const fake = createFakeRedis()
    const guard = buildGuard(baseEnv(), fake)

    await withExpress(guard, async (base) => {
      const blocked = await realFetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
        body: JSON.stringify({ message: 'hello' }),
      })
      assert.equal(blocked.status, 403)

      const preflight = await realFetch(`${base}/api/chat`, {
        method: 'OPTIONS',
        headers: { Origin: base },
      })
      assert.equal(preflight.status, 204)
    })

    assert.equal(gemini.count(), 0)
  } finally {
    gemini.restore()
  }
})

