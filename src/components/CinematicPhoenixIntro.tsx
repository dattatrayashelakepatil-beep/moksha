import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDown, FastForward } from 'lucide-react'
import { soundEngine } from '../engine/SoundEngine'

gsap.registerPlugin(ScrollTrigger)

interface CinematicPhoenixIntroProps {
  onProgress: (progress: number, inZone: boolean) => void
  onSkip: () => void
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
 * Uses a single pinned GSAP ScrollTrigger synced to Lenis smooth scrolling so:
 * - Forward scroll advances Distant Cosmos -> Particle Assembly -> Awakening -> Approach -> Wing Passage -> Hero Reveal
 * - Reverse scroll rewinds every stage smoothly without scroll hijacking or jumps
 * - Zero React re-renders during scroll (all DOM cue transitions run imperatively on compositor properties)
 * - Respects `prefers-reduced-motion` by bypassing directly to the homepage hero
 */
export function CinematicPhoenixIntro({ onProgress, onSkip }: CinematicPhoenixIntroProps) {
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )

  const sectionRef = useRef<HTMLElement | null>(null)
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
      // Scene 1: "SCROLL TO ENTER / THE REBIRTH BEGINS" fades out cleanly once assembly begins
      if (cueRef.current) {
        const cueOpacity = 1.0 - smoothstep(0.06, 0.2, p)
        const cueY = -smoothstep(0.06, 0.2, p) * 18
        cueRef.current.style.opacity = cueOpacity.toFixed(3)
        cueRef.current.style.transform = `translate3d(0, ${cueY.toFixed(1)}px, 0)`
      }

      // Scene 2 whisper: Particle Assembly (0.18 -> 0.40)
      if (stage2Ref.current) {
        const op = smoothstep(0.16, 0.24, p) * (1.0 - smoothstep(0.36, 0.44, p))
        stage2Ref.current.style.opacity = op.toFixed(3)
        stage2Ref.current.style.transform = `translate3d(0, ${((1 - op) * 10).toFixed(1)}px, 0)`
      }

      // Scene 3 whisper: Awakening (0.43 -> 0.62)
      if (stage3Ref.current) {
        const op = smoothstep(0.43, 0.5, p) * (1.0 - smoothstep(0.58, 0.65, p))
        stage3Ref.current.style.opacity = op.toFixed(3)
        stage3Ref.current.style.transform = `translate3d(0, ${((1 - op) * 10).toFixed(1)}px, 0)`
      }

      // Scene 5 whisper: Enter the Phoenix (0.68 -> 0.84)
      if (stage5Ref.current) {
        const op = smoothstep(0.66, 0.73, p) * (1.0 - smoothstep(0.8, 0.87, p))
        stage5Ref.current.style.opacity = op.toFixed(3)
        stage5Ref.current.style.transform = `translate3d(0, ${((1 - op) * 10).toFixed(1)}px, 0)`
      }

