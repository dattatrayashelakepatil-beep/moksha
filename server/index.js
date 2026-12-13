import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'
import { createChatGuard } from './security/chat-guard.js'

// Load server/.env no matter which folder the command is started from.
dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) })

const PORT = process.env.PORT || 4000
const guard = createChatGuard()
const app = createApp({ guard })

app.listen(PORT, () => {
  console.log(`MOKSHA GUIDE backend running on port ${PORT} (rate-limit mode: ${guard.mode})`)
  if (guard.mode === 'memory') {
    console.log('Local development: in-memory limits. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to use shared limits.')
  }
  if (guard.mode === 'unavailable') {
    console.log('Shared limits are not configured, so the chat endpoint will answer 503 until they are.')
  }
})
