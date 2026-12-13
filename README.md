# MOKSHA X

Cinematic festival site for MOKSHA X (NIT Agartala) with a scroll-driven phoenix
opening, an optional guest side quest, and the MOKSHA GUIDE assistant.

## Run locally

```bash
npm install
npm run dev          # site on http://localhost:3000
npm run chat         # guide backend on http://localhost:4000 (second terminal)
```

The site always calls `/api/chat` on its own origin. Vite proxies that path to
`http://127.0.0.1:4000` in development, so no front-end configuration is needed.

`server/.env` must contain the existing chat credentials:

```
GEMINI_API_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

## Deploy (Vercel)

Import the repository into Vercel with the default Vite preset. `api/chat.js`
becomes the `/api/chat` function, so the guide keeps working on the same origin.

Add these environment variables in **Project → Settings → Environment
Variables** for Production and Preview:

| Name | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini chat + embeddings |
| `SUPABASE_URL` | Knowledge base project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Knowledge base read access (server only) |
| `UPSTASH_REDIS_REST_URL` | Shared rate-limit and daily budget store |
| `UPSTASH_REDIS_REST_TOKEN` | Server-only Upstash REST token |

The function is capped at 45 seconds in `vercel.json`. A typical answer takes
2–5 seconds. Secrets belong in Vercel environment variables, never in the repo.

Set `VITE_CHAT_API_URL` only if the guide backend lives on a different host
(for example `https://guide.example.com`). In that case, also set
`CHAT_ALLOWED_ORIGINS` on the backend to the exact frontend origin, such as
`https://mokshax.example.com`. Leave both unset for the default same-origin setup.

The chat guard enforces 12 requests per IP per 10 minutes, 40 total requests
per minute, and a daily budget of 3,000 worst-case model operations (3 per
request). These defaults can be tuned with `CHAT_IP_LIMIT`,
`CHAT_IP_WINDOW_SECONDS`, `CHAT_GLOBAL_PER_MINUTE`,
`CHAT_DAILY_AI_BUDGET`, and `CHAT_AI_OPS_PER_REQUEST`. Production fails closed
with HTTP 503 if either Upstash variable is missing or the shared store is down;
local development uses an in-memory limiter when they are not configured. This
is an operation-count cap, not a dollar cap; set a Gemini quota and billing
alert separately.
