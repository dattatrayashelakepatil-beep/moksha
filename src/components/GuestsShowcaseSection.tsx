import { useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Expand,
  Sparkles,
  X,
} from 'lucide-react'
import { VERIFIED_AND_ARCHIVE_GUESTS, type GuestProfile } from '../config/festivalData'
import { soundEngine } from '../engine/SoundEngine'

gsap.registerPlugin(ScrollTrigger)

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

function canRenderPhoto(guest: GuestProfile): boolean {
  if (!guest.imageUrl) return false
  return Boolean(guest.hasLocalPhoto || guest.imageUrl.startsWith('http'))
}

interface StageMetrics {
  width: number
  height: number
  cardW: number
  cardH: number
  radiusX: number
  radiusY: number
  stepAngle: number
  maxVisibleDelta: number
  tiltDegPerStep: number
  crownTopY: number
}

function computeStageMetrics(width: number, height: number): StageMetrics {
  const safeW = Math.max(width, 320)
  const safeH = Math.max(height, 300)

  // Desktop (>= 1180px: 1440x900, 1600x900, 1920x1080)
  // Central card: ~340-386px wide x ~432-490px tall (4:5 portrait), capped to stage height
  if (safeW >= 1180) {
    const maxCardH = Math.max(360, safeH - 36)
    const targetW = Math.min(386, Math.max(340, safeW * 0.275))
    const cardH = Math.round(Math.min(maxCardH, Math.min(492, targetW * 1.265)))
    const cardW = Math.round(cardH / 1.265)
    // Keep outermost visible cards cleanly inside horizontal container bounds
    const maxSafeRadiusX = Math.max(280, safeW * 0.5 - cardW * 0.36)
    return {
      width: safeW,
      height: safeH,
      cardW,
      cardH,
      radiusX: Math.min(maxSafeRadiusX, Math.max(cardW * 1.24, safeW * 0.415)),
      radiusY: Math.min(safeH * 0.42, 195),
      stepAngle: 0.48,
      maxVisibleDelta: 2.35,
      tiltDegPerStep: 10.5,
      crownTopY: Math.max(12, Math.round((safeH - cardH) * 0.28)),
    }
  }

  // Compact desktop & landscape tablet (900px - 1179px: 1024x768)
  if (safeW >= 900) {
    const maxCardH = Math.max(330, safeH - 30)
    const targetW = Math.min(334, Math.max(284, safeW * 0.31))
    const cardH = Math.round(Math.min(maxCardH, targetW * 1.26))
    const cardW = Math.round(cardH / 1.26)
    const maxSafeRadiusX = Math.max(240, safeW * 0.5 - cardW * 0.38)
    return {
      width: safeW,
      height: safeH,
      cardW,
      cardH,
      radiusX: Math.min(maxSafeRadiusX, safeW * 0.41),
      radiusY: Math.min(safeH * 0.38, 160),
      stepAngle: 0.52,
      maxVisibleDelta: 2.15,
      tiltDegPerStep: 9.5,
      crownTopY: Math.max(10, Math.round((safeH - cardH) * 0.26)),
    }
  }

  // Portrait tablet (640px - 899px: 768x1024, 820x1180)
  if (safeW >= 640) {
    const maxCardH = Math.max(320, safeH - 28)
    const targetW = Math.min(312, Math.max(264, safeW * 0.39))
    const cardH = Math.round(Math.min(maxCardH, targetW * 1.26))
    const cardW = Math.round(cardH / 1.26)
    return {
      width: safeW,
      height: safeH,
      cardW,
      cardH,
      radiusX: Math.min(safeW * 0.43, cardW * 1.15),
      radiusY: Math.min(safeH * 0.34, 138),
      stepAngle: 0.58,
      maxVisibleDelta: 1.9,
      tiltDegPerStep: 8.5,
      crownTopY: Math.max(10, Math.round((safeH - cardH) * 0.26)),
    }
  }

  // Mobile (360px - 639px: 360x800, 375x812, 390x844, 414x896, 430x932)
  // Large focused central portrait with gentle peeking neighbors
  const maxCardH = Math.max(296, safeH - 22)
  const targetW = Math.min(288, Math.max(236, safeW * 0.67))
  const cardH = Math.round(Math.min(maxCardH, targetW * 1.25))
  const cardW = Math.round(cardH / 1.25)
  return {
    width: safeW,
    height: safeH,
    cardW,
    cardH,
    radiusX: Math.max(cardW * 0.88, safeW * 0.56),
    radiusY: Math.min(safeH * 0.26, 86),
    stepAngle: 0.78,
    maxVisibleDelta: 1.45,
    tiltDegPerStep: 7.5,
    crownTopY: Math.max(8, Math.round((safeH - cardH) * 0.3)),
  }
}

