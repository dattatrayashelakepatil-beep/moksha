import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { HISTORICAL_ARTISTS, type HistoricalArtist } from '../config/historicalArtistsData'
import { MokshaButton } from './ui/MokshaButton'
import { SectionHeading } from './ui/SectionPrimitives'

function ArtistPortraitFrame({
  artist,
  failed,
  onError,
  featured = false,
}: {
  artist: HistoricalArtist
  failed: boolean
  onError: () => void
  featured?: boolean
}) {
  const showImage = Boolean(artist.hasLocalPhoto && artist.imageUrl && !failed)
  const tr = artist.portraitTreatment

  if (showImage) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <img
          src={artist.imageUrl ?? undefined}
          alt={`${artist.name} — ${artist.editionLabel}`}
          loading="lazy"
          onError={onError}
          style={{
            objectPosition: `${tr?.focusX ?? 50}% ${tr?.focusY ?? 18}%`,
            filter: tr
              ? `brightness(${tr.exposure}) contrast(${tr.contrast}) saturate(${tr.saturate})`
              : undefined,
            transform: tr && tr.zoom > 1 ? `scale(${tr.zoom})` : undefined,
          }}
          className={`w-full h-full object-cover transition-transform duration-700 ${
            featured ? 'group-hover:scale-[1.02]' : 'group-hover:scale-[1.04]'
          }`}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 38%, transparent 45%, rgba(8, 6, 4, 0.42) 100%)',
          }}
        />
      </div>
    )
  }

  return (
    <div className="w-full h-full bg-gradient-to-br from-[#1E140D]/80 via-[#0E0A07]/75 to-[#22130B]/80 flex flex-col items-center justify-center p-5 text-center">
      <div className="w-16 h-16 rounded-md border border-[#A98743]/40 bg-[#120C08]/70 flex items-center justify-center mb-3">
        <span className="font-display text-2xl text-[#E8C98D] tracking-[0.18em]">
          {artist.monogram}
        </span>
      </div>
      <p className="font-display text-base text-[#FFF0D6] tracking-[0.06em]">{artist.name}</p>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#D8C5A5]/70">
        {artist.editionLabel} · Archive Emblem
      </p>
    </div>
  )
}

