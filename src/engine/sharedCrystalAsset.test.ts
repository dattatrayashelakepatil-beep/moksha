import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SharedAssetBufferCache,
  fetchArrayBufferWithRetry,
  isAbortLikeError,
} from './sharedCrystalAsset'

function makeOkResponse(bytes: Uint8Array): Response {
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () => bytes.buffer.slice(0),
  } as unknown as Response
}

test('fetchArrayBufferWithRetry recovers from transient TypeError: Failed to fetch', async () => {
  let calls = 0
  const delays: number[] = []
  const payload = new Uint8Array([103, 108, 84, 70, 2, 0, 0, 0])

  const buf = await fetchArrayBufferWithRetry('/assets/crystal.glb', {
    maxAttempts: 3,
    baseDelayMs: 250,
    fetcher: (async () => {
      calls++
      if (calls < 3) {
        throw new TypeError('Failed to fetch')
      }
      return makeOkResponse(payload)
    }) as typeof fetch,
    sleep: async (ms) => {
      delays.push(ms)
    },
  })

  assert.equal(calls, 3)
  assert.deepEqual(delays, [250, 500])
  assert.equal(buf.byteLength, payload.byteLength)
})

test('SharedAssetBufferCache deduplicates concurrent fetches and returns isolated buffers', async () => {
  const cache = new SharedAssetBufferCache()
  let networkCalls = 0
  const payload = new Uint8Array([1, 2, 3, 4])

  const fetcher = (async () => {
    networkCalls++
    await new Promise((r) => setTimeout(r, 15))
    return makeOkResponse(payload)
  }) as typeof fetch

  const [a, b] = await Promise.all([
    cache.getBuffer('/assets/crystal.glb', { fetcher, maxAttempts: 2, baseDelayMs: 1 }),
    cache.getBuffer('/assets/crystal.glb', { fetcher, maxAttempts: 2, baseDelayMs: 1 }),
  ])

  assert.equal(networkCalls, 1)
  assert.notEqual(a, b, 'each consumer receives its own ArrayBuffer copy for GLTFLoader.parse')
  assert.equal(a.byteLength, 4)
  assert.equal(b.byteLength, 4)

  const c = await cache.getBuffer('/assets/crystal.glb', { fetcher })
  assert.equal(networkCalls, 1, 'subsequent request hits memory cache')
  assert.equal(c.byteLength, 4)
})

test('aborting one consumer does not break another live consumer sharing the same fetch', async () => {
  const cache = new SharedAssetBufferCache()
  const payload = new Uint8Array([9, 8, 7, 6])
  let releaseFetch!: () => void

  const fetcher = (async () => {
    await new Promise<void>((resolve) => {
      releaseFetch = resolve
    })
    return makeOkResponse(payload)
  }) as typeof fetch

  const abortCtrl = new AbortController()
  const abortedPromise = cache.getBuffer(
    '/assets/crystal.glb',
    { fetcher, maxAttempts: 1 },
    abortCtrl.signal
  )
  const livePromise = cache.getBuffer('/assets/crystal.glb', { fetcher, maxAttempts: 1 })

  abortCtrl.abort()
  await assert.rejects(abortedPromise, (err: unknown) => isAbortLikeError(err))

  releaseFetch()
  const result = await livePromise
  assert.equal(result.byteLength, 4)
})

test('terminal failure clears inflight slot so a subsequent call can retry cleanly', async () => {
  const cache = new SharedAssetBufferCache()
  let attempt = 0
  const payload = new Uint8Array([42, 43])

  const fetcher = (async () => {
    attempt++
    if (attempt <= 2) {
      throw new TypeError('Failed to fetch')
    }
    return makeOkResponse(payload)
  }) as typeof fetch

  await assert.rejects(
    cache.getBuffer('/assets/crystal.glb', {
      fetcher,
      maxAttempts: 2,
      baseDelayMs: 0,
      sleep: async () => {},
    })
  )

  const recovered = await cache.getBuffer('/assets/crystal.glb', {
    fetcher,
    maxAttempts: 2,
    baseDelayMs: 0,
    sleep: async () => {},
  })
  assert.equal(recovered.byteLength, 2)
})
