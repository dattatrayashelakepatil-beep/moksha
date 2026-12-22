import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Lightweight locally-hosted Latin WOFF2 3-family festival typography system
// Display / Major Headings: Cinzel · Functional UI: Manrope · Dates & Metadata: IBM Plex Mono
import '@fontsource/cinzel/latin-400.css'
import '@fontsource/cinzel/latin-500.css'
import '@fontsource/cinzel/latin-600.css'
import '@fontsource/manrope/latin-400.css'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'

import './index.css'
import App from './App.tsx'
import { RouterProvider } from './router/RouterContext.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider>
      <App />
    </RouterProvider>
  </StrictMode>
)