export function HistoricalArtistsSection() {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
  const touchStartX = useRef<number | null>(null)

  const total = HISTORICAL_ARTISTS.length
  const activeArtist = HISTORICAL_ARTISTS[activeIndex] ?? HISTORICAL_ARTISTS[0]

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const scrollToSlide = useCallback(
    (index: number) => {
      const wrapped = ((index % total) + total) % total
      setActiveIndex(wrapped)
      const container = trackRef.current
      if (!container) return
      const card = container.children[wrapped] as HTMLElement | undefined
      if (card) {
        container.scrollTo({
          left: Math.max(0, card.offsetLeft - container.offsetLeft),
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
        })
      }
    },
    [total, prefersReducedMotion]
  )

  useEffect(() => {
    if (paused || prefersReducedMotion) return undefined
    const timer = window.setInterval(() => {
      scrollToSlide(activeIndex + 1)
    }, 5500)
    return () => window.clearInterval(timer)
  }, [activeIndex, paused, prefersReducedMotion, scrollToSlide])

  const markFailed = (id: string) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }))
  }

  return (
    <section
      id="artists"
      data-scene="legacy"
      aria-labelledby="artists-heading"
      className="relative py-20 sm:py-28 px-5 sm:px-8 lg:px-14 xl:px-24 border-t border-[#A98743]/16 overflow-hidden"
    >
      <div className="container-editorial relative z-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 sm:mb-12">
          <SectionHeading
            id="artists-heading"
            kicker="05 · Past Performers"
            title={
              <>
                Artists Who Have <span className="text-gold">Visited MOKSHA</span>
              </>
            }
            subtitle="Past festival editions (2012–2025)."
          />

          <div className="flex items-center gap-2 shrink-0">
            <MokshaButton
              variant="icon"
              size="sm"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Resume artist slideshow' : 'Pause artist slideshow'}
            >
              {paused ? (
                <Play className="w-4 h-4 text-[#E8C98D]" aria-hidden="true" />
              ) : (
                <Pause className="w-4 h-4 text-[#E8C98D]" aria-hidden="true" />
              )}
            </MokshaButton>
            <MokshaButton
              variant="icon"
              size="sm"
              onClick={() => scrollToSlide(activeIndex - 1)}
              aria-label="Previous historical artist"
            >
              <ChevronLeft className="w-4 h-4 text-[#E8C98D]" aria-hidden="true" />
            </MokshaButton>
            <MokshaButton
              variant="icon"
              size="sm"
              onClick={() => scrollToSlide(activeIndex + 1)}
              aria-label="Next historical artist"
            >
              <ChevronRight className="w-4 h-4 text-[#E8C98D]" aria-hidden="true" />
            </MokshaButton>
          </div>
        </div>

        {/* Featured Editorial Spotlight Plate + Adjacent Archive Strip */}
        <div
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
          className="space-y-6 focus:outline-none"
        >
          {/* Featured Spotlight Frame */}
          {activeArtist && (
            <article className="group editorial-surface rounded-md overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-5 relative aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:min-h-[320px] bg-[#0C0806]/60 overflow-hidden border-b lg:border-b-0 lg:border-r border-[#A98743]/20">
                <ArtistPortraitFrame
                  artist={activeArtist}
                  failed={Boolean(failedImages[activeArtist.id])}
                  onError={() => markFailed(activeArtist.id)}
                  featured
                />
              </div>

              <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="type-meta text-[#E8C98D] tracking-[0.18em]">
                    {activeArtist.editionLabel}
                  </span>
                  <span className="type-meta text-[#D8C5A5]/65 tabular-nums">
                    {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
                  </span>
                </div>
                <h3 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] text-[#FFF0D6] leading-[1.08]">
                  {activeArtist.name}
                </h3>
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#FFC15A]">
                  {activeArtist.role}
                </p>
                <p className="font-body text-sm text-[#D8C5A5]/80 leading-relaxed max-w-xl">
                  {activeArtist.note}
                </p>
              </div>
            </article>
          )}

          {/* Horizontal Editorial Archive Rail */}
          <div
            ref={trackRef}
            className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar"
          >
            {HISTORICAL_ARTISTS.map((artist, idx) => {
              const isCurrent = idx === activeIndex
              return (
                <button
                  key={artist.id}
                  type="button"
                  onClick={() => scrollToSlide(idx)}
                  aria-label={`Select ${artist.name} (${artist.year})`}
                  aria-current={isCurrent ? 'true' : undefined}
                  className={`group snap-start shrink-0 w-[160px] sm:w-[184px] text-left rounded-md overflow-hidden transition-all duration-200 cursor-pointer border ${
                    isCurrent
                      ? 'border-[#FFC15A]/75 bg-[#20140C]/75 shadow-[0_10px_28px_rgba(217,92,24,0.18)]'
                      : 'border-[#A98743]/24 bg-[#120C08]/55 hover:border-[#E8C98D]/50 hover:bg-[#19110B]/68'
                  } backdrop-blur-md`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#A98743]/18 bg-[#0C0806]/50">
                    <ArtistPortraitFrame
                      artist={artist}
                      failed={Boolean(failedImages[artist.id])}
                      onError={() => markFailed(artist.id)}
                    />
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-sm bg-[#080604]/78 border border-[#A98743]/30 font-mono text-[10px] text-[#E8C98D]">
                      {artist.year}
                    </span>
                  </div>
                  <div className="p-3">
                    <p
                      className={`font-display text-sm truncate ${
                        isCurrent ? 'text-[#FFC15A]' : 'text-[#FFF0D6]'
                      }`}
                    >
                      {artist.name}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#D8C5A5]/70 truncate">
                      {artist.role}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
