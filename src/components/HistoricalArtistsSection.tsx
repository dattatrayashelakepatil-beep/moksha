import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { HISTORICAL_ARTISTS } from '../config/historicalArtistsData'
import { SectionHeading } from './ui/SectionPrimitives'

export function HistoricalArtistsSection() {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
  const touchStartX = useRef<number | null>(null)

  const total = HISTORICAL_ARTISTS.length

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const scrollToSlide = useCallback((index: number) => {
    const wrapped = ((index % total) + total) % total
    setActiveIndex(wrapped)
    const container = trackRef.current
    if (!container) return
    const card = container.children[wrapped] as HTMLElement | undefined
    if (card) {
      container.scrollTo({
        left: card.offsetLeft - container.offsetLeft,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      })
    }
  }, [total, prefersReducedMotion])

  // Gentle auto-advance on desktop when not paused and reduced motion is off
  useEffect(() => {
    if (paused || prefersReducedMotion) return undefined
    const timer = window.setInterval(() => {
      scrollToSlide(activeIndex + 1)
    }, 4200)
    return () => window.clearInterval(timer)
  }, [activeIndex, paused, prefersReducedMotion, scrollToSlide])

  return (
    <section
      id="artists"
      data-scene="legacy"
      aria-labelledby="artists-heading"
      className="relative py-20 sm:py-28 px-5 sm:px-8 lg:px-14 xl:px-24 bg-[#080604] border-t border-[#A98743]/16 overflow-hidden"
    >
      <div className="container-editorial">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 sm:mb-12">
          <SectionHeading
            id="artists-heading"
            kicker="05 · Past Performers Archive (2012–2025)"
            title={
              <>
                Artists Who Have <span className="text-gold">Visited MOKSHA</span>
              </>
            }
            subtitle="Nine confirmed performers from MOKSHA’s past editions (2012–2025). These are historical festival appearances and not an announcement for the upcoming MOKSHA X lineup."
          />

          {/* Accessible Carousel Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Resume artist slideshow' : 'Pause artist slideshow'}
              className="moksha-btn-icon w-11 h-11 min-w-[44px] min-h-[44px] rounded-sm"
            >
              {paused ? (
                <Play className="w-4 h-4 text-[#E8C98D]" aria-hidden="true" />
              ) : (
                <Pause className="w-4 h-4 text-[#E8C98D]" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => scrollToSlide(activeIndex - 1)}
              aria-label="Previous historical artist"
              className="moksha-btn-icon w-11 h-11 min-w-[44px] min-h-[44px] rounded-sm"
            >
              <ChevronLeft className="w-4 h-4 text-[#E8C98D]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollToSlide(activeIndex + 1)}
              aria-label="Next historical artist"
              className="moksha-btn-icon w-11 h-11 min-w-[44px] min-h-[44px] rounded-sm"
            >
              <ChevronRight className="w-4 h-4 text-[#E8C98D]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Horizontal Interactive Slideshow */}
        <div
          ref={trackRef}
          role="region"
          aria-roledescription="carousel"
          aria-label="Historical MOKSHA performers"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
            const delta = touchStartX.current - endX
            touchStartX.current = null
            if (Math.abs(delta) > 40) {
              scrollToSlide(delta > 0 ? activeIndex + 1 : activeIndex - 1)
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault()
              scrollToSlide(activeIndex + 1)
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault()
              scrollToSlide(activeIndex - 1)
            }
          }}
          tabIndex={0}
          className="flex gap-5 sm:gap-6 overflow-x-auto snap-x snap-mandatory pb-4 scrollbar-none focus:outline-none"
          style={{ scrollbarWidth: 'none' }}
        >
          {HISTORICAL_ARTISTS.map((artist, idx) => {
            const isCurrent = idx === activeIndex
            return (
              <article
                key={artist.id}
                className={`snap-start shrink-0 w-[76vw] sm:w-[270px] lg:w-[290px] editorial-surface rounded-sm p-5 flex flex-col items-center text-center transition-all duration-300 ${
                  isCurrent ? 'border-[#E8C98D]/65' : 'border-[#A98743]/25'
                }`}
              >
                <span className="type-meta text-[#E8C98D]/85 tracking-[0.16em] mb-4">
                  PAST EDITION · {artist.year}
                </span>

                {/* Gold-outlined Circular Portrait */}
                <div className="relative w-36 h-36 sm:w-40 sm:h-40 rounded-full p-1 border-2 border-[#E8C98D]/70 bg-[#0D0A08] overflow-hidden shadow-[0_0_24px_rgba(232,201,141,0.12)]">
                  {artist.hasLocalPhoto && artist.imageUrl ? (
                    <img
                      src={artist.imageUrl}
                      alt={`${artist.name} — ${artist.editionLabel}`}
                      loading="lazy"
                      className="w-full h-full rounded-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-gradient-to-b from-[#1E140D] to-[#0B0806] flex flex-col items-center justify-center p-3">
                      <span className="font-display text-2xl text-[#E8C98D] tracking-widest">
                        {artist.monogram}
                      </span>
                      <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#D8C5A5]/65">
                        Portrait Pending
                      </span>
                    </div>
                  )}
                </div>

                <h3 className="mt-5 font-display text-xl text-[#FFF0D6] leading-snug">
                  {artist.name}
                </h3>
                <p className="mt-1 font-mono text-xs uppercase tracking-[0.16em] text-[#FFC15A]">
                  {artist.editionLabel}
                </p>
                <p className="mt-1.5 font-body text-xs text-[#D8C5A5]/75">{artist.role}</p>
              </article>
            )
          })}
        </div>

        {/* Slide Indicator Dots */}
        <div className="mt-6 flex items-center justify-center gap-2" aria-label="Artist slide indicators">
          {HISTORICAL_ARTISTS.map((artist, idx) => (
            <button
              key={artist.id}
              type="button"
              onClick={() => scrollToSlide(idx)}
              aria-label={`View ${artist.name} (${artist.year})`}
              aria-current={idx === activeIndex ? 'true' : undefined}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === activeIndex
                  ? 'w-7 bg-[#FFC15A]'
                  : 'w-2 bg-[#A98743]/35 hover:bg-[#E8C98D]/60'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
