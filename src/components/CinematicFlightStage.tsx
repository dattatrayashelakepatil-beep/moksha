import { useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDown, ArrowRight, FastForward } from 'lucide-react'
import {
  FLIGHT_CHAPTERS,
  clamp01,
  getFlightChapterAt,
  smoothstep,
} from '../engine/CinematicFlightTimeline'
import { SpatialFestivalCards } from './SpatialFestivalCards'
import { soundEngine } from '../engine/SoundEngine'
import { markProgrammaticScroll } from '../config/scrollCalibration'

gsap.registerPlugin(ScrollTrigger)

interface CinematicFlightStageProps {
  onProgress: (progress: number, inZone: boolean) => void
  onSkip: () => void
  onNavigate: (targetId: string) => void
  onJumpToY: (targetY: number) => void
}

function getIsCompactMode(): boolean {
  if (typeof window === 'undefined') return false
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return reduced || window.innerWidth < 768
}

/**
 * MOKSHA X — Master 6-Chapter Scroll-Driven 3D Phoenix Flight Stage
 *
 * Single deterministic GSAP ScrollTrigger pinned viewport synchronized with the app's
 * single Lenis smooth-scroll loop. All per-frame HUD opacity/transform/progress updates
 * write imperatively to DOM refs (zero 60Hz React re-renders).
 */
