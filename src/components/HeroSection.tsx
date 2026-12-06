import { ArrowDown, ArrowUpRight } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import { soundEngine } from '../engine/SoundEngine'

interface HeroSectionProps {
  festival: FestivalConfigData
  onExploreClick: () => void
  onRegisterClick: () => void
}

export function HeroSection({ festival, onExploreClick, onRegisterClick }: HeroSectionProps) {
  return (
    <section
      id="hero"
      data-scene="hero"
      className="relative min-h-[100svh] flex flex-col justify-between pt-20 sm:pt-24 pb-20 sm:pb-10 px-5 sm:px-8 lg:px-14 safe-bottom"
    >
      {/* Subtle Obsidian Black bottom legibility gradient on mobile/tablet */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] min-[1100px]:hidden"
        style={{
          background:
            'linear-gradient(to top, rgba(8,7,6,0.96) 0%, rgba(8,7,6,0.74) 56%, transparent 100%)',
        }}
      />

      {/* Restrained right-side Obsidian legibility veil on desktop so typography stays crisp beside the soaring Phoenix */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden min-[1100px]:block absolute inset-y-0 right-0 w-[52%]"
        style={{
          background:
            'linear-gradient(to left, rgba(8,7,6,0.84) 0%, rgba(8,7,6,0.46) 62%, transparent 100%)',
        }}
      />

      {/* Main Responsive Stage Composition — synchronized with 3D Phoenix framing */}
      <div className="container-editorial flex-1 flex flex-col justify-end min-[1100px]:grid min-[1100px]:grid-cols-12 min-[1100px]:items-center gap-6 relative z-10 xl:pr-16">
        {/* Left desktop sky canvas reserved exclusively for the 3D Phoenix */}
        <div className="hidden min-[1100px]:block min-[1100px]:col-span-6 min-h-[440px]" />

        {/* Upper sky canvas for Mobile & Tablet */}
        <div className="h-[28svh] sm:h-[34svh] min-[1100px]:hidden shrink-0" />

        {/* Editorial Poster Typography Block — Cormorant Garamond Display + Manrope Body + IBM Plex Mono Meta */}
        <div className="min-[1100px]:col-span-6 flex flex-col items-center text-center min-[1100px]:items-end min-[1100px]:text-right pb-3 min-[1100px]:pb-0">
          <p className="type-meta text-[#BEB08F] mb-4 hero-stagger">
            NIT Agartala · <span className="text-[#B68D45]">{festival.edition.subtitle}</span>
          </p>

          <h1 className="type-hero text-[#E4CC96] whitespace-nowrap hero-stagger">
            MOKSHA{' '}
            <span className="gold-foil-text font-bold">
              {festival.edition.roman}
            </span>
          </h1>

          <p className="mt-4 sm:mt-5 font-display text-[clamp(1.35rem,2.45vw,2.1rem)] font-medium leading-snug tracking-[0.005em] text-[#E4CC96] hero-stagger">
            A decade of culture. A new era{' '}
            <span className="italic font-semibold text-[#B68D45]">rises.</span>
          </p>

          <p className="mt-4 max-w-[40ch] type-body text-[#BEB08F] hero-stagger">
            Ten editions of live concerts, theatre, couture, and midnight light at the National
            Institute of Technology Agartala.
          </p>

          {/* Primary Antique Gold CTA + Champagne Gold Editorial Link */}
          <div className="mt-8 sm:mt-10 flex flex-wrap items-center justify-center min-[1100px]:justify-end gap-5 sm:gap-7 hero-stagger">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiCue('cta')
                onExploreClick()
              }}
              className="btn-primary-gold rounded-[3px] px-6 sm:px-7 py-3.5 text-sm font-bold tracking-[0.02em] min-h-[48px] cursor-pointer whitespace-nowrap"
            >
              <span>Enter the Decade</span>
              <ArrowDown className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiCue('cta')
                onRegisterClick()
              }}
              className="link-editorial py-2 text-sm font-semibold tracking-[0.01em] min-h-[44px] cursor-pointer whitespace-nowrap"
            >
              <span>Moksha X Passes</span>
              <ArrowUpRight className="w-4 h-4 text-[#B68D45]" />
            </button>
          </div>
        </div>
      </div>

      {/* Quiet Editorial Bottom Rail — Muted Bronze hairline clear of AudioControl & ChapterRail */}
      <div className="mt-6 min-[1100px]:mt-10 container-editorial flex items-center justify-center sm:justify-between gap-4 type-meta text-[#9A8C70] relative z-10 border-t border-[#80643B]/32 pt-4 sm:pl-36 xl:pr-16">
        <span className="whitespace-nowrap truncate">
          Gymkhana · Board of Cultural Committee
        </span>
        <span className="hidden sm:inline text-[#BEB08F] whitespace-nowrap">
          Scroll to explore
        </span>
      </div>
    </section>
  )
}
