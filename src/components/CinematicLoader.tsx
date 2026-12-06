import { useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { AwakeningCanvas, type AwakeningPointerState } from './AwakeningCanvas'
import { soundEngine } from '../engine/SoundEngine'
import type { EngineLoadState } from '../engine/types'

interface CinematicLoaderProps {
  loadState: EngineLoadState
  onRetry: () => void
  onDismissFallback: () => void
  /** Optional override for reduced-motion verification mode */
  forceReducedMotion?: boolean
  /** Notifies engine when the opaque loader covers the canvas so asset load has full GPU/CPU priority */
  onOpaqueChange?: (opaque: boolean) => void
}

const OUTER_CIRCUMFERENCE = 2 * Math.PI * 194
const PROGRESS_CIRCUMFERENCE = 2 * Math.PI * 172
const INNER_CIRCUMFERENCE = 2 * Math.PI * 144

// Precomputed 72 engraved astrolabe ticks around the Celestial Ring (0..355 deg in 5 deg steps)
const ASTROLABE_TICKS = Array.from({ length: 72 }, (_, idx) => {
  const angleRad = ((idx * 5 - 90) * Math.PI) / 180
  const isMajor = idx % 6 === 0
  const isCardinal = idx % 18 === 0
  const rInner = isCardinal ? 182 : isMajor ? 186 : 190
  const rOuter = isCardinal ? 202 : isMajor ? 199 : 196
  return {
    x1: 220 + Math.cos(angleRad) * rInner,
    y1: 220 + Math.sin(angleRad) * rInner,
    x2: 220 + Math.cos(angleRad) * rOuter,
    y2: 220 + Math.sin(angleRad) * rOuter,
    isMajor,
    isCardinal,
  }
})

// 8 restrained ancient celestial geometry markers around the outer ring
const CELESTIAL_GLYPHS = Array.from({ length: 8 }, (_, idx) => {
  const deg = idx * 45
  const rad = ((deg - 90) * Math.PI) / 180
  return {
    x: 220 + Math.cos(rad) * 207,
    y: 220 + Math.sin(rad) * 207,
    deg,
    cardinal: idx % 2 === 0,
  }
})

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/**
 * THE AWAKENING — MOKSHA X Tenth Edition Cinematic Loading Experience.
 *
 * Driven strictly by real asset loading (GLB byte download, Phoenix mesh/particle
 * reconstruction, shader warm-up, and typography readiness). Replaces conventional
 * loading bars with an ancient Celestial Ring integrated directly with progress,
 * sculpted converging Phoenix feathers, an awakening Phoenix silhouette, subtle
 * cursor field response, optional Web Audio cues (muted by default), and a clean
 * energy burst handoff into the existing MOKSHA X cosmos intro.
 */
export function CinematicLoader({
  loadState,
  onRetry,
  onDismissFallback,
  forceReducedMotion = false,
  onOpaqueChange,
}: CinematicLoaderProps) {
  const [systemReducedMotion, setSystemReducedMotion] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const reducedMotion = forceReducedMotion || systemReducedMotion
  const [displayPct, setDisplayPct] = useState(() => Math.round(loadState.progress))
  const [bursting, setBursting] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [unmounted, setUnmounted] = useState(false)
  const [showFallbackSkip, setShowFallbackSkip] = useState(false)

  useEffect(() => {
    onOpaqueChange?.(!exiting && !unmounted)
  }, [exiting, unmounted, onOpaqueChange])

  // Live animation refs (zero React re-renders per frame inside AwakeningCanvas)
  const targetProgressRef = useRef(clamp01(loadState.progress / 100))
  const smoothProgressRef = useRef(clamp01(loadState.progress / 100))
  const burstRef = useRef(0)
  const ringRadiusRef = useRef(172)
  const pointerRef = useRef<AwakeningPointerState>({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    active: false,
    energy: 0,
  })

  // Imperative DOM refs for silky SVG ring & Phoenix reveal updates
  const stageBoxRef = useRef<HTMLDivElement | null>(null)
  const parallaxGroupRef = useRef<HTMLDivElement | null>(null)
  const progressArcRef = useRef<SVGCircleElement | null>(null)
  const counterArcRef = useRef<SVGCircleElement | null>(null)
  const sparkNodeRef = useRef<SVGCircleElement | null>(null)
  const phoenixGroupRef = useRef<SVGGElement | null>(null)
  const leftWingRef = useRef<SVGGElement | null>(null)
  const rightWingRef = useRef<SVGGElement | null>(null)
  const crownGlowRef = useRef<SVGGElement | null>(null)
  const eyesGlowRef = useRef<SVGGElement | null>(null)
  const climaxTriggeredRef = useRef(false)
  const readyRef = useRef(loadState.ready)
  const exitingRef = useRef(false)
  const burstStartTimeRef = useRef(0)

  useEffect(() => {
    readyRef.current = loadState.ready
    targetProgressRef.current = loadState.ready ? 1 : clamp01(loadState.progress / 100)
  }, [loadState.progress, loadState.ready])

  useEffect(() => {
    if (forceReducedMotion) return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setSystemReducedMotion(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [forceReducedMotion])

  // Keep Canvas2D ring radius synchronized with the rendered SVG Celestial Ring size
  useEffect(() => {
    const el = stageBoxRef.current
    if (!el) return
    const updateRadius = () => {
      const rect = el.getBoundingClientRect()
      // SVG viewBox is 440x440 and outer celestial ring radius is 194 -> 194/440 = 0.4409
      ringRadiusRef.current = Math.max(64, rect.width * 0.4409)
    }
    updateRadius()
    const ro = new ResizeObserver(updateRadius)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Safety valve: if network stalls > 8.5s without completing, allow graceful continuation
  useEffect(() => {
    if (loadState.ready) return undefined
    const timer = window.setTimeout(() => setShowFallbackSkip(true), 8500)
    return () => window.clearTimeout(timer)
  }, [loadState.ready])

  // Unified 60 FPS choreography loop driving smooth real progress, Celestial Ring arcs,
  // unfolding Phoenix silhouette, subtle pointer parallax, and completion burst handoff
  useEffect(() => {
    if (unmounted) return undefined

    let rafId = 0
    let lastTime = performance.now()
    let lastShownPct = -1

    const applySvgVisuals = (p: number, burst: number) => {
      // 1. Primary golden progress arc along r=172
      if (progressArcRef.current) {
        const dashOffset = PROGRESS_CIRCUMFERENCE * (1 - Math.max(0.015, p))
        progressArcRef.current.style.strokeDashoffset = dashOffset.toFixed(2)
      }

      // 2. Counter-flowing crimson-amber inner segment along r=144
      if (counterArcRef.current) {
        const innerFill = smoothstep(0.16, 0.98, p)
        const dashOffset = INNER_CIRCUMFERENCE * (1 - innerFill * 0.72)
        counterArcRef.current.style.strokeDashoffset = dashOffset.toFixed(2)
        counterArcRef.current.style.opacity = (0.18 + innerFill * 0.65).toFixed(3)
      }

      // 3. Leading molten spark orb riding the tip of the golden progress arc
      if (sparkNodeRef.current) {
        const angle = -Math.PI * 0.5 + p * Math.PI * 2
        const sx = 220 + Math.cos(angle) * 172
        const sy = 220 + Math.sin(angle) * 172
        sparkNodeRef.current.setAttribute('cx', sx.toFixed(2))
        sparkNodeRef.current.setAttribute('cy', sy.toFixed(2))
        sparkNodeRef.current.style.opacity = (
          (0.35 + p * 0.65) *
          clamp01(1 - burst * 1.4)
        ).toFixed(3)
      }

      // 4. Awakening Phoenix silhouette: coalesces from feathers (0.64 -> 1.00)
      const silhouetteReveal = reducedMotion ? Math.max(0.42, p) : smoothstep(0.62, 0.96, p)
      const wingUnfold = reducedMotion ? 1 : smoothstep(0.68, 0.98, p)
      const crownIgnite = reducedMotion ? Math.max(0.5, p) : smoothstep(0.76, 0.99, p)
      const eyesIgnite = reducedMotion ? (p > 0.85 ? 1 : 0.4) : smoothstep(0.84, 1.0, p)

      if (phoenixGroupRef.current) {
        const scale = 0.84 + silhouetteReveal * 0.16 + burst * 0.12
        const opacity = clamp01(silhouetteReveal * (1 - burst * 0.65))
        phoenixGroupRef.current.style.opacity = opacity.toFixed(3)
        phoenixGroupRef.current.style.transform = `scale(${scale.toFixed(4)})`
      }

      // Dynamic wing unfolding (tucked -> soaring majestically outward)
      const wingSpreadX = 0.56 + wingUnfold * 0.44 + burst * 0.08
      const wingTiltDeg = (1 - wingUnfold) * 16 - burst * 5
      if (leftWingRef.current) {
        leftWingRef.current.style.transform = `scaleX(${wingSpreadX.toFixed(4)}) rotate(${wingTiltDeg.toFixed(2)}deg)`
      }
      if (rightWingRef.current) {
        rightWingRef.current.style.transform = `scaleX(${wingSpreadX.toFixed(4)}) rotate(${(-wingTiltDeg).toFixed(2)}deg)`
      }

      if (crownGlowRef.current) {
        crownGlowRef.current.style.opacity = (0.15 + crownIgnite * 0.85).toFixed(3)
      }

      if (eyesGlowRef.current) {
        eyesGlowRef.current.style.opacity = (eyesIgnite * (1 + burst * 0.35)).toFixed(3)
      }

      // Subtle interactive parallax on the centerpiece
      if (parallaxGroupRef.current && !reducedMotion) {
        const px = pointerRef.current.x * 6.5
        const py = pointerRef.current.y * 5.0
        parallaxGroupRef.current.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`
      }
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now

      const target = targetProgressRef.current
      if (reducedMotion) {
        smoothProgressRef.current = target
      } else {
        // Adaptive smooth lerp: quick catch-up on fast networks, velvety glide on slow networks
        const gap = target - smoothProgressRef.current
        const speed = readyRef.current ? 9.5 : 5.5
        smoothProgressRef.current += gap * Math.min(1, dt * speed)
        if (Math.abs(target - smoothProgressRef.current) < 0.003) {
          smoothProgressRef.current = target
        }
      }

      const currentP = clamp01(smoothProgressRef.current)
      const roundedPct = Math.round(currentP * 100)
      if (roundedPct !== lastShownPct) {
        lastShownPct = roundedPct
        setDisplayPct(roundedPct)
      }

      // Trigger controlled completion burst once real loading is ready and display reaches >= 98.5%
      if (readyRef.current && !climaxTriggeredRef.current && currentP >= 0.985) {
        climaxTriggeredRef.current = true
        smoothProgressRef.current = 1
        setDisplayPct(100)
        soundEngine.playAwakeningClimax()

        if (reducedMotion) {
          exitingRef.current = true
          setExiting(true)
          window.setTimeout(() => setUnmounted(true), 260)
        } else {
          burstStartTimeRef.current = now
          setBursting(true)
        }
      }

      // Advance completion energy & ember burst (~680ms total -> seamless fade into cosmic intro)
      if (burstStartTimeRef.current > 0 && !reducedMotion) {
        const burstElapsed = (now - burstStartTimeRef.current) / 680
        burstRef.current = clamp01(burstElapsed)
        if (burstElapsed >= 0.36 && !exitingRef.current) {
          exitingRef.current = true
          setExiting(true)
        }
        if (burstElapsed >= 1.05) {
          setUnmounted(true)
          return
        }
      }

      applySvgVisuals(currentP, burstRef.current)
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [reducedMotion, unmounted])

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1
    const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1
    const prev = pointerRef.current
    prev.vx = nx - prev.x
    prev.vy = ny - prev.y
    prev.x = nx
    prev.y = ny
    prev.active = true
  }

  const handlePointerLeave = () => {
    pointerRef.current.active = false
  }

  if (unmounted) return null

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="The Awakening — Loading MOKSHA X Tenth Edition"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden bg-[#080706] px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.75rem,env(safe-area-inset-bottom))] select-none transition-[opacity,transform] duration-500 ease-out ${
        exiting
          ? 'opacity-0 scale-[1.03] pointer-events-none'
          : 'opacity-100 scale-100'
      }`}
    >
      {/* Lightweight 60 FPS Canvas2D Cosmos, Ember, Filaments, Feathers & Completion Burst */}
      <AwakeningCanvas
        progressRef={smoothProgressRef}
        burstRef={burstRef}
        pointerRef={pointerRef}
        ringRadiusRef={ringRadiusRef}
        reducedMotion={reducedMotion}
      />

      {/* Subtle Obsidian Vignette Framing */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 46%, transparent 34%, rgba(8, 7, 6, 0.58) 76%, rgba(8, 7, 6, 0.94) 100%)',
        }}
      />

      {/* TOP IDENTITY HEADER — IBM Plex Mono metadata */}
      <header className="relative z-10 flex flex-col items-center text-center pt-1 sm:pt-3">
        <div className="flex items-center gap-3.5 type-meta text-[#BEB08F]">
          <span
            aria-hidden="true"
            className="hidden sm:block h-[1px] w-10 bg-gradient-to-r from-transparent to-[#80643B]/80"
          />
          <span>
            MOKSHA <span className="text-[#B68D45] font-semibold">X</span> — THE TENTH EDITION
          </span>
          <span
            aria-hidden="true"
            className="hidden sm:block h-[1px] w-10 bg-gradient-to-l from-transparent to-[#80643B]/80"
          />
        </div>
      </header>

      {/* CENTERPIECE — ANCIENT CELESTIAL RING + AWAKENING PHOENIX SILHOUETTE */}
      <div className="relative z-10 flex flex-1 w-full items-center justify-center my-2">
        <div
          ref={stageBoxRef}
          className="relative flex items-center justify-center w-[min(78vw,46svh,420px)] h-[min(78vw,46svh,420px)] sm:w-[min(64vw,52svh,440px)] sm:h-[min(64vw,52svh,440px)]"
        >
          <div
            ref={parallaxGroupRef}
            className="relative w-full h-full will-change-transform"
          >
            {/* Ancient Celestial Ring & Integrated Radial Progress Arcs */}
            <svg
              viewBox="0 0 440 440"
              className="absolute inset-0 w-full h-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="awakening-gold-arc" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#E4CC96" />
                  <stop offset="35%" stopColor="#CFA85F" />
                  <stop offset="72%" stopColor="#B68D45" />
                  <stop offset="100%" stopColor="#80643B" />
                </linearGradient>

                <linearGradient id="awakening-crimson-arc" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#80643B" stopOpacity="0.16" />
                  <stop offset="52%" stopColor="#B68D45" stopOpacity="0.58" />
                  <stop offset="100%" stopColor="#E4CC96" stopOpacity="0.86" />
                </linearGradient>

                {/* Warm molten-gold-to-Phoenix-ember silhouette gradient */}
                <linearGradient id="awakening-phoenix-body" x1="50%" y1="0%" x2="50%" y2="100%">
                  <stop offset="0%" stopColor="#E4CC96" />
                  <stop offset="32%" stopColor="#D6A454" />
                  <stop offset="70%" stopColor="#D46F2A" />
                  <stop offset="100%" stopColor="#8F5524" />
                </linearGradient>

                <linearGradient id="awakening-wing-left" x1="100%" y1="40%" x2="0%" y2="10%">
                  <stop offset="0%" stopColor="#8F5524" />
                  <stop offset="40%" stopColor="#C9732F" />
                  <stop offset="76%" stopColor="#CFA85F" />
                  <stop offset="100%" stopColor="#E4CC96" />
                </linearGradient>

                <linearGradient id="awakening-wing-right" x1="0%" y1="40%" x2="100%" y2="10%">
                  <stop offset="0%" stopColor="#8F5524" />
                  <stop offset="40%" stopColor="#C9732F" />
                  <stop offset="76%" stopColor="#CFA85F" />
                  <stop offset="100%" stopColor="#E4CC96" />
                </linearGradient>

                <filter id="awakening-soft-glow" x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="3.2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>

                <filter id="awakening-eye-flare" x="-80%" y="-80%" width="260%" height="260%">
                  <feGaussianBlur stdDeviation="2.2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Outer Engraved Astrolabe Track (Slow Clockwise Rotation) */}
              <g className="awakening-ring-slow origin-center">
                <circle
                  cx="220"
                  cy="220"
                  r="194"
                  fill="none"
                  stroke="rgba(128, 100, 59, 0.24)"
                  strokeWidth="0.9"
                />
                <circle
                  cx="220"
                  cy="220"
                  r="194"
                  fill="none"
                  stroke="rgba(182, 141, 69, 0.42)"
                  strokeWidth="1"
                  strokeDasharray={`${(OUTER_CIRCUMFERENCE * 0.14).toFixed(1)} ${(OUTER_CIRCUMFERENCE * 0.11).toFixed(1)}`}
                />

                {/* 72 Engraved Degree Ticks */}
                {ASTROLABE_TICKS.map((t, i) => (
                  <line
                    key={i}
                    x1={t.x1.toFixed(1)}
                    y1={t.y1.toFixed(1)}
                    x2={t.x2.toFixed(1)}
                    y2={t.y2.toFixed(1)}
                    stroke={
                      t.isCardinal
                        ? 'rgba(182, 141, 69, 0.85)'
                        : t.isMajor
                          ? 'rgba(228, 204, 150, 0.34)'
                          : 'rgba(128, 100, 59, 0.22)'
                    }
                    strokeWidth={t.isCardinal ? '1.3' : t.isMajor ? '0.9' : '0.6'}
                  />
                ))}

                {/* 8 Restrained Ancient Celestial Geometry Markers */}
                {CELESTIAL_GLYPHS.map((g, i) => (
                  <g key={i} transform={`translate(${g.x.toFixed(1)}, ${g.y.toFixed(1)}) rotate(${g.deg})`}>
                    {g.cardinal ? (
                      <polygon
                        points="0,-5 3.2,0 0,5 -3.2,0"
                        fill="rgba(182, 141, 69, 0.86)"
                        stroke="rgba(228, 204, 150, 0.55)"
                        strokeWidth="0.6"
                      />
                    ) : (
                      <circle
                        cx="0"
                        cy="0"
                        r="1.9"
                        fill="none"
                        stroke="rgba(228, 204, 150, 0.42)"
                        strokeWidth="0.9"
                      />
                    )}
                  </g>
                ))}
              </g>

              {/* Middle Orbital Rail — Primary Real-Progress Antique Gold Arc */}
              <circle
                cx="220"
                cy="220"
                r="172"
                fill="none"
                stroke="rgba(128, 100, 59, 0.18)"
                strokeWidth="1"
              />
              <circle
                ref={progressArcRef}
                cx="220"
                cy="220"
                r="172"
                fill="none"
                stroke="url(#awakening-gold-arc)"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeDasharray={PROGRESS_CIRCUMFERENCE.toFixed(2)}
                strokeDashoffset={PROGRESS_CIRCUMFERENCE.toFixed(2)}
                transform="rotate(-90 220 220)"
                filter="url(#awakening-soft-glow)"
              />

              {/* Leading Champagne Gold Spark Riding the Real Progress Arc */}
              <circle
                ref={sparkNodeRef}
                cx="220"
                cy="48"
                r="3.4"
                fill="#E4CC96"
                filter="url(#awakening-eye-flare)"
              />

              {/* Inner Orbital Track — Counter-Rotating Engraved Filigree + Bronze Filament */}
              <g className="awakening-ring-counter origin-center">
                <circle
                  cx="220"
                  cy="220"
                  r="144"
                  fill="none"
                  stroke="rgba(128, 100, 59, 0.36)"
                  strokeWidth="0.9"
                  strokeDasharray="6 9"
                />
                <circle
                  cx="220"
                  cy="220"
                  r="116"
                  fill="none"
                  stroke="rgba(228, 204, 150, 0.1)"
                  strokeWidth="0.7"
                />
              </g>
              <circle
                ref={counterArcRef}
                cx="220"
                cy="220"
                r="144"
                fill="none"
                stroke="url(#awakening-crimson-arc)"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeDasharray={INNER_CIRCUMFERENCE.toFixed(2)}
                strokeDashoffset={INNER_CIRCUMFERENCE.toFixed(2)}
                transform="rotate(90 220 220)"
              />

              {/* AWAKENING MOKSHA X PHOENIX SILHOUETTE */}
              <g
                ref={phoenixGroupRef}
                style={{
                  opacity: 0,
                  transformOrigin: '220px 220px',
                }}
              >
                <g ref={leftWingRef} style={{ transformOrigin: '214px 206px' }}>
                  <path
                    d="M214 205 C186 184 152 152 104 128 C120 148 136 164 156 174 C132 168 110 158 88 148 C108 172 132 188 160 196 C134 195 112 190 92 182 C116 204 146 216 182 218 C160 222 140 222 122 218 C146 234 176 238 208 228 Z"
                    fill="url(#awakening-wing-left)"
                    fillOpacity="0.88"
                    stroke="rgba(228, 204, 150, 0.45)"
                    strokeWidth="0.7"
                  />
                  <path
                    d="M204 208 C176 190 146 168 112 146 M198 214 C168 202 138 190 104 178 M194 221 C168 219 144 214 120 206"
                    fill="none"
                    stroke="rgba(228, 204, 150, 0.55)"
                    strokeWidth="0.85"
                    strokeLinecap="round"
                  />
                </g>

                <g ref={rightWingRef} style={{ transformOrigin: '226px 206px' }}>
                  <path
                    d="M226 205 C254 184 288 152 336 128 C320 148 304 164 284 174 C308 168 330 158 352 148 C332 172 308 188 280 196 C306 195 328 190 348 182 C324 204 294 216 258 218 C280 222 300 222 318 218 C294 234 264 238 232 228 Z"
                    fill="url(#awakening-wing-right)"
                    fillOpacity="0.88"
                    stroke="rgba(228, 204, 150, 0.45)"
                    strokeWidth="0.7"
                  />
                  <path
                    d="M236 208 C264 190 294 168 328 146 M242 214 C272 202 302 190 336 178 M246 221 C272 219 296 214 320 206"
                    fill="none"
                    stroke="rgba(228, 204, 150, 0.55)"
                    strokeWidth="0.85"
                    strokeLinecap="round"
                  />
                </g>

                <path
                  d="M220 154 C213 166 209 182 210 198 C206 212 209 229 216 244 C205 268 195 292 184 316 C198 302 208 286 216 266 C216 290 215 316 220 342 C225 316 224 290 224 266 C232 286 242 302 256 316 C245 292 235 268 224 244 C231 229 234 212 230 198 C231 182 227 166 220 154 Z"
                  fill="url(#awakening-phoenix-body)"
                  fillOpacity="0.92"
                  stroke="rgba(228, 204, 150, 0.45)"
                  strokeWidth="0.7"
                />

                <g ref={crownGlowRef} filter="url(#awakening-soft-glow)">
                  <path
                    d="M220 112 C215 127 215 142 220 157 C225 142 225 127 220 112 Z"
                    fill="#E4CC96"
                  />
                  <path
                    d="M206 124 C205 138 209 149 216 159 C212 147 211 135 206 124 Z"
                    fill="#CFA85F"
                  />
                  <path
                    d="M234 124 C235 138 231 149 224 159 C228 147 229 135 234 124 Z"
                    fill="#CFA85F"
                  />
                </g>

                <g ref={eyesGlowRef} filter="url(#awakening-eye-flare)" style={{ opacity: 0 }}>
                  <ellipse cx="215.2" cy="166.5" rx="2.1" ry="1.2" transform="rotate(18 215.2 166.5)" fill="#E4CC96" />
                  <ellipse cx="224.8" cy="166.5" rx="2.1" ry="1.2" transform="rotate(-18 224.8 166.5)" fill="#E4CC96" />
                </g>
              </g>
            </svg>
          </div>
        </div>
      </div>

      {/* BOTTOM CINEMATIC TITLE & REAL MILESTONE READOUT */}
      <footer className="relative z-10 flex flex-col items-center text-center max-w-xl w-full pb-2 sm:pb-4">
        <h2
          className={`font-display text-3xl sm:text-5xl md:text-[3.15rem] font-semibold tracking-[0.14em] text-balance transition-all duration-500 ${
            bursting
              ? 'gold-foil-text'
              : 'text-[#E4CC96] drop-shadow-[0_2px_18px_rgba(8,7,6,0.75)]'
          }`}
        >
          THE AWAKENING
        </h2>

        <p className="mt-2 font-body text-xs sm:text-sm font-medium tracking-[0.18em] uppercase text-[#BEB08F] text-balance">
          TEN YEARS. ONE UNIVERSE. INFINITE POSSIBILITIES.
        </p>

        {/* Clean Real-Milestone Readout + Tabular Percentage (IBM Plex Mono) */}
        <div className="mt-5 flex items-center justify-center gap-3 type-meta text-[#BEB08F]">
          <span className="max-w-[230px] sm:max-w-none truncate">
            {loadState.error ? 'Cosmic link interrupted' : loadState.stage}
          </span>
          <span aria-hidden="true" className="h-3 w-[1px] bg-[#80643B]/60" />
          <span className="text-[#B68D45] font-semibold tabular-nums min-w-[3.1ch] text-left">
            {displayPct}%
          </span>
        </div>

        {/* Error Recovery or Slow-Network Graceful Fallback */}
        {(loadState.error || showFallbackSkip) && !loadState.ready && (
          <div className="mt-5 flex flex-col items-center gap-3">
            {loadState.error && (
              <p className="text-sm text-[#E4CC96] max-w-sm">
                {loadState.error}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {loadState.error && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="btn-primary-gold rounded-[3px] px-5 py-2.5 text-xs tracking-[0.12em] uppercase min-h-[44px] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry Awakening</span>
                </button>
              )}
              <button
                type="button"
                onClick={onDismissFallback}
                className="btn-secondary-editorial rounded-[3px] px-5 py-2.5 text-xs tracking-[0.12em] uppercase min-h-[44px] cursor-pointer"
              >
                Enter Experience
              </button>
            </div>
          </div>
        )}
      </footer>
    </div>
  )
}