function ArcPortraitMedia({
  guest,
  large = false,
}: {
  guest: GuestProfile
  large?: boolean
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const showImage = canRenderPhoto(guest) && !imgFailed

  return (
    <div className="relative w-full h-full overflow-hidden rounded-[inherit] bg-[#070912]">
      <div className={`absolute inset-0 bg-gradient-to-t ${guest.accentHue} opacity-45`} />

      {showImage ? (
        <img
          src={guest.imageUrl}
          alt={guest.name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-[50%_18%] select-none pointer-events-none transition-transform duration-700 group-hover:scale-[1.03]"
          draggable={false}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center relative">
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-38"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 36%, rgba(255,184,74,0.34), rgba(166,41,53,0.18) 48%, transparent 72%)',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-4 rounded-xl border border-[#FFB84A]/18 pointer-events-none"
          />
          <div
            className={`relative z-10 rounded-full border border-[#FFB84A]/50 bg-[#070912]/88 flex items-center justify-center ${
              large ? 'w-28 h-28 sm:w-32 sm:h-32' : 'w-20 h-20 sm:w-24 sm:h-24'
            }`}
          >
            <span
              className={`font-display text-[#FFB84A] tracking-widest ${
                large ? 'text-4xl' : 'text-2xl sm:text-3xl'
              }`}
            >
              {guest.monogram}
            </span>
          </div>
          <span className="relative z-10 mt-3.5 text-[10px] tracking-[0.24em] uppercase text-[#c9c5bc]/80">
            {guest.verifiedStatus === 'verified' ? 'Official Portrait Pending' : 'Archive Monograph'}
          </span>
        </div>
      )}

      {/* Measured bottom contrast scrim only — leaves guest face and upper 62% brightly visible */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[40%] pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(7,9,18,0.95) 0%, rgba(7,9,18,0.68) 46%, rgba(7,9,18,0.18) 78%, transparent 100%)',
        }}
      />
    </div>
  )
}

interface GuestsShowcaseSectionProps {
  onModalOpenChange?: (open: boolean) => void
  onScrollToY?: (targetY: number) => void
}

