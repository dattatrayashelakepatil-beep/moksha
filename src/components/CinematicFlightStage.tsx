import { useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDown, ArrowRight, FastForward } from 'lucide-react'
import {
  FLIGHT_CHAPTERS,
  clamp01,
  getFlightChapterAt,
  sampleFlightTimeline,
  smoothstep,
} from '../engine/CinematicFlightTimeline'
import { SpatialFestivalCards } from './SpatialFestivalCards'
import { RollingBrandLogo } from './Navbar'
import { soundEngine } from '../engine/SoundEngine'
import { markProgrammaticScroll } from '../config/scrollCalibration'

import type { CrystalRevealStroke } from '../engine/AshboundEmberRelics'

gsap.registerPlugin(ScrollTrigger)

interface CinematicFlightStageProps {
  onProgress: (progress: number, inZone: boolean) => void
  onSkip: () => void
  onNavigate: (targetId: string) => void
  onJumpToY: (targetY: number) => void
  onRelicReveal?: (cardId: string, ratio: number, stroke?: CrystalRevealStroke) => void
}

function getIsCompactMode(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * MOKSHA X — Master 7-Chapter Scroll-Driven 3D Phoenix Flight Stage (Desktop + Mobile)
 *
 * Single deterministic GSAP ScrollTrigger pinned viewport synchronized with Lenis:
 * I. Particle Universe -> II. Phoenix Formation -> III. Awakening & Takeoff ->
 * IV–V. Multidimensional Orange, Amber & Gold Tunnel + 6 3D crystal.glb Relics ->
 * VI. Final Golden-White Light Approach -> VII. Seamless Website Reveal.
 */
export function CinematicFlightStage({
  onProgress,
  onSkip,
  onNavigate,
  onJumpToY,
  onRelicReveal,
}: CinematicFlightStageProps) {
  const [compactMode, setCompactMode] = useState<boolean>(getIsCompactMode)

  const sectionRef = useRef<HTMLElement | null>(null)
  const triggerRef = useRef<ScrollTrigger | null>(null)
  const flightTopBarRef = useRef<HTMLDivElement | null>(null)
  const flightRailRef = useRef<HTMLElement | null>(null)
  const awakeningTopRef = useRef<HTMLDivElement | null>(null)
  const awakeningBottomRef = useRef<HTMLDivElement | null>(null)
  const chapterCaptionRef = useRef<HTMLDivElement | null>(null)
  const chapterRomanRef = useRef<HTMLSpanElement | null>(null)
  const chapterTitleRef = useRef<HTMLSpanElement | null>(null)
  const chapterSubRef = useRef<HTMLSpanElement | null>(null)
  const finalLightVeilRef = useRef<HTMLDivElement | null>(null)
  const finalRevealRef = useRef<HTMLDivElement | null>(null)
  const progressBarRef = useRef<HTMLDivElement | null>(null)
  const mobileProgressBarRef = useRef<HTMLDivElement | null>(null)
  const railDotRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const onProgressRef = useRef(onProgress)
  const lastChapterIdRef = useRef<string>('particles')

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
      onProgressRef.current(1, false)
      return undefined
    }

    const sectionEl = sectionRef.current
    if (!sectionEl) return undefined

    const applyHudFrame = (p: number, isActive = true) => {
      const ch = getFlightChapterAt(p)

      // Smoothly retire flight top bar & right-edge chapter rail right before #hero handoff
      const chromeExitFade = isActive ? 1 - smoothstep(0.968, 0.996, p) : 0
      if (flightTopBarRef.current) {
        flightTopBarRef.current.style.opacity = chromeExitFade.toFixed(3)
        flightTopBarRef.current.style.visibility = chromeExitFade > 0.02 ? 'visible' : 'hidden'
      }
      if (flightRailRef.current) {
        flightRailRef.current.style.opacity = chromeExitFade.toFixed(3)
        flightRailRef.current.style.visibility = chromeExitFade > 0.02 ? 'visible' : 'hidden'
        flightRailRef.current.style.pointerEvents = chromeExitFade > 0.4 ? 'auto' : 'none'
      }

      // Chapter I — Particle Universe Opening (0.00 -> 0.125)
      const openOp = 1 - smoothstep(0.05, 0.13, p)
      if (awakeningTopRef.current) {
        awakeningTopRef.current.style.opacity = openOp.toFixed(3)
        awakeningTopRef.current.style.transform = `translate3d(0, ${(-smoothstep(0.04, 0.13, p) * 16).toFixed(1)}px, 0)`
      }
      if (awakeningBottomRef.current) {
        awakeningBottomRef.current.style.opacity = openOp.toFixed(3)
        awakeningBottomRef.current.style.transform = `translate3d(0, ${(smoothstep(0.04, 0.13, p) * 20).toFixed(1)}px, 0)`
      }

      // Chapters II..VI — Restrained Realm Whisper Caption (0.12 -> 0.91)
      if (chapterCaptionRef.current) {
        const capOp = smoothstep(0.115, 0.165, p) * (1 - smoothstep(0.885, 0.93, p))
        chapterCaptionRef.current.style.opacity = capOp.toFixed(3)
      }

      if (ch.id !== lastChapterIdRef.current) {
        lastChapterIdRef.current = ch.id
        if (chapterRomanRef.current) chapterRomanRef.current.textContent = ch.roman
        if (chapterTitleRef.current) chapterTitleRef.current.textContent = ch.label
        if (chapterSubRef.current) {
          chapterSubRef.current.textContent = ch.subtitle
        }
        for (const item of FLIGHT_CHAPTERS) {
          const btn = railDotRefs.current[item.id]
          if (!btn) continue
          const isCurrent = item.id === ch.id
          btn.setAttribute('aria-current', isCurrent ? 'step' : 'false')
          btn.dataset.active = isCurrent ? 'true' : 'false'
        }
      }

      // Phase 4 — Controlled Warm Champagne-White Atmospheric Transition Veil (synced to timeline!)
      // Brief intentional bloom peaking around p = 0.935 and parting smoothly across 0.94..0.978
      if (finalLightVeilRef.current) {
        const w = window.innerWidth
        const h = Math.max(window.innerHeight, 1)
        const tier = w < 768 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop'
        const sample = sampleFlightTimeline(p, tier, w / h)
        const veilOpacity = isActive ? sample.exitLightVeil : 0
        finalLightVeilRef.current.style.opacity = veilOpacity.toFixed(3)
        const veilScale = 0.88 + sample.finalLightProgress * 0.24
        finalLightVeilRef.current.style.transform = `scale(${veilScale.toFixed(3)})`
      }

      // Phase 5–6 — Ethereal Emergence Reveal (0.948 -> 0.994), fading gracefully right into #hero
      if (finalRevealRef.current) {
        const revIn = smoothstep(0.946, 0.974, p)
        const revOut = 1 - smoothstep(0.986, 0.996, p)
        const revOp = isActive ? revIn * revOut : 0
        finalRevealRef.current.style.opacity = revOp.toFixed(3)
        finalRevealRef.current.style.pointerEvents = revOp > 0.35 ? 'auto' : 'none'
        finalRevealRef.current.style.transform = `translate3d(0, ${((1 - revIn) * 18).toFixed(1)}px, 0)`
      }

      // Vertical (desktop) & horizontal (mobile) progress hairline fills
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleY(${clamp01(p).toFixed(4)})`
      }
      if (mobileProgressBarRef.current) {
        mobileProgressBarRef.current.style.transform = `scaleX(${clamp01(p).toFixed(4)})`
      }
    }

    if (window.scrollY < 80) {
      applyHudFrame(0, true)
      onProgressRef.current(0, true)
    }

    const computeScrollDistance = () => 4800

    let lastKnownProgress = window.scrollY < 80 ? 0 : -1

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
      onRefreshInit: (self) => {
        if (self.progress > 0.001) {
          lastKnownProgress = clamp01(self.progress)
        }
      },
      onRefresh: (self) => {
        if (lastKnownProgress > 0.001 && lastKnownProgress < 0.999 && Math.abs(self.progress - lastKnownProgress) > 0.02) {
          const targetY = self.start + (self.end - self.start) * lastKnownProgress
          window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior })
          self.update()
        }
        const p = clamp01(self.progress)
        const active = self.isActive && p < 0.996
        applyHudFrame(p, active)
        onProgressRef.current(p, active)
      },
      onEnter: (self) => {
        const p = clamp01(self.progress)
        lastKnownProgress = p
        applyHudFrame(p, true)
        onProgressRef.current(p, true)
      },
      onLeave: () => {
        lastKnownProgress = 1
        applyHudFrame(1, false)
        onProgressRef.current(1, false)
      },
      onEnterBack: (self) => {
        const p = clamp01(self.progress || 0.99)
        lastKnownProgress = p
        applyHudFrame(p, true)
        onProgressRef.current(p, true)
      },
      onLeaveBack: () => {
        lastKnownProgress = 0
        applyHudFrame(0, true)
        onProgressRef.current(0, true)
      },
      onUpdate: (self) => {
        const pastEnd = typeof window !== 'undefined' && window.scrollY > self.end + 4
        const p = pastEnd ? 1 : clamp01(self.progress)
        lastKnownProgress = p
        const active = !pastEnd && self.isActive && p < 0.996
        applyHudFrame(p, active)
        onProgressRef.current(p, active)
      },
    })
    triggerRef.current = st

    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.sort()
      ScrollTrigger.refresh()
      const p = clamp01(st.progress)
      const active = st.isActive && p < 0.996
      applyHudFrame(p, active)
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

  // Reduced-Motion Accessible Mode
  if (compactMode) {
    return (
      <section
        id="flight-journey"
        aria-label="MOKSHA X — The Awakening & Festival Showcase"
        className="relative z-10 w-full bg-[#080604]/94 border-b border-[#A98743]/28 pt-24 pb-12"
      >
        <div className="mx-auto max-w-xl px-5 text-center">
          <p className="type-meta text-[#E8C98D]">
            NIT Agartala · Tenth Edition
          </p>
          <h1 className="mt-3 type-major text-[#FFF0D6]">
            MOKSHA <span className="text-gold">X</span>
          </h1>
          <p className="mt-4 type-body text-[#D8C5A5]">
            Sweep across the crystals below to reveal the lineup.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('hero')}
              className="btn-primary-gold rounded-[3px] px-5 py-2.5 text-xs font-bold tracking-[0.04em] min-h-[44px] cursor-pointer"
            >
              <span>Enter Festival</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('arenas')}
              className="btn-secondary-editorial rounded-[3px] px-5 py-2.5 text-xs font-semibold tracking-[0.04em] min-h-[44px] cursor-pointer"
            >
              <span>Arenas</span>
            </button>
          </div>
        </div>

        <SpatialFestivalCards
          onNavigate={onNavigate}
          onRelicReveal={onRelicReveal}
          mode="mobile-stack"
        />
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
      {/* Phase 4 — Controlled Warm Champagne-White & Amber Atmospheric Transition Veil */}
      <div
        ref={finalLightVeilRef}
        aria-hidden="true"
        style={{
          opacity: 0,
          background:
            'radial-gradient(circle at 50% 48%, rgba(255, 240, 214, 0.95) 0%, rgba(232, 201, 141, 0.78) 34%, rgba(242, 163, 58, 0.44) 64%, rgba(217, 92, 24, 0.20) 86%, rgba(8, 6, 4, 0.0) 100%)',
        }}
        className="absolute inset-0 z-20 pointer-events-none will-change-transform"
      />

      {/* Mobile Subtle Top Progress Hairline (hidden on md+ where vertical chapter rail renders) */}
      <div
        aria-hidden="true"
        className="md:hidden absolute inset-x-0 top-0 z-40 h-[2px] bg-[#A98743]/20 pointer-events-none"
      >
        <div
          ref={mobileProgressBarRef}
          className="h-full w-full origin-left bg-gradient-to-r from-[#D95C18] via-[#F2A33A] to-[#FFC15A]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      {/* Top Bar: Minimal Brand Wordmark & Skip Journey Control */}
      <div
        ref={flightTopBarRef}
        className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-4 sm:px-10 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-7 transition-opacity duration-200"
      >
        <div className="pointer-events-auto inline-flex items-center">
          <RollingBrandLogo roman="X" />
        </div>

        <button
          type="button"
          onClick={() => {
            markProgrammaticScroll(1350)
            soundEngine.playUiCue('chapter')
            onSkip()
          }}
          className="pointer-events-auto inline-flex items-center gap-1.5 sm:gap-2 rounded-[3px] border border-[#A98743]/55 bg-[#080604]/86 px-3 sm:px-5 min-h-[44px] text-xs font-medium tracking-[0.04em] text-[#E8C98D] hover:border-[#FFC15A] hover:text-[#FFF0D6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          aria-label="Skip cinematic flight journey and go directly to the festival website"
        >
          <span>Skip Journey</span>
          <FastForward className="w-3.5 h-3.5 text-[#E8C98D] shrink-0" />
        </button>
      </div>

      {/* CHAPTER I — PARTICLE UNIVERSE OPENING (Top subtle edition tag) */}
      <div
        ref={awakeningTopRef}
        className="absolute inset-x-0 top-[4.75rem] sm:top-24 [@media(max-height:460px)]:top-14 z-20 flex flex-col items-center text-center px-4 sm:px-6 will-change-transform"
      >
        <p className="type-meta text-[#E8C98D]">
          NIT Agartala · Tenth Edition
        </p>
      </div>

      {/* CHAPTER I — PARTICLE UNIVERSE OPENING (Lower-center monumental identity keeping particle center clear) */}
      <div
        ref={awakeningBottomRef}
        className="absolute inset-x-0 bottom-6 sm:bottom-11 z-20 flex flex-col items-center text-center px-4 sm:px-6 pb-[env(safe-area-inset-bottom)] will-change-transform"
      >
        <h1 className="type-major text-[#FFF0D6]">
          MOKSHA <span className="text-gold">X</span>
        </h1>

        <div className="mt-4 sm:mt-5 flex flex-col items-center gap-1.5" aria-hidden="true">
          <span className="type-meta text-[#D8C5A5]">
            Scroll to begin
          </span>
          <span className="block w-px h-5 sm:h-6 bg-gradient-to-b from-[#E8C98D] to-transparent" />
          <ArrowDown className="w-3.5 h-3.5 text-[#E8C98D]" />
        </div>
      </div>

      {/* CHAPTERS II..VI — RESTRAINED REALM CAPTION WHISPER */}
      <div
        ref={chapterCaptionRef}
        style={{ opacity: 0 }}
        className="absolute inset-x-0 bottom-0 z-20 flex flex-col items-center text-center px-16 sm:px-10 pb-5 sm:pb-9 pt-14 sm:pt-20 pointer-events-none bg-gradient-to-t from-[#080604]/88 via-[#080604]/38 to-transparent"
      >
        <div className="inline-flex items-center gap-2.5 border-b border-[#A98743]/40 pb-1.5">
          <span
            ref={chapterRomanRef}
            className="type-meta text-[#E8C98D]"
          >
            II
          </span>
          <span
            ref={chapterTitleRef}
            className="type-subheading text-[#FFF0D6] [text-shadow:0_2px_18px_rgba(8,6,4,0.82)]"
          >
            Phoenix Formation
          </span>
        </div>
        <span
          ref={chapterSubRef}
          className="mt-1.5 type-meta text-[#D8C5A5] [text-shadow:0_2px_12px_rgba(8,6,4,0.9)]"
        />
      </div>

      {/* PHASE 5–6 — ETHEREAL EMERGENCE REVEAL INTO FINAL HERO */}
      <div
        ref={finalRevealRef}
        style={{ opacity: 0, pointerEvents: 'none' }}
        className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center text-center px-4 sm:px-6 pb-8 sm:pb-14 pt-16 sm:pt-20 will-change-transform bg-gradient-to-t from-[#080604]/78 via-[#080604]/34 to-transparent"
      >
        <p className="type-major text-[#FFF0D6]">
          MOKSHA <span className="text-gold">X</span>
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              markProgrammaticScroll(1300)
              soundEngine.playUiCue('chapter')
              onSkip()
            }}
            className="btn-primary-gold rounded-[3px] px-6 py-3 text-xs sm:text-sm font-semibold tracking-[0.03em] min-h-[44px] cursor-pointer"
          >
            <span>Enter Festival</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('arenas')}
            className="btn-secondary-editorial rounded-[3px] px-5 py-3 text-xs sm:text-sm font-medium tracking-[0.03em] min-h-[44px] cursor-pointer"
          >
            <span>Arenas</span>
          </button>
        </div>
      </div>

      {/* RIGHT-EDGE MINIMAL 7-CHAPTER FLIGHT NAVIGATION RAIL (Desktop/Tablet) */}
      <aside
        ref={flightRailRef}
        aria-label="Flight journey chapters"
        className="hidden md:flex fixed right-5 lg:right-8 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-2.5 pointer-events-auto transition-opacity duration-200"
      >
        <div className="relative flex flex-col items-end gap-2.5 pr-3.5">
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
              data-active={ch.id === 'particles' ? 'true' : 'false'}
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
