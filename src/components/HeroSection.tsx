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
      {/* Subtle Deep Obsidian bottom legibility gradient on mobile/tablet */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] min-[1100px]:hidden"
        style={{
          background:
            'linear-gradient(to top, rgba(8, 6, 4, 0.96) 0%, rgba(8, 6, 4, 0.74) 56%, transparent 100%)',
        }}
      />

      {/* Restrained right-side Deep Obsidian legibility veil on desktop so typography stays crisp beside the soaring Phoenix */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden min-[1100px]:block absolute inset-y-0 right-0 w-[52%]"
        style={{
          background:
            'linear-gradient(to left, rgba(8, 6, 4, 0.86) 0%, rgba(8, 6, 4, 0.48) 62%, transparent 100%)',
        }}
      />

      {/* Main Responsive Stage Composition — synchronized with 3D Phoenix framing */}
      <div className="container-editorial flex-1 flex flex-col justify-end min-[1100px]:grid min-[1100px]:grid-cols-12 min-[1100px]:items-center gap-6 relative z-10 xl:pr-16">
        {/* Left desktop sky canvas reserved exclusively for the 3D Phoenix */}
        <div className="hidden min-[1100px]:block min-[1100px]:col-span-5 min-h-[440px]" />

        {/* Upper sky canvas for Mobile & Tablet */}
        <div className="h-[24svh] sm:h-[34svh] min-[1100px]:hidden shrink-0" />

        {/* Royal Display Typography Block — Cinzel Display + Manrope UI */}
        <div className="min-[1100px]:col-span-7 flex flex-col items-center text-center min-[1100px]:items-end min-[1100px]:text-right pb-3 min-[1100px]:pb-0">
          <p className="type-meta text-[#D8C5A5] mb-5 hero-stagger">
            NIT Agartala · <span className="text-[#E8C98D]">{festival.edition.subtitle}</span>
          </p>

          <h1 className="type-hero text-[#FFF0D6] whitespace-nowrap hero-stagger">
            MOKSHA <span className="text-gold">{festival.edition.roman}</span>
          </h1>

          <p className="mt-5 sm:mt-6 type-subheading text-[#FFF0D6] max-w-[28ch] hero-stagger">
            A decade of culture. A new era <span className="text-gold">rises.</span>
          </p>

          {/* Primary Action + Secondary Link */}
          <div className="mt-9 sm:mt-11 flex flex-wrap items-center justify-center min-[1100px]:justify-end gap-5 sm:gap-7 hero-stagger">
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
              <span>Passes</span>
              <ArrowUpRight className="w-4 h-4 text-[#E8C98D]" />
            </button>
          </div>
        </div>
      </div>

      {/* Quiet Editorial Bottom Rail — clear of AudioControl & ChapterRail */}
      <div className="mt-6 min-[1100px]:mt-10 container-editorial flex items-center justify-center sm:justify-between gap-4 type-meta text-[#D8C5A5]/80 relative z-10 border-t border-[#A98743]/32 pt-4 pl-14 pr-2 sm:pl-36 sm:pr-0 xl:pr-16">
        <span className="whitespace-nowrap truncate">
          Gymkhana · Board of Cultural Committee
        </span>
      </div>
    </section>
  )
}