export function GuestsShowcaseSection({
  onModalOpenChange,
  onScrollToY,
}: GuestsShowcaseSectionProps) {
  const guests = VERIFIED_AND_ARCHIVE_GUESTS
  const total = guests.length

  const sectionRef = useRef<HTMLElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([])
  const orbitRingRef = useRef<SVGGElement | null>(null)
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null)

  const progressRef = useRef(0)
  const activeIndexRef = useRef(0)
  const reducedMotionRef = useRef(false)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const tweenRef = useRef<gsap.core.Tween | null>(null)

  const [activeIndex, setActiveIndex] = useState(0)
  const [modalGuest, setModalGuest] = useState<GuestProfile | null>(null)
  const [metrics, setMetrics] = useState<StageMetrics>(() =>
    computeStageMetrics(
      typeof window !== 'undefined' ? Math.min(window.innerWidth - 32, 1340) : 1240,
      typeof window !== 'undefined' && window.innerWidth < 640 ? 360 : 510
    )
  )
  const metricsRef = useRef<StageMetrics>(metrics)

  // Imperative zero-re-render semicircular arc positioning engine
  const applyArcPositions = useCallback(
    (progressVal: number) => {
      const clamped = Math.max(0, Math.min(total - 1, progressVal))
      progressRef.current = clamped

      const m = metricsRef.current
      const centerX = m.width * 0.5

      for (let idx = 0; idx < total; idx++) {
        const el = cardRefs.current[idx]
        if (!el) continue

        const delta = idx - clamped
        const absDelta = Math.abs(delta)
        const angle = delta * m.stepAngle

        const x = centerX + m.radiusX * Math.sin(angle)
        const y = m.crownTopY + m.radiusY * (1 - Math.cos(angle))

        const isVisible = absDelta <= m.maxVisibleDelta + 0.18
        const focusFactor = Math.max(0, 1 - absDelta)
        // Smooth continuous scale: center = 1.00 (340-386px), immediate neighbors = 0.76 (~260-293px -> 1.31x focal ratio)
        const scale =
          absDelta <= 1
            ? 1.0 - absDelta * 0.24
            : Math.max(0.58, 0.76 - (absDelta - 1) * 0.14)
        const rotateDeg = delta * m.tiltDegPerStep
        const opacity = !isVisible
          ? 0
          : absDelta <= 1
            ? 1.0 - absDelta * 0.14
            : Math.max(0, 0.86 * (1 - Math.pow((absDelta - 1) / Math.max(m.maxVisibleDelta - 0.82, 0.4), 1.65)))
        const zIndex = Math.round(40 - absDelta * 10)

        el.style.transform = `translate3d(${(x - m.cardW * 0.5).toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rotateDeg.toFixed(2)}deg)`
        el.style.opacity = opacity.toFixed(3)
        el.style.zIndex = String(zIndex)
        el.style.pointerEvents = opacity > 0.12 ? 'auto' : 'none'

        // Refined crimson-gold spotlight illumination on the central foreground portrait
        const glowAlpha = (focusFactor * 0.44).toFixed(3)
        const crimsonAlpha = (focusFactor * 0.34).toFixed(3)
        el.style.boxShadow =
          focusFactor > 0.35
            ? `0 28px 64px -14px rgba(5,7,14,0.94), 0 0 44px rgba(255,152,58,${glowAlpha}), 0 0 72px rgba(166,41,53,${crimsonAlpha}), inset 0 0 0 1px rgba(255,184,74,${(0.32 + focusFactor * 0.54).toFixed(2)})`
            : '0 18px 36px -12px rgba(5,7,14,0.86)'
      }

      // Gently rotate decorative outer orbital astrolabe ticks in sync with carousel motion
      if (orbitRingRef.current) {
        const arcCx = m.width * 0.5
        const arcCy = m.crownTopY + m.cardH * 0.52 + m.radiusY
        const rotDeg = -(clamped / Math.max(total - 1, 1)) * 56
        orbitRingRef.current.setAttribute('transform', `rotate(${rotDeg.toFixed(2)} ${arcCx} ${arcCy})`)
      }

      const nearest = Math.max(0, Math.min(total - 1, Math.round(clamped)))
      if (nearest !== activeIndexRef.current) {
        activeIndexRef.current = nearest
        setActiveIndex(nearest)
      }
    },
    [total]
  )

  // Observe live stage dimensions across all screen sizes & orientations
  useEffect(() => {
    const stageEl = stageRef.current
    if (!stageEl) return

    const updateSize = () => {
      const rect = stageEl.getBoundingClientRect()
      if (rect.width < 100) return
      const next = computeStageMetrics(rect.width, rect.height)
      metricsRef.current = next
      setMetrics(next)
      applyArcPositions(progressRef.current)
    }

    updateSize()

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        updateSize()
      })
      ro.observe(stageEl)
      return () => ro.disconnect()
    }

    window.addEventListener('resize', updateSize, { passive: true })
    return () => window.removeEventListener('resize', updateSize)
  }, [applyArcPositions])

  // Re-apply positions whenever card dimensions change
  useEffect(() => {
    metricsRef.current = metrics
    applyArcPositions(progressRef.current)
  }, [metrics, applyArcPositions])

  // GSAP ScrollTrigger scroll-pinned semicircular carousel
  useEffect(() => {
    const sectionEl = sectionRef.current
    if (!sectionEl) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    reducedMotionRef.current = prefersReducedMotion

    if (prefersReducedMotion) {
      applyArcPositions(0)
      return undefined
    }

    const st = ScrollTrigger.create({
      id: 'guests-radial-carousel',
      trigger: sectionEl,
      start: 'top top',
      end: () => {
        const perGuestPx = window.innerWidth < 640 ? 320 : window.innerWidth < 1024 ? 370 : 410
        return `+=${Math.max(1900, (total - 1) * perGuestPx)}`
      },
      pin: true,
      pinSpacing: true,
      scrub: 0.55,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        applyArcPositions(self.progress * (total - 1))
      },
    })

    scrollTriggerRef.current = st
    applyArcPositions(st.progress * (total - 1))

    // Ensure downstream ScrollTriggers account for this pin-spacer height immediately
    const refreshId = window.requestAnimationFrame(() => {
      ScrollTrigger.sort()
      ScrollTrigger.refresh()
    })

    return () => {
      window.cancelAnimationFrame(refreshId)
      tweenRef.current?.kill()
      st.kill()
      scrollTriggerRef.current = null
    }
  }, [applyArcPositions, total])

  // Navigate to a specific guest index cleanly (scrolls pinned range OR animates directly in reduced-motion)
  const goToGuest = useCallback(
    (targetIdx: number) => {
      const clamped = Math.max(0, Math.min(total - 1, targetIdx))
      soundEngine.playUiCue('activate')

      const st = scrollTriggerRef.current
      if (st && !reducedMotionRef.current) {
        const frac = total > 1 ? clamped / (total - 1) : 0
        const targetScrollY = st.start + frac * (st.end - st.start)
        if (onScrollToY) {
          onScrollToY(targetScrollY)
        } else {
          window.scrollTo({
            top: targetScrollY,
            behavior: 'smooth',
          })
        }
      } else {
        tweenRef.current?.kill()
        const proxy = { val: progressRef.current }
        tweenRef.current = gsap.to(proxy, {
          val: clamped,
          duration: reducedMotionRef.current ? 0.01 : 0.65,
          ease: 'power3.out',
          onUpdate: () => applyArcPositions(proxy.val),
        })
      }
    },
    [applyArcPositions, onScrollToY, total]
  )

  const stepGuest = useCallback(
    (dir: -1 | 1) => {
      const next = (activeIndexRef.current + dir + total) % total
      goToGuest(next)
    },
    [goToGuest, total]
  )

  // Modal lifecycle & Esc close handling
  const openModal = useCallback(
    (guest: GuestProfile) => {
      soundEngine.playUiCue('chapter')
      setModalGuest(guest)
      onModalOpenChange?.(true)
    },
    [onModalOpenChange]
  )

  const closeModal = useCallback(() => {
    setModalGuest(null)
    onModalOpenChange?.(false)
  }, [onModalOpenChange])

  useEffect(() => {
    if (!modalGuest) return undefined
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalGuest, closeModal])

  // Horizontal touch swipe support on the radial stage (never blocks vertical scroll)
  const handleStageTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }

  const handleStageTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (!start || e.changedTouches.length === 0) return
    const dx = e.changedTouches[0].clientX - start.x
    const dy = e.changedTouches[0].clientY - start.y
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      stepGuest(dx < 0 ? 1 : -1)
    }
  }

  // Keyboard arrow navigation when focused inside the radial carousel stage
  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      stepGuest(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      stepGuest(-1)
    }
  }

  const activeGuest = guests[activeIndex] || guests[0]

  // Geometry for SVG celestial orbital semicircle guide
  const arcCx = metrics.width * 0.5
  const arcCy = metrics.crownTopY + metrics.cardH * 0.52 + metrics.radiusY
  const outerTrackR = Math.max(metrics.radiusX, metrics.radiusY) + 18
  const innerTrackR = Math.max(120, outerTrackR - 44)
  const tickCount = 36

  return (
    <section
      ref={sectionRef}
      id="guests"
      data-scene="guests"
      aria-label="Guests and Stage Legacy Semicircular Showcase"
      className="relative min-h-[100svh] flex flex-col justify-between py-12 sm:py-14 lg:py-16 overflow-hidden"
    >
      {/* Subtle architectural dark-crimson radial vignette framing the orbital chamber */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse 74% 62% at 50% 48%, rgba(66, 20, 33, 0.26) 0%, rgba(16, 20, 42, 0.28) 46%, rgba(7, 9, 18, 0.64) 100%)',
        }}
      />

      <div className="container-editorial flex flex-col flex-1 justify-between gap-3 sm:gap-4">
        {/* Compact Editorial Chapter Header */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 sm:gap-4 pt-3 sm:pt-4">
          <div>
            <div className="flex items-center gap-3 text-[10px] sm:text-[11px] tracking-[0.34em] uppercase text-[#FFB84A]/90">
              <span className="font-editorial text-[#FF6029]">04</span>
              <span className="w-7 h-px bg-[#FFB84A]/50" />
              <span>Guests &amp; Stage Legacy</span>
            </div>
            <h2 className="font-editorial text-[clamp(1.55rem,3.2vw,2.75rem)] font-semibold tracking-[0.03em] leading-[1.06] text-[#F5EBDD] mt-1">
              LEGENDS WHO HAVE <span className="gold-text-gradient">GRACED OUR STAGE.</span>
            </h2>
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-4">
            <p className="text-xs sm:text-[13px] text-[#c9c5bc]/80 max-w-[38ch] leading-relaxed hidden sm:block">
              Scroll to rotate through the semicircular legacy archive, or select any portrait to bring them into focus.
            </p>
            <div className="flex items-center gap-2 shrink-0 text-xs tracking-[0.22em] text-[#F5EBDD] tabular-nums">
              <Sparkles className="w-3.5 h-3.5 text-[#FFB84A]" />
              <span className="font-editorial">
                {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
              </span>
            </div>
          </div>
        </header>

        {/* SEMICIRCULAR RADIAL CAROUSEL STAGE — generously sized for large 4:5 portrait plates */}
        <div
          ref={stageRef}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label="Semicircular guest legacy carousel"
          onKeyDown={handleStageKeyDown}
          onTouchStart={handleStageTouchStart}
          onTouchEnd={handleStageTouchEnd}
          className="relative w-full h-[clamp(335px,48svh,420px)] sm:h-[clamp(410px,53svh,490px)] lg:h-[clamp(440px,56svh,535px)] select-none outline-none focus-visible:ring-1 focus-visible:ring-[#FFB84A]/60 rounded-2xl"
        >
          {/* Celestial Semicircular Orbital Arc & Spotlight Halo (SVG) */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
            viewBox={`0 0 ${metrics.width} ${metrics.height}`}
          >
            <defs>
              <radialGradient id="moksha-crown-halo" cx="50%" cy="32%" r="48%">
                <stop offset="0%" stopColor="#FFB84A" stopOpacity="0.22" />
                <stop offset="42%" stopColor="#A62935" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#070912" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="moksha-arc-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#344B82" stopOpacity="0.06" />
                <stop offset="28%" stopColor="#A62935" stopOpacity="0.45" />
                <stop offset="50%" stopColor="#FFB84A" stopOpacity="0.88" />
                <stop offset="72%" stopColor="#A62935" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#344B82" stopOpacity="0.06" />
              </linearGradient>
            </defs>

            {/* Central Crown Spotlight Halo */}
            <ellipse
              cx={arcCx}
              cy={metrics.crownTopY + metrics.cardH * 0.45}
              rx={metrics.cardW * 0.92}
              ry={metrics.cardH * 0.65}
              fill="url(#moksha-crown-halo)"
            />

            {/* Primary Semicircular Orbital Track */}
            <circle
              cx={arcCx}
              cy={arcCy}
              r={outerTrackR}
              fill="none"
              stroke="url(#moksha-arc-stroke)"
              strokeWidth="1.25"
            />
            <circle
              cx={arcCx}
              cy={arcCy}
              r={innerTrackR}
              fill="none"
              stroke="rgba(255, 184, 74, 0.14)"
              strokeWidth="1"
              strokeDasharray="3 8"
            />

            {/* Rotating Degree Ticks synced to Carousel Angle */}
            <g ref={orbitRingRef}>
              {Array.from({ length: tickCount }).map((_, idx) => {
                const theta = -Math.PI + (idx / (tickCount - 1)) * Math.PI
                const major = idx % 3 === 0
                const r1 = outerTrackR - (major ? 10 : 5)
                const r2 = outerTrackR + (major ? 6 : 2)
                const x1 = arcCx + Math.cos(theta) * r1
                const y1 = arcCy + Math.sin(theta) * r1
                const x2 = arcCx + Math.cos(theta) * r2
                const y2 = arcCy + Math.sin(theta) * r2
                return (
                  <line
                    key={idx}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={major ? 'rgba(255,184,74,0.42)' : 'rgba(166,41,53,0.32)'}
                    strokeWidth={major ? 1.3 : 0.85}
                  />
                )
              })}
            </g>

            {/* Crown Pointer Notch directly above Active Center Card */}
            <polygon
              points={`${arcCx},${Math.max(2, metrics.crownTopY - 12)} ${arcCx - 6},${Math.max(0, metrics.crownTopY - 22)} ${arcCx + 6},${Math.max(0, metrics.crownTopY - 22)}`}
              fill="#FFB84A"
              opacity="0.88"
            />
          </svg>

          {/* Dynamically Positioned Semicircular Actor Cards */}
          {guests.map((guest, idx) => {
            const isCenter = idx === activeIndex
            return (
              <button
                key={guest.id}
                ref={(el) => {
                  cardRefs.current[idx] = el
                }}
                type="button"
                onClick={() => {
                  if (isCenter) {
                    openModal(guest)
                  } else {
                    goToGuest(idx)
                  }
                }}
                aria-label={`${guest.name}, ${guest.profession}, ${guest.edition}${isCenter ? ' — open full monograph' : ' — bring into focus'}`}
                aria-current={isCenter ? 'true' : undefined}
                style={{
                  width: `${metrics.cardW}px`,
                  height: `${metrics.cardH}px`,
                  willChange: 'transform, opacity',
                }}
                className={`group absolute top-0 left-0 rounded-2xl overflow-hidden text-left cursor-pointer border transition-colors duration-300 ${
                  isCenter
                    ? 'border-[#FFB84A]/80 bg-[#10142A]'
                    : 'border-white/15 bg-[#0B0E1D] hover:border-[#FFB84A]/50'
                }`}
              >
                <ArcPortraitMedia guest={guest} />

                {/* Subtle unboxed top corner editorial index & status (never obscures face) */}
                <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between gap-2 text-[10px] tracking-[0.22em] uppercase z-10 drop-shadow-[0_2px_8px_rgba(0,0,0,0.92)]">
                  <span className="font-editorial text-[#FFB84A]">
                    {ROMAN_NUMERALS[idx] || String(idx + 1)}
                  </span>
                  {guest.verifiedStatus === 'verified' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300/95 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#FFB84A]/90 shrink-0">
                      <Clock className="w-3 h-3" />
                      Archive
                    </span>
                  )}
                </div>

                {/* Clean Bottom Portrait Nameplate — positioned strictly below face */}
                <div className="absolute inset-x-0 bottom-0 px-4 sm:px-5 pb-4 sm:pb-5 pt-6 z-10">
                  <p className="text-[10px] tracking-[0.22em] uppercase text-[#FFB84A]/92 truncate">
                    {guest.edition}
                  </p>
                  <h3 className="font-editorial font-semibold text-lg sm:text-2xl text-[#F5EBDD] leading-tight mt-1 truncate drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                    {guest.name}
                  </h3>
                  <p className="text-xs text-[#dfd8cd]/88 truncate mt-0.5">
                    {guest.profession}
                  </p>
                </div>
              </button>
            )
          })}
        </div>

        {/* ACTIVE FOREGROUND MONOGRAPH DOSSIER & PRECISION CONTROLS */}
        <div className="relative rounded-2xl border border-[#FFB84A]/22 bg-gradient-to-b from-[#10142A]/94 via-[#0b0e1e]/95 to-[#070912]/98 px-4 py-3.5 sm:px-6 sm:py-4.5 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-center">
            {/* Active Guest Full Details */}
            <div className="lg:col-span-8 space-y-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] sm:text-[11px] tracking-[0.24em] uppercase">
                <span className="text-[#FFB84A]">
                  {activeGuest.verifiedStatus === 'verified'
                    ? 'Verified Stage Headliner'
                    : 'NIT Agartala Archive Record'}
                </span>
                <span className="text-white/25">·</span>
                <span className="text-[#c9c5bc]">{activeGuest.edition}</span>
                <span className="text-white/25 hidden sm:inline">·</span>
                <span className="text-indigo-200/90 hidden sm:inline">
                  {activeGuest.eventAssociation}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h3 className="font-editorial text-[clamp(1.35rem,2.6vw,2.2rem)] font-semibold text-[#F5EBDD] leading-tight">
                  {activeGuest.name}
                </h3>
                <span className="text-xs sm:text-sm tracking-[0.16em] uppercase text-[#FFB84A]/85">
                  {activeGuest.profession}
                </span>
              </div>

              <p className="text-xs sm:text-[14px] leading-[1.68] text-[#c9c5bc]/92 max-w-[66ch] line-clamp-3 sm:line-clamp-none">
                {activeGuest.description}
              </p>
            </div>

            {/* Interactive Controls: Inspect Monograph + Prev/Next + Orbital Dots */}
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-3.5 pt-3 lg:pt-0 border-t lg:border-t-0 border-white/10">
              <div className="flex items-center justify-between sm:justify-start lg:justify-end gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => openModal(activeGuest)}
                  className="btn-secondary-editorial px-4 h-10 sm:h-11 rounded-full text-[11px] tracking-[0.2em] uppercase inline-flex items-center gap-2 cursor-pointer"
                >
                  <Expand className="w-3.5 h-3.5 text-[#FFB84A]" />
                  <span>Full Monograph</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stepGuest(-1)}
                    aria-label="Previous guest"
                    className="btn-secondary-editorial w-10 h-10 sm:w-11 sm:h-11 rounded-full cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepGuest(1)}
                    aria-label="Next guest"
                    className="btn-secondary-editorial w-10 h-10 sm:w-11 sm:h-11 rounded-full cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Orbital Index Selector Bar */}
              <div
                className="flex items-center justify-center sm:justify-end gap-1.5"
                role="tablist"
                aria-label="Select guest on radial arc"
              >
                {guests.map((g, idx) => {
                  const selected = idx === activeIndex
                  return (
                    <button
                      key={g.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={`Focus ${g.name}`}
                      onClick={() => goToGuest(idx)}
                      className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                        selected
                          ? 'w-7 bg-gradient-to-r from-[#FF6029] to-[#FFB84A]'
                          : 'w-2 bg-white/20 hover:bg-[#FFB84A]/60'
                      }`}
                    />
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FULL MONOGRAPH DETAIL MODAL */}
      {modalGuest && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-monograph-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#04060e]/88"
          onClick={closeModal}
        >
          <div
            className="relative w-full max-w-3xl rounded-2xl border border-[#FFB84A]/35 bg-[#0b0e1e] overflow-hidden shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close monograph modal"
              className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full border border-white/15 bg-[#070912]/85 text-[#F5EBDD] hover:border-[#FFB84A]/60 hover:text-[#FFB84A] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-5 aspect-[4/4.3] md:aspect-auto md:min-h-[380px] relative">
                <ArcPortraitMedia guest={modalGuest} large />
              </div>

              <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2 text-[10px] tracking-[0.26em] uppercase">
                    {modalGuest.verifiedStatus === 'verified' ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified Past Headliner
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[#FFB84A]">
                        <Clock className="w-3.5 h-3.5" />
                        Historical Archive Plate
                      </span>
                    )}
                    <span className="text-white/25">·</span>
                    <span className="text-[#c9c5bc]">{modalGuest.edition}</span>
                  </div>

                  <h3
                    id="guest-monograph-title"
                    className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EBDD] leading-tight"
                  >
                    {modalGuest.name}
                  </h3>

                  <p className="text-xs sm:text-sm tracking-[0.2em] uppercase text-[#FFB84A]">
                    {modalGuest.profession}
                  </p>

                  <p className="font-serif-body italic text-lg sm:text-xl text-indigo-200/95">
                    {modalGuest.eventAssociation}
                  </p>

                  <p className="text-sm leading-[1.78] text-[#d5d0c8]">
                    {modalGuest.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-4 text-[11px] text-[#8b91a6]">
                  <span>MOKSHA · NIT Agartala Cultural Archive</span>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="text-[#FFB84A] hover:text-[#fff1d0] tracking-[0.2em] uppercase cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
