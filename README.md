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

`server/.env` must contain:

```
GEMINI_API_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

## Deploy (Vercel)

Import the repository into Vercel with the default Vite preset. `api/chat.js`
becomes the `/api/chat` function, so the guide keeps working on the same origin.

Add these environment variables in **Project → Settings → Environment
Variables** for Production, Preview and Development:

| Name | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini chat + embeddings |
| `SUPABASE_URL` | Knowledge base project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Knowledge base read access (server only) |

The function is capped at 45 seconds in `vercel.json`. A typical answer takes
2–5 seconds. Secrets belong in Vercel environment variables, never in the repo.

Set `VITE_CHAT_API_URL` only if the guide backend lives on a different host
(for example `https://guide.example.com`). Leave it unset otherwise.
