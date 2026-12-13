import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDown, FastForward } from 'lucide-react'
import { soundEngine } from '../engine/SoundEngine'
import {
  INTRO_STAGE_LABELS,
  SCROLL_MEDIA_QUERIES,
  computeIntroScrollConfig,
  createScrollTriggerSnapConfig,
  markProgrammaticScroll,
} from '../config/scrollCalibration'

gsap.registerPlugin(ScrollTrigger)

interface CinematicPhoenixIntroProps {
  onProgress: (progress: number, inZone: boolean) => void
  onSkip: () => void
  brandRoman?: string
  tagline?: string
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 0.0001))
  return t * t * (3 - 2 * t)
}

/**
 * Scroll-Controlled 6-Scene Cinematic Phoenix Opening Sequence.
 *
 * Uses responsive `gsap.matchMedia()` + a single labeled GSAP Timeline pinned via ScrollTrigger:
 * - 7 canonical timeline labels (`cosmic-origin`, `particle-formation`, `phoenix-assembled`,
 *   `phoenix-awakening`, `camera-approach`, `entering-phoenix`, `website-reveal`)
 * - Dynamically calculated viewport-proportional scroll distance for Desktop, Tablet, and Mobile
 * - Directional, velocity-aware, single-stage-safe GSAP snapping that never fights touch scrolling
 *   and is immediately interruptible when the visitor resumes scrolling
 * - Smooth bidirectional forward/reverse scrubbing with zero React re-renders during scroll
 * - Automatic bypass when `prefers-reduced-motion: reduce` is active
 */
