import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import { useMagneticMotion } from '../hooks/useInteractiveMotion'
import { soundEngine } from '../engine/SoundEngine'

interface HeroSectionProps {
  festival: FestivalConfigData
  onExploreClick: () => void
  onRegisterClick: () => void
}

const CYCLING_WORDS = ['Rises', 'Ignites', 'Awakens', 'Transcends']

export function HeroSection({ festival, onExploreClick, onRegisterClick }: HeroSectionProps) {
  const [wordIdx, setWordIdx] = useState(0)
  const magneticExplore = useMagneticMotion(6)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    const id = window.setInterval(() => {
      setWordIdx((prev) => (prev + 1) % CYCLING_WORDS.length)
    }, 3100)
    return () => window.clearInterval(id)
  }, [])

  return (
    <section
      id="hero"
      data-scene="hero"
      className="relative min-h-[100svh] flex flex-col justify-between pt-20 sm:pt-24 pb-7 sm:pb-10 px-5 sm:px-8 lg:px-14 safe-bottom"
    >
      {/* Subtle bottom legibility gradient on mobile/tablet where the Phoenix soars in the upper sky */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] min-[1100px]:hidden"
        style={{
          background:
            'linear-gradient(to top, rgba(7,9,18,0.94) 0%, rgba(7,9,18,0.64) 56%, transparent 100%)',
        }}
      />

      {/* Main Responsive Stage Composition — synchronized with sceneCompositions (>=1100px side-by-side, <1100px vertical) */}
      <div className="container-editorial flex-1 flex flex-col justify-end min-[1100px]:grid min-[1100px]:grid-cols-12 min-[1100px]:items-center gap-6 relative z-10">
        {/* Left desktop sky canvas reserved exclusively for the 3D Phoenix */}
        <div className="hidden min-[1100px]:block min-[1100px]:col-span-6 min-h-[440px]" />

        {/* Upper sky canvas for Mobile & Tablet where the Phoenix crowns the viewport */}
        <div className="h-[29svh] sm:h-[34svh] min-[1100px]:hidden shrink-0" />

        {/* Editorial Poster Typography Block */}
        <div className="min-[1100px]:col-span-6 flex flex-col items-center text-center min-[1100px]:items-end min-[1100px]:text-right pb-3 min-[1100px]:pb-0">
          <div className="inline-flex items-center gap-3 text-[10px] sm:text-[11px] tracking-[0.34em] uppercase text-[#FFB84A]/85 mb-3.5 sm:mb-4 hero-stagger">
            <span className="hidden min-[1100px]:inline-block w-8 h-px bg-[#A9784C]/65" aria-hidden="true" />
            <span>NIT Agartala · {festival.edition.subtitle}</span>
          </div>

          <h1 className="font-display text-[clamp(2.9rem,8.4vw,6.1rem)] font-bold leading-[0.98] tracking-[0.04em] text-[#F5EBDD] text-balance hero-stagger drop-shadow-[0_12px_36px_rgba(7,9,18,0.88)]">
            MOKSHA{' '}
            <span className="gold-text-gradient drop-shadow-[0_0_28px_rgba(255,96,41,0.34)]">
              {festival.edition.roman}
            </span>
          </h1>

          <p className="mt-4 sm:mt-5 font-serif-body italic text-[clamp(1.25rem,2.8vw,2rem)] leading-snug text-[#F5EBDD]/92 hero-stagger">
            A decade of culture.{' '}
            <span className="text-[#FFB84A] not-italic font-editorial text-[0.76em] tracking-[0.14em] uppercase block sm:inline mt-1 sm:mt-0">
              A New Era{' '}
              <span
                key={CYCLING_WORDS[wordIdx]}
                className="inline-block border-b border-[#FF6029]/65 pb-0.5"
              >
                {CYCLING_WORDS[wordIdx]}
              </span>
              .
            </span>
          </p>

          <p className="mt-4 sm:mt-5 max-w-[44ch] text-xs sm:text-sm lg:text-[15px] leading-[1.7] text-[#D5CAB9]/90 hero-stagger">
            Ten editions of live concerts, theatre, runway couture, literature, and midnight light
            at the National Institute of Technology Agartala. Scroll to witness the phoenix
            dissolve and the tenth chapter unfold.
          </p>

          {/* Clear Primary + Architectural Secondary Action Hierarchy */}
          <div className="mt-7 sm:mt-9 flex flex-wrap items-center justify-center min-[1100px]:justify-end gap-5 sm:gap-7 hero-stagger">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiCue('cta')
                onExploreClick()
              }}
              onMouseMove={magneticExplore.onMouseMove}
              onMouseLeave={magneticExplore.onMouseLeave}
              className="btn-primary-gold rounded-full px-6 sm:px-7 py-3.5 text-[11px] sm:text-xs font-medium tracking-[0.2em] uppercase min-h-[48px] cursor-pointer whitespace-nowrap will-change-transform"
            >
              <span>Enter the Decade</span>
              <ArrowDown className="w-4 h-4 text-[#FFB84A]" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiCue('cta')
                onRegisterClick()
              }}
              className="link-editorial py-2.5 text-[11px] sm:text-xs font-medium tracking-[0.22em] uppercase min-h-[44px] cursor-pointer whitespace-nowrap"
            >
              <span>Moksha X Passes</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#FFB84A]" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Architectural Metadata Rail */}
      <div className="mt-6 min-[1100px]:mt-10 container-editorial flex items-center justify-between gap-4 text-[10px] tracking-[0.28em] uppercase text-[#8b91a6] relative z-10 border-t border-white/10 pt-4">
        <span className="whitespace-nowrap">
          <span className="font-editorial text-amber-300/85 mr-2">I</span>
          The Phoenix Rises
        </span>
        <span className="hidden md:inline text-[#8b91a6]/80">
          Gymkhana · Board of Cultural Committee · NIT Agartala
        </span>
        <span className="hidden sm:inline-flex items-center gap-2 whitespace-nowrap text-amber-200/75">
          <span>Scroll to Explore</span>
          <span className="w-4 h-px bg-amber-300/45" aria-hidden="true" />
        </span>
      </div>
    </section>
  )
}