export function CinematicFlightStage({
  onProgress,
  onSkip,
  onNavigate,
  onJumpToY,
}: CinematicFlightStageProps) {
  const [compactMode, setCompactMode] = useState<boolean>(getIsCompactMode)

  const sectionRef = useRef<HTMLElement | null>(null)
  const triggerRef = useRef<ScrollTrigger | null>(null)
  const awakeningTopRef = useRef<HTMLDivElement | null>(null)
  const awakeningBottomRef = useRef<HTMLDivElement | null>(null)
  const chapterCaptionRef = useRef<HTMLDivElement | null>(null)
  const chapterRomanRef = useRef<HTMLSpanElement | null>(null)
  const chapterTitleRef = useRef<HTMLSpanElement | null>(null)
  const chapterSubRef = useRef<HTMLSpanElement | null>(null)
  const finalRevealRef = useRef<HTMLDivElement | null>(null)
  const progressBarRef = useRef<HTMLDivElement | null>(null)
  const railDotRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const onProgressRef = useRef(onProgress)
  const lastChapterIdRef = useRef<string>('awakening')

  useEffect(() => {
    onProgressRef.current = onProgress
  }, [onProgress])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setCompactMode(getIsCompactMode())
    window.addEventListener('resize', sync, { passive: true })
    mq.addEventListener?.('change', sync)
    return () => {
      window.removeEventListener('resize', sync)
      mq.removeEventListener?.('change', sync)
    }
  }, [])

  useEffect(() => {
    if (compactMode) {
      // On mobile / reduced-motion, release 3D journey lock so Hero/sections render cleanly
      onProgressRef.current(1, false)
      return undefined
    }

    const sectionEl = sectionRef.current
    if (!sectionEl) return undefined

    const applyHudFrame = (p: number) => {
      const ch = getFlightChapterAt(p)

      // Chapter 1 — The Awakening (0.00 -> 0.14)
      const awakenOp = 1 - smoothstep(0.055, 0.145, p)
      if (awakeningTopRef.current) {
        awakeningTopRef.current.style.opacity = awakenOp.toFixed(3)
        awakeningTopRef.current.style.transform = `translate3d(0, ${(-smoothstep(0.04, 0.14, p) * 16).toFixed(1)}px, 0)`
      }
      if (awakeningBottomRef.current) {
        awakeningBottomRef.current.style.opacity = awakenOp.toFixed(3)
        awakeningBottomRef.current.style.transform = `translate3d(0, ${(smoothstep(0.04, 0.14, p) * 20).toFixed(1)}px, 0)`
      }

      // Chapters 2..6 — Restrained Realm Whisper Caption (0.14 -> 0.89)
      if (chapterCaptionRef.current) {
        const capOp = smoothstep(0.135, 0.185, p) * (1 - smoothstep(0.86, 0.915, p))
        chapterCaptionRef.current.style.opacity = capOp.toFixed(3)
      }

      if (ch.id !== lastChapterIdRef.current) {
        lastChapterIdRef.current = ch.id
        if (chapterRomanRef.current) chapterRomanRef.current.textContent = ch.roman
        if (chapterTitleRef.current) chapterTitleRef.current.textContent = ch.label
        if (chapterSubRef.current) {
          chapterSubRef.current.textContent =
            ch.id === 'universe'
              ? 'Move cursor across performer cards to scatter volcanic ash'
              : ch.subtitle
        }
        for (const item of FLIGHT_CHAPTERS) {
          const btn = railDotRefs.current[item.id]
          if (!btn) continue
          const isCurrent = item.id === ch.id
          btn.setAttribute('aria-current', isCurrent ? 'step' : 'false')
          btn.dataset.active = isCurrent ? 'true' : 'false'
        }
      }

      // Chapter 6/7 — Final Expanse & Moksha Reveal (0.89 -> 1.00)
      if (finalRevealRef.current) {
        const revOp = smoothstep(0.895, 0.955, p)
        finalRevealRef.current.style.opacity = revOp.toFixed(3)
        finalRevealRef.current.style.pointerEvents = revOp > 0.35 ? 'auto' : 'none'
        finalRevealRef.current.style.transform = `translate3d(0, ${((1 - revOp) * 24).toFixed(1)}px, 0)`
      }

      // Vertical progress hairline fill
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleY(${clamp01(p).toFixed(4)})`
      }
    }

    // Immediate initial frame sync when landing at top
    if (window.scrollY < 80) {
      applyHudFrame(0)
      onProgressRef.current(0, true)
    }

    const computeScrollDistance = () => {
      const w = window.innerWidth
      if (w >= 1280) return 5600
      if (w >= 1024) return 4900
      return 4100
    }

    const st = ScrollTrigger.create({
      id: 'moksha-flight-journey',
      trigger: sectionEl,
      start: 'top top',
      end: () => `+=${computeScrollDistance()}`,
      pin: true,
      pinSpacing: true,
      scrub: 0.65,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onEnter: () => {
        onProgressRef.current(0, true)
      },
      onLeave: () => {
        applyHudFrame(1)
        onProgressRef.current(1, false)
      },
      onEnterBack: () => {
        onProgressRef.current(0.99, true)
      },
      onLeaveBack: () => {
        applyHudFrame(0)
        onProgressRef.current(0, true)
      },
      onUpdate: (self) => {
        const p = clamp01(self.progress)
        applyHudFrame(p)
        onProgressRef.current(p, self.isActive || p < 0.996)
      },
    })
    triggerRef.current = st

    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.sort()
      ScrollTrigger.refresh()
      const p = clamp01(st.progress)
      const active = st.isActive || p < 0.996
      applyHudFrame(p)
      onProgressRef.current(p, active)
    })

    return () => {
      window.cancelAnimationFrame(rafId)
      st.kill()
      triggerRef.current = null
      onProgressRef.current(1, false)
    }
  }, [compactMode])

  const jumpToChapter = useCallback(
    (progressTarget: number) => {
      const st = triggerRef.current
      if (!st) return
      const targetY = st.start + (st.end - st.start) * clamp01(progressTarget)
      soundEngine.playUiCue('chapter')
      onJumpToY(targetY)
    },
    [onJumpToY]
  )

  // Compact Mobile & Reduced-Motion Accessible Mode (zero pinning, touch-friendly Ashfall deck)
  if (compactMode) {
    return (
      <section
        id="flight-journey"
        aria-label="MOKSHA X — The Awakening & Festival Showcase"
        className="relative z-10 w-full bg-[#06150B]/90 border-b border-[#A98743]/25 pt-24 pb-12"
      >
        <div className="mx-auto max-w-xl px-5 text-center">
          <p className="font-mono-meta text-[11px] tracking-[0.22em] uppercase text-[#A98743]">
            NIT AGARTALA · THE TENTH EDITION
          </p>
          <h1 className="mt-3 font-display text-5xl font-semibold tracking-[0.06em] text-[#E9E1CC]">
            MOKSHA <span className="gold-foil-text font-bold">X</span>
          </h1>
          <p className="mt-2 font-mono-meta text-xs tracking-[0.2em] uppercase text-[#D3BA7A]">
            THE CELEBRATION OF CULTURE
          </p>
          <p className="mt-4 text-sm leading-relaxed text-[#E9E1CC]/80">
            Touch or tap across the volcanic ash cards below to awaken past headliners and explore
            the Tenth Edition stages.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('hero')}
              className="btn-primary-gold rounded-[3px] px-5 py-2.5 text-xs font-bold tracking-[0.04em] min-h-[44px] cursor-pointer"
            >
              <span>Enter Festival Hub</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('arenas')}
              className="btn-secondary-editorial rounded-[3px] px-5 py-2.5 text-xs font-semibold tracking-[0.04em] min-h-[44px] cursor-pointer"
            >
              <span>Explore Arenas</span>
            </button>
          </div>
        </div>

        <SpatialFestivalCards onNavigate={onNavigate} mode="mobile-stack" />
      </section>
    )
  }

  return (
    <section
      ref={sectionRef}
      id="flight-journey"
      data-journey-stage="active"
      aria-label="MOKSHA X — The Phoenix Cinematic 3D Flight Experience"
      className="relative h-[100svh] w-full overflow-hidden select-none pointer-events-none"
    >
      {/* Top Bar: Minimal Brand Wordmark & Skip Journey Control */}
      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between px-6 sm:px-10 pt-5 sm:pt-7">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-lg sm:text-xl font-semibold tracking-[0.14em] text-[#E9E1CC] whitespace-nowrap">
            MOKSHA <span className="gold-foil-text font-bold">X</span>
          </span>
          <span className="hidden md:inline font-mono-meta text-[10px] tracking-[0.18em] uppercase text-[#A98743]">
            THE PHOENIX · 3D FLIGHT
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            markProgrammaticScroll(1350)
            soundEngine.playUiCue('chapter')
            onSkip()
          }}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-[3px] border border-[#A98743]/55 bg-[#06150B]/92 px-4 sm:px-5 min-h-[44px] text-xs font-semibold tracking-[0.06em] text-[#E9E1CC] hover:border-[#D3BA7A] hover:text-[#D3BA7A] transition-colors cursor-pointer whitespace-nowrap"
          aria-label="Skip cinematic flight journey and go directly to the festival website"
        >
          <span>Skip Journey</span>
          <FastForward className="w-3.5 h-3.5 text-[#A98743] shrink-0" />
        </button>
      </div>

      {/* CHAPTER 1 — THE AWAKENING (Top subtle edition tag) */}
      <div
        ref={awakeningTopRef}
        className="absolute inset-x-0 top-20 sm:top-24 z-20 flex flex-col items-center text-center px-6 will-change-transform"
      >
        <p className="font-mono-meta text-[11px] tracking-[0.26em] uppercase text-[#D3BA7A]">
          NIT AGARTALA · THE TENTH EDITION
        </p>
      </div>

      {/* CHAPTER 1 — THE AWAKENING (Lower-center monumental identity keeping Phoenix center clear) */}
      <div
        ref={awakeningBottomRef}
        className="absolute inset-x-0 bottom-8 sm:bottom-11 z-20 flex flex-col items-center text-center px-6 will-change-transform"
      >
        <h1 className="font-display text-5xl sm:text-6xl lg:text-[4.6rem] font-semibold tracking-[0.12em] leading-none text-[#E9E1CC] drop-shadow-[0_6px_28px_rgba(6,21,11,0.92)]">
          MOKSHA <span className="gold-foil-text font-bold">X</span>
        </h1>
        <p className="mt-2.5 font-mono-meta text-[11px] sm:text-xs tracking-[0.26em] uppercase text-[#D3BA7A]">
          THE CELEBRATION OF CULTURE
        </p>

        <div className="mt-5 flex flex-col items-center gap-1.5" aria-hidden="true">
          <span className="font-mono-meta text-[10px] tracking-[0.2em] uppercase text-[#A98743]">
            Scroll to Fly with the Phoenix
          </span>
          <span className="block w-px h-7 bg-gradient-to-b from-[#A98743] to-transparent" />
          <ArrowDown className="w-3.5 h-3.5 text-[#D3BA7A]" />
        </div>
      </div>

      {/* CHAPTERS 2..6 — RESTRAINED REALM CAPTION WHISPER */}
      <div
        ref={chapterCaptionRef}
        style={{ opacity: 0 }}
        className="absolute inset-x-0 bottom-0 z-20 flex flex-col items-center text-center px-6 pb-7 sm:pb-9 pt-20 pointer-events-none bg-gradient-to-t from-[#06150B]/90 via-[#06150B]/42 to-transparent"
      >
        <div className="inline-flex items-center gap-2.5 border-b border-[#A98743]/45 pb-1.5">
          <span
            ref={chapterRomanRef}
            className="font-mono-meta text-[11px] tracking-[0.18em] text-[#D3BA7A]"
          >
            II
          </span>
          <span
            ref={chapterTitleRef}
            className="font-display text-xl sm:text-2xl font-semibold tracking-[0.1em] uppercase text-[#F2E9D4] [text-shadow:0_2px_18px_rgba(6,21,11,0.98)]"
          >
            The Ember Corridor
          </span>
        </div>
        <span
          ref={chapterSubRef}
          className="mt-1.5 font-mono-meta text-[10px] tracking-[0.18em] uppercase text-[#D3BA7A] [text-shadow:0_2px_12px_rgba(6,21,11,0.98)]"
        >
          Into the Living Sky
        </span>
      </div>

      {/* CHAPTER 6/7 — THE FINAL EXPANSE & MOKSHA REVEAL */}
      <div
        ref={finalRevealRef}
        style={{ opacity: 0, pointerEvents: 'none' }}
        className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center text-center px-6 pb-10 sm:pb-14 pt-24 will-change-transform bg-gradient-to-t from-[#06150B]/95 via-[#06150B]/74 to-transparent"
      >
        <p className="font-mono-meta text-[11px] tracking-[0.26em] uppercase text-[#D3BA7A] [text-shadow:0_2px_14px_rgba(6,21,11,0.98)]">
          THE FINAL EXPANSE · NIT AGARTALA
        </p>
        <p className="mt-2 font-display text-5xl sm:text-7xl font-semibold tracking-[0.12em] leading-none text-[#F5EAD2] [text-shadow:0_6px_28px_rgba(6,21,11,0.98)]">
          MOKSHA <span className="gold-foil-text font-bold">X</span>
        </p>
        <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#E9E1CC] max-w-md [text-shadow:0_2px_14px_rgba(6,21,11,0.98)]">
          A decade of music, art, theatre, and nocturnal celebration rises into its tenth edition.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={() => {
              markProgrammaticScroll(1300)
              soundEngine.playUiCue('chapter')
              onSkip()
            }}
            className="btn-primary-gold rounded-[3px] px-6 py-3 text-xs sm:text-sm font-bold tracking-[0.04em] min-h-[44px] cursor-pointer"
          >
            <span>Enter Festival Website</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('arenas')}
            className="btn-secondary-editorial rounded-[3px] px-5 py-3 text-xs sm:text-sm font-semibold tracking-[0.04em] min-h-[44px] cursor-pointer"
          >
            <span>Explore Cultural Arenas</span>
          </button>
        </div>
      </div>

      {/* RIGHT-EDGE MINIMAL 7-CHAPTER FLIGHT NAVIGATION RAIL (Desktop/Tablet) */}
      <aside
        aria-label="Flight journey chapters"
        className="hidden md:flex fixed right-5 lg:right-8 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-2.5 pointer-events-auto"
      >
        <div className="relative flex flex-col items-end gap-2.5 pr-3.5">
          {/* Track + live fill hairline */}
          <div
            className="absolute right-0 top-1 bottom-1 w-px bg-[#A98743]/25 overflow-hidden"
            aria-hidden="true"
          >
            <div
              ref={progressBarRef}
              className="w-full h-full bg-[#D3BA7A] origin-top"
              style={{ transform: 'scaleY(0)' }}
            />
          </div>

          {FLIGHT_CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              ref={(el) => {
                railDotRefs.current[ch.id] = el
              }}
              type="button"
              data-active={ch.id === 'awakening' ? 'true' : 'false'}
              onClick={() => jumpToChapter(ch.start + (ch.end - ch.start) * 0.35)}
              className="group inline-flex items-center gap-2 py-0.5 text-right cursor-pointer text-[#A98743]/70 hover:text-[#E9E1CC] data-[active=true]:text-[#E9E1CC] transition-colors"
              aria-label={`Jump to chapter ${ch.roman}: ${ch.label}`}
            >
              <span className="hidden xl:inline font-mono-meta text-[9px] tracking-[0.16em] uppercase opacity-0 group-hover:opacity-100 group-data-[active=true]:opacity-100 transition-opacity">
                {ch.label}
              </span>
              <span className="font-mono-meta text-[10px] tracking-[0.12em] font-medium">
                {ch.roman}
              </span>
            </button>
          ))}
        </div>
      </aside>
    </section>
  )
}