export function CinematicPhoenixIntro({
  onProgress,
  onSkip,
  brandRoman = 'X',
  tagline = 'A Decade of Culture',
}: CinematicPhoenixIntroProps) {
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )

  const sectionRef = useRef<HTMLElement | null>(null)
  const brandRef = useRef<HTMLDivElement | null>(null)
  const cueRef = useRef<HTMLDivElement | null>(null)
  const stage2Ref = useRef<HTMLDivElement | null>(null)
  const stage3Ref = useRef<HTMLDivElement | null>(null)
  const stage5Ref = useRef<HTMLDivElement | null>(null)
  const skipBtnRef = useRef<HTMLButtonElement | null>(null)
  const onProgressRef = useRef(onProgress)

  useEffect(() => {
    onProgressRef.current = onProgress
  }, [onProgress])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReducedMotion(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  useEffect(() => {
    if (reducedMotion) {
      onProgressRef.current(1, false)
      return undefined
    }

    const sectionEl = sectionRef.current
    if (!sectionEl) return undefined

    const applyVisualCues = (p: number) => {
      // Stage 1 (0.00): the opening wordmark is the only thing on screen, then it
      // dissolves into the particle field so the Phoenix owns the frame.
      if (brandRef.current) {
        const brandOpacity = 1.0 - smoothstep(0.035, 0.145, p)
        brandRef.current.style.opacity = brandOpacity.toFixed(3)
        brandRef.current.style.transform = `translate3d(0, ${(-smoothstep(0.035, 0.145, p) * 26).toFixed(1)}px, 0)`
      }

      // Label 1 (0.00): "SCROLL TO ENTER / THE REBIRTH BEGINS" fades out cleanly into assembly
      if (cueRef.current) {
        const cueOpacity = 1.0 - smoothstep(0.05, 0.16, p)
        const cueY = -smoothstep(0.05, 0.16, p) * 18
        cueRef.current.style.opacity = cueOpacity.toFixed(3)
        cueRef.current.style.transform = `translate3d(0, ${cueY.toFixed(1)}px, 0)`
      }

      // Label 2 (0.24): Particle Formation caption peaks cleanly at the 0.24 snap stop
      if (stage2Ref.current) {
        const op = smoothstep(0.14, 0.21, p) * (1.0 - smoothstep(0.32, 0.39, p))
        stage2Ref.current.style.opacity = op.toFixed(3)
        stage2Ref.current.style.transform = `translate3d(0, ${((1 - op) * 10).toFixed(1)}px, 0)`
      }

      // Label 4 (0.56): Phoenix Awakening caption peaks cleanly at the 0.56 snap stop
      if (stage3Ref.current) {
        const op = smoothstep(0.47, 0.53, p) * (1.0 - smoothstep(0.61, 0.68, p))
        stage3Ref.current.style.opacity = op.toFixed(3)
        stage3Ref.current.style.transform = `translate3d(0, ${((1 - op) * 10).toFixed(1)}px, 0)`
      }

      // Label 6 (0.85): Entering the Phoenix caption peaks cleanly at the 0.85 aperture snap stop
      if (stage5Ref.current) {
        const op = smoothstep(0.76, 0.82, p) * (1.0 - smoothstep(0.89, 0.95, p))
        stage5Ref.current.style.opacity = op.toFixed(3)
        stage5Ref.current.style.transform = `translate3d(0, ${((1 - op) * 10).toFixed(1)}px, 0)`
      }

      // Skip Intro stays accessible across all cosmic stages, then fades out cleanly on Hero reveal
      if (skipBtnRef.current) {
        const skipOp = 1.0 - smoothstep(0.88, 0.96, p)
        skipBtnRef.current.style.opacity = skipOp.toFixed(3)
        skipBtnRef.current.style.pointerEvents = skipOp > 0.08 ? 'auto' : 'none'
      }
    }

    // Initialize directly at Scene 1 when at the top of the page
    if (window.scrollY < 40) {
      onProgressRef.current(0, true)
      applyVisualCues(0)
    }

    const mm = gsap.matchMedia()

    const mountResponsiveIntro = () => {
      const cfg = computeIntroScrollConfig(
        window.innerWidth,
        window.innerHeight,
        sectionEl.offsetHeight
      )

      // Normalized 1.0s timeline carrying all 7 canonical stage labels so GSAP ScrollTrigger
      // owns the timeline progression and label positions stay exact across resizes.
      const progressProxy = { value: 0 }
      const tl = gsap.timeline({ defaults: { ease: 'none' } })
      tl.to(progressProxy, { value: 1, duration: 1, ease: 'none' }, 0)
      for (const stage of INTRO_STAGE_LABELS) {
        tl.addLabel(stage.id, stage.progress)
      }

      const getLabelSnapPoints = (): number[] => {
        const dur = Math.max(tl.duration(), 0.001)
        return Object.values(tl.labels)
          .map((t) => clamp01(t / dur))
          .sort((a, b) => a - b)
      }

      const st = ScrollTrigger.create({
        id: 'phoenix-cinematic-intro',
        trigger: sectionEl,
        animation: tl,
        start: 'top top',
        end: () => {
          const live = computeIntroScrollConfig(
            window.innerWidth,
            window.innerHeight,
            sectionEl.offsetHeight
          )
          return `+=${live.scrollDistancePx}`
        },
        pin: true,
        pinSpacing: true,
        scrub: cfg.scrub,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        snap: createScrollTriggerSnapConfig(getLabelSnapPoints, cfg.snap),
        onEnter: () => {
          onProgressRef.current(0, true)
        },
        onLeave: () => {
          applyVisualCues(1)
          onProgressRef.current(1, false)
        },
        onEnterBack: () => {
          onProgressRef.current(0.98, true)
        },
        onLeaveBack: () => {
          applyVisualCues(0)
          onProgressRef.current(0, true)
        },
        onUpdate: (self) => {
          const p = clamp01(self.progress)
          applyVisualCues(p)
          onProgressRef.current(p, self.isActive || p < 0.995)
        },
        onRefresh: (self) => {
          const p = clamp01(self.progress)
          applyVisualCues(p)
          onProgressRef.current(p, self.isActive || p < 0.995)
        },
      })

      // Sync initial state cleanly after ScrollTrigger calculates pin spacer geometry
      const rafId = window.requestAnimationFrame(() => {
        ScrollTrigger.sort()
        ScrollTrigger.refresh()
        const p = clamp01(st.progress)
        const active = st.isActive || p < 0.995
        applyVisualCues(p)
        onProgressRef.current(p, active)
      })

      return () => {
        window.cancelAnimationFrame(rafId)
        st.kill()
        tl.kill()
      }
    }

    mm.add(SCROLL_MEDIA_QUERIES.desktop, mountResponsiveIntro)
    mm.add(SCROLL_MEDIA_QUERIES.tablet, mountResponsiveIntro)
    mm.add(SCROLL_MEDIA_QUERIES.mobile, mountResponsiveIntro)
    mm.add(SCROLL_MEDIA_QUERIES.reducedMotion, () => {
      onProgressRef.current(1, false)
    })

    return () => {
      mm.revert()
      onProgressRef.current(1, false)
    }
  }, [reducedMotion])

  if (reducedMotion) {
    return null
  }

  return (
    <section
      ref={sectionRef}
      id="phoenix-intro"
      aria-label="MOKSHA X Cinematic Phoenix Introduction"
      className="relative h-[100svh] w-full overflow-hidden select-none pointer-events-none"
    >
      {/* Stage 1 — The Void. Editorial branding is the only structure in the frame,
          then it dissolves so the particles can carry the composition. */}
      <div
        ref={brandRef}
        className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center will-change-transform"
      >
        <h1
          className="type-hero text-[#FFF0D6] whitespace-nowrap"
          style={{
            textShadow: '0 6px 44px rgba(8, 6, 4, 0.92), 0 0 26px rgba(232, 201, 141, 0.14)',
          }}
        >
          MOKSHA <span className="text-gold">{brandRoman}</span>
        </h1>

        <p className="mt-3 sm:mt-4 font-body text-[10px] sm:text-xs uppercase tracking-[0.34em] text-[#D8C5A5]/90">
          {tagline}
        </p>

        <span
          aria-hidden="true"
          className="mt-6 block h-px w-16 bg-gradient-to-r from-transparent via-[#B68D45] to-transparent"
        />
      </div>

      {/* Visible, accessible Skip Intro button */}
      <button
        ref={skipBtnRef}
        type="button"
        onClick={() => {
          markProgrammaticScroll(1350)
          soundEngine.playUiCue('chapter')
          onSkip()
        }}
        className="moksha-btn-secondary pointer-events-auto absolute top-4 right-4 sm:top-6 sm:right-10 z-[60] h-8 px-3.5 text-[11px] tracking-[0.06em] whitespace-nowrap shrink-0 will-change-transform"
        aria-label="Skip cinematic introduction and enter MOKSHA X"
      >
        <span>Skip Intro</span>
        <FastForward className="w-3.5 h-3.5 text-[#FFC15A] shrink-0" />
      </button>

      {/* Stage 1 — Initial Cosmic Cue ("SCROLL TO ENTER" / "THE REBIRTH BEGINS") */}
      <div
        ref={cueRef}
        className="absolute inset-x-0 bottom-10 sm:bottom-14 z-20 flex flex-col items-center text-center px-6 will-change-transform"
      >
        <p className="font-display text-lg sm:text-xl font-semibold tracking-[0.22em] uppercase text-[#E4CC96]">
          SCROLL TO ENTER
        </p>
        <p className="mt-2 type-meta text-[#B68D45]">
          THE REBIRTH BEGINS
        </p>
        <div className="mt-5 flex flex-col items-center gap-2" aria-hidden="true">
          <span className="block w-px h-9 bg-gradient-to-b from-[#B68D45] to-transparent" />
          <ArrowDown className="w-3.5 h-3.5 text-[#B68D45]" />
        </div>
      </div>

      {/* Stage 2 — Subtle Particle Formation Caption */}
      <div
        ref={stage2Ref}
        style={{ opacity: 0 }}
        className="absolute inset-x-0 bottom-11 sm:bottom-14 z-20 flex flex-col items-center text-center px-6 will-change-transform"
      >
        <p className="font-display text-lg sm:text-xl font-semibold tracking-[0.16em] uppercase text-[#E4CC96] drop-shadow-[0_4px_18px_rgba(8,7,6,0.92)]">
          From Cosmic Ash, Form Emerges
        </p>
      </div>

      {/* Stage 4 — Subtle Phoenix Awakening Caption */}
      <div
        ref={stage3Ref}
        style={{ opacity: 0 }}
        className="absolute inset-x-0 bottom-11 sm:bottom-14 z-20 flex flex-col items-center text-center px-6 will-change-transform"
      >
        <p className="font-display text-lg sm:text-xl font-semibold tracking-[0.16em] uppercase text-[#B68D45] drop-shadow-[0_4px_18px_rgba(8,7,6,0.92)]">
          The Tenth Flame Awakens
        </p>
      </div>

      {/* Stage 6 — Subtle Entering the Phoenix Caption */}
      <div
        ref={stage5Ref}
        style={{ opacity: 0 }}
        className="absolute inset-x-0 bottom-11 sm:bottom-14 z-20 flex flex-col items-center text-center px-6 will-change-transform"
      >
        <p className="font-display text-lg sm:text-xl font-semibold tracking-[0.18em] uppercase text-[#E4CC96] drop-shadow-[0_4px_20px_rgba(8,7,6,0.95)]">
          Enter the Phoenix
        </p>
      </div>
    </section>
  )
}