      // Skip Intro control stays accessible through Scenes 1..5, then fades out cleanly on Hero reveal
      if (skipBtnRef.current) {
        const skipOp = 1.0 - smoothstep(0.86, 0.95, p)
        skipBtnRef.current.style.opacity = skipOp.toFixed(3)
        skipBtnRef.current.style.pointerEvents = skipOp > 0.08 ? 'auto' : 'none'
      }
    }

    // Initialize directly at Scene 1 when at the top of the page
    const atTop = window.scrollY < 40
    if (atTop) {
      onProgressRef.current(0, true)
      applyVisualCues(0)
    }

    const st = ScrollTrigger.create({
      id: 'phoenix-cinematic-intro',
      trigger: sectionEl,
      start: 'top top',
      end: () => {
        const w = window.innerWidth
        if (w < 640) return '+=2100'
        if (w < 1024) return '+=2700'
        return '+=3400'
      },
      pin: true,
      pinSpacing: true,
      scrub: 0.6,
      anticipatePin: 1,
      invalidateOnRefresh: true,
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
    })

    // Sync initial state cleanly after refresh in case visitor loaded mid-page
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
      {/* Subtle top-left crest wordmark during deep cosmic entry (fades naturally into Navbar on reveal) */}
      <div className="absolute top-5 left-5 sm:top-7 sm:left-10 z-20 flex items-center gap-3">
        <span className="font-display text-xs sm:text-sm tracking-[0.26em] text-[#F5EBDD]/85 whitespace-nowrap">
          MOKSHA <span className="text-[#FFB84A]">X</span>
        </span>
        <span className="hidden sm:inline text-[10px] tracking-[0.28em] uppercase text-[#c9c5bc]/60 whitespace-nowrap">
          · NIT Agartala
        </span>
      </div>

      {/* Visible, accessible Skip Intro button */}
      <button
        ref={skipBtnRef}
        type="button"
        onClick={() => {
          soundEngine.playUiCue('chapter')
          onSkip()
        }}
        className="pointer-events-auto absolute top-4 right-4 sm:top-6 sm:right-10 z-30 inline-flex items-center gap-2 rounded-full border border-[#FFB84A]/32 bg-[#070912]/72 backdrop-blur-md px-4 sm:px-5 min-h-[44px] text-[11px] tracking-[0.2em] uppercase text-[#F5EBDD]/90 hover:text-[#fff3cf] hover:border-[#FFB84A]/75 transition-colors cursor-pointer whitespace-nowrap shrink-0 will-change-transform"
        aria-label="Skip cinematic introduction and enter MOKSHA X"
      >
        <span>Skip Intro</span>
        <FastForward className="w-3.5 h-3.5 text-[#FFB84A] shrink-0" />
      </button>

      {/* Scene 1 — Initial Cosmic Cue ("SCROLL TO ENTER" / "THE REBIRTH BEGINS") */}
      <div
        ref={cueRef}
        className="absolute inset-x-0 bottom-10 sm:bottom-14 z-20 flex flex-col items-center text-center px-6 will-change-transform"
      >
        <p className="font-editorial text-[clamp(0.8rem,1.4vw,1rem)] tracking-[0.42em] uppercase text-[#F5EBDD] drop-shadow-[0_4px_20px_rgba(7,9,18,0.9)]">
          SCROLL TO ENTER
        </p>
        <p className="mt-2 font-serif-body italic text-[clamp(1.05rem,2vw,1.35rem)] tracking-[0.12em] text-[#FFB84A]/92 drop-shadow-[0_4px_20px_rgba(7,9,18,0.9)]">
          THE REBIRTH BEGINS
        </p>
        <div className="mt-5 flex flex-col items-center gap-2" aria-hidden="true">
          <span className="block w-px h-10 bg-gradient-to-b from-[#FFB84A]/80 via-[#FF6029]/45 to-transparent" />
          <ArrowDown className="w-3.5 h-3.5 text-[#FFB84A]/80 animate-bounce" />
        </div>
      </div>

      {/* Scene 2 — Subtle Assembly Caption */}
      <div
        ref={stage2Ref}
        style={{ opacity: 0 }}
        className="absolute inset-x-0 bottom-11 sm:bottom-14 z-20 flex flex-col items-center text-center px-6 will-change-transform"
      >
        <p className="font-editorial text-xs sm:text-sm tracking-[0.36em] uppercase text-[#F5EBDD]/88 drop-shadow-[0_4px_18px_rgba(7,9,18,0.92)]">
          From Cosmic Ash, Form Emerges
        </p>
      </div>

      {/* Scene 3 — Subtle Awakening Caption */}
      <div
        ref={stage3Ref}
        style={{ opacity: 0 }}
        className="absolute inset-x-0 bottom-11 sm:bottom-14 z-20 flex flex-col items-center text-center px-6 will-change-transform"
      >
        <p className="font-editorial text-xs sm:text-sm tracking-[0.36em] uppercase text-[#FFB84A]/95 drop-shadow-[0_4px_18px_rgba(7,9,18,0.92)]">
          The Tenth Flame Awakens
        </p>
      </div>

      {/* Scene 5 — Subtle Entry Caption */}
      <div
        ref={stage5Ref}
        style={{ opacity: 0 }}
        className="absolute inset-x-0 bottom-11 sm:bottom-14 z-20 flex flex-col items-center text-center px-6 will-change-transform"
      >
        <p className="font-editorial text-xs sm:text-sm tracking-[0.38em] uppercase text-[#fff3cf] drop-shadow-[0_4px_24px_rgba(255,96,41,0.55)]">
          Enter the Phoenix
        </p>
      </div>
    </section>
  )
}
