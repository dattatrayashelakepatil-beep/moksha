import { useEffect, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import type { EngineLoadState } from '../engine/types'

interface CinematicLoaderProps {
  loadState: EngineLoadState
  onRetry: () => void
  onDismissFallback: () => void
}

const LOADER_EMBERS = [
  { left: '16%', delay: '0s', dur: '6.8s', size: 3 },
  { left: '28%', delay: '1.1s', dur: '7.4s', size: 2 },
  { left: '42%', delay: '0.4s', dur: '5.9s', size: 3 },
  { left: '58%', delay: '1.7s', dur: '7.1s', size: 2 },
  { left: '72%', delay: '0.8s', dur: '6.2s', size: 3 },
  { left: '84%', delay: '1.9s', dur: '7.8s', size: 2 },
]

/**
 * PHASE 8 — Dedicated Cinematic Loading Screen
 * Tracks real asset loading (Phoenix GLB download bytes, shader compilation, typography readiness)
 * and transitions smoothly into MOKSHA X once critical assets are ready.
 * Includes error retry and graceful fallback so it can never become stuck.
 */
export function CinematicLoader({
  loadState,
  onRetry,
  onDismissFallback,
}: CinematicLoaderProps) {
  const [exiting, setExiting] = useState(false)
  const [unmounted, setUnmounted] = useState(false)
  const [showFallbackSkip, setShowFallbackSkip] = useState(false)

  // Safety valve: if network is extremely slow (> 9s), allow graceful continuation without hanging
  useEffect(() => {
    if (loadState.ready) return
    const timer = window.setTimeout(() => setShowFallbackSkip(true), 9000)
    return () => window.clearTimeout(timer)
  }, [loadState.ready])

  // Smooth fade-out once real loading reaches ready state
  useEffect(() => {
    if (!loadState.ready) return
    const startExit = window.setTimeout(() => setExiting(true), 240)
    const finishUnmount = window.setTimeout(() => setUnmounted(true), 980)
    return () => {
      window.clearTimeout(startExit)
      window.clearTimeout(finishUnmount)
    }
  }, [loadState.ready])

  if (unmounted) return null

  const pct = Math.max(0, Math.min(100, Math.round(loadState.progress)))

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading MOKSHA X experience"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 bg-[#070912] transition-opacity duration-700 ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle Obsidian-Burgundy-Gold Cosmic Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(166, 41, 53, 0.22) 0%, rgba(66, 20, 33, 0.24) 26%, rgba(16, 20, 42, 0.52) 52%, #070912 78%)',
        }}
      />

      {/* Subtle Rising Embers */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {LOADER_EMBERS.map((e, idx) => (
          <span
            key={idx}
            className="footer-ember absolute bottom-12 rounded-full"
            style={
              {
                left: e.left,
                width: `${e.size}px`,
                height: `${e.size}px`,
                backgroundColor: idx % 2 === 0 ? '#FFB84A' : '#FF6029',
                boxShadow: '0 0 10px rgba(255, 184, 74, 0.72)',
                '--ember-dur': e.dur,
                '--ember-delay': e.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Central Ceremonial Phoenix Crest Emblem & Copy */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        {/* Animated Phoenix Crest Emblem */}
        <div className="relative w-24 h-24 sm:w-28 sm:h-28 mb-7 flex items-center justify-center">
          {/* Outer celestial filigree ring */}
          <svg
            viewBox="0 0 120 120"
            className="absolute inset-0 w-full h-full loader-ring-spin"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="mkx-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFB84A" stopOpacity="0.95" />
                <stop offset="52%" stopColor="#FF6029" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#A62935" stopOpacity="0.08" />
              </linearGradient>
            </defs>
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="rgba(245, 235, 221, 0.08)"
              strokeWidth="1"
            />
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="url(#mkx-ring-grad)"
              strokeWidth="1.5"
              strokeDasharray="110 230"
              strokeLinecap="round"
            />
          </svg>

          {/* Bespoke MOKSHA X Phoenix Crest Glyph */}
          <svg
            viewBox="0 0 96 96"
            className="w-14 h-14 sm:w-16 sm:h-16 drop-shadow-[0_0_20px_rgba(255,96,41,0.45)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="mkx-phoenix-grad" x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor="#FFF5DC" />
                <stop offset="45%" stopColor="#FFB84A" />
                <stop offset="82%" stopColor="#FF6029" />
                <stop offset="100%" stopColor="#A62935" />
              </linearGradient>
            </defs>
            {/* Imperial Wings */}
            <path
              d="M48 56 C37 46 23 35 9 32 C17 42 23 50 32 54 C21 53 15 50 11 47 C19 58 31 64 44 65 L48 76 L52 65 C65 64 77 58 85 47 C81 50 75 53 64 54 C73 50 79 42 87 32 C73 35 59 46 48 56 Z"
              fill="url(#mkx-phoenix-grad)"
            />
            {/* Rising Regal Crown Crest & Raptor Head */}
            <path
              d="M48 16 C45 25 43 32 45 41 L48 48 L51 41 C53 32 51 25 48 16 Z M41 24 C39 30 40 36 44 42 C41 37 41 31 41 24 Z M55 24 C57 30 56 36 52 42 C55 37 55 31 55 24 Z"
              fill="#FFF5DC"
            />
          </svg>
        </div>

        {/* Brand Identity */}
        <p className="text-[10px] sm:text-[11px] tracking-[0.38em] uppercase text-[#FFB84A]/85 mb-2.5">
          MOKSHA X · NIT AGARTALA
        </p>

        <h1 className="font-display text-xl sm:text-2xl md:text-[1.75rem] font-bold tracking-[0.12em] text-[#F5EBDD] text-balance">
          THE COSMOS IS AWAKENING
        </h1>

        <p className="mt-2 font-serif-body italic text-base sm:text-lg text-[#D5CAB9]/85">
          Preparing the MOKSHA X experience
        </p>

        {/* Real Progress Track + Tabular Percentage */}
        <div className="mt-8 w-full max-w-[280px] sm:max-w-[320px]">
          <div className="flex items-center justify-between text-[10px] tracking-[0.24em] uppercase text-[#9893A3] mb-2.5">
            <span className="truncate pr-3">{loadState.stage}</span>
            <span className="font-editorial text-[#FFB84A] tabular-nums shrink-0">{pct}%</span>
          </div>

          <div className="h-[2px] w-full bg-[#F5EBDD]/10 rounded-full overflow-hidden">
            <div
              className="h-full w-full origin-left bg-gradient-to-r from-[#A62935] via-[#FF6029] to-[#FFB84A] transition-transform duration-300 ease-out will-change-transform"
              style={{ transform: `scaleX(${Math.max(0.02, pct / 100)})` }}
            />
          </div>
        </div>

        {/* Error Retry or Slow-Network Graceful Fallback */}
        {(loadState.error || showFallbackSkip) && !loadState.ready && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {loadState.error && (
              <button
                type="button"
                onClick={onRetry}
                className="btn-primary-gold rounded-full px-5 py-2.5 text-[11px] tracking-[0.2em] uppercase min-h-[44px] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#FFB84A]" />
                <span>Retry Loading</span>
              </button>
            )}
            <button
              type="button"
              onClick={onDismissFallback}
              className="btn-secondary-editorial rounded-full px-5 py-2.5 text-[11px] tracking-[0.2em] uppercase min-h-[44px] cursor-pointer"
            >
              Enter Experience
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
