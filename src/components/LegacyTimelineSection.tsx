import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { prefersReducedMotion, scrollToY } from '../utils/smoothScroll'

gsap.registerPlugin(ScrollTrigger)

interface LegacyEditionNode {
  roman: string
  number: number
  title: string
  year: string
  milestone: string
  featuredArtist?: string
  photoUrl?: string
  focalPoint?: string
}

const DECADE_EDITIONS: LegacyEditionNode[] = [
  {
    roman: 'I',
    number: 1,
    title: 'MOKSHA I',
    year: 'Archive',
    milestone: 'Inaugural edition of NIT Agartala’s annual cultural festival.',
  },
  {
    roman: 'II',
    number: 2,
    title: 'MOKSHA II',
    year: 'Archive',
    milestone: 'Early campus edition · Archive record pending.',
  },
  {
    roman: 'III',
    number: 3,
    title: 'MOKSHA III',
    year: 'Archive',
    milestone: 'Early campus edition · Archive record pending.',
  },
  {
    roman: 'IV',
    number: 4,
    title: 'MOKSHA IV',
    year: 'Pre-2015',
    milestone: 'Featured in NIT Agartala cultural archives.',
    featuredArtist: 'Vishal Dadlani · Sona Mohapatra',
    photoUrl: '/assets/guests/vishal-dadlani.jpg',
    focalPoint: '50% 20%',
  },
  {
    roman: 'V',
    number: 5,
    title: 'MOKSHA V',
    year: 'Pre-2015',
    milestone: 'Keynote & spoken-word cultural archive.',
    featuredArtist: 'Chetan Bhagat · Dr. Kumar Vishwas',
    photoUrl: '/assets/guests/chetan-bhagat.jpg',
    focalPoint: '58% 16%',
  },
  {
    roman: 'VI',
    number: 6,
    title: 'MOKSHA VI',
    year: '2019',
    milestone: 'Pro-Nite Concert & Acoustic Headline Set.',
    featuredArtist: "Nikhil D'Souza",
    photoUrl: '/assets/guests/nikhil-dsouza.jpg',
    focalPoint: '50% 24%',
  },
  {
    roman: 'VII',
    number: 7,
    title: 'MOKSHA VII',
    year: 'Archive',
    milestone: 'Campus cultural edition · Archive record pending.',
  },
  {
    roman: 'VIII',
    number: 8,
    title: 'MOKSHA VIII',
    year: 'Archive',
    milestone: 'Campus cultural edition · Archive record pending.',
  },
  {
    roman: 'IX',
    number: 9,
    title: 'MOKSHA IX',
    year: '2025',
    milestone: 'Live hip-hop headline concert at NIT Agartala.',
    featuredArtist: 'Yashraj',
  },
  {
    roman: 'X',
    number: 10,
    title: 'MOKSHA X',
    year: '2026',
    milestone: 'The tenth edition — A Decade of Culture.',
  },
]

const LAST_INDEX = DECADE_EDITIONS.length - 1

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))

/**
 * Legacy I–X as a horizontal archive.
 *
 * Desktop: one pinned stage (the same ScrollTrigger pattern the flight stage
 * uses) so vertical scroll travels the decade horizontally and the spotlight
 * follows the edition passing the middle. Fully reversible, never traps the page.
 *
 * Touch and reduced motion: the identical rail becomes a native swipe strip
 * with snap points, so nothing depends on hover or scroll hijacking.
 */
export function LegacyTimelineSection() {
  const [activeIndex, setActiveIndex] = useState(0)

  const stageRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const fillRef = useRef<HTMLDivElement>(null)
  const nodeRefs = useRef<Array<HTMLButtonElement | null>>([])

  const activeIndexRef = useRef(0)
  const travelRef = useRef(0)
  const triggerRef = useRef<ScrollTrigger | null>(null)

  const active = DECADE_EDITIONS[activeIndex]

  // React state changes only when the active edition changes, never per frame.
  // The rail itself is moved imperatively.
  const commitIndex = useCallback((next: number) => {
    if (next === activeIndexRef.current) return
    activeIndexRef.current = next
    setActiveIndex(next)
  }, [])

  useEffect(() => {
    const stage = stageRef.current
    const viewport = viewportRef.current
    const track = trackRef.current
    if (!stage || !viewport || !track) return undefined

    const measure = () => {
      travelRef.current = Math.max(0, track.scrollWidth - viewport.clientWidth)
    }

    const applyProgress = (progress: number) => {
      const p = clamp01(progress)
      track.style.transform = `translate3d(${(-p * travelRef.current).toFixed(2)}px, 0, 0)`
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${p.toFixed(4)})`
      }
      // Soften only the edges that actually hide something.
      viewport.classList.toggle('is-fade-l', p > 0.004)
      viewport.classList.toggle('is-fade-r', p < 0.996)
      commitIndex(Math.round(p * LAST_INDEX))
    }

    const resetRail = () => {
      track.style.transform = ''
      travelRef.current = 0
      viewport.classList.remove('is-fade-l', 'is-fade-r')
      if (fillRef.current) fillRef.current.style.transform = 'scaleX(1)'
    }

    const mm = gsap.matchMedia()

    mm.add(
      {
        pinned: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
        compact: '(max-width: 1023px), (prefers-reduced-motion: reduce)',
      },
      (context) => {
        if (!context.conditions?.pinned) {
          resetRail()
          triggerRef.current = null

          // Resizing down from the pinned layout: bring the selected edition
          // back into the swipe strip so the rail and spotlight still agree.
          const selected = nodeRefs.current[activeIndexRef.current]
          if (selected) {
            const target = selected.offsetLeft + selected.offsetWidth / 2 - viewport.clientWidth / 2
            viewport.scrollLeft = Math.max(0, target)
          }
          return
        }

        measure()

        const st = ScrollTrigger.create({
          id: 'moksha-legacy-archive',
          trigger: stage,
          start: 'top top',
          end: () => `+=${Math.max(1100, Math.round(window.innerHeight * 1.6))}`,
          pin: true,
          pinSpacing: true,
          scrub: 0.6,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onRefreshInit: measure,
          onRefresh: (self) => applyProgress(self.progress),
          onUpdate: (self) => applyProgress(self.progress),
        })

        triggerRef.current = st

        const frame = window.requestAnimationFrame(() => {
          measure()
          ScrollTrigger.sort()
          applyProgress(st.progress)
        })

        return () => {
          window.cancelAnimationFrame(frame)
          triggerRef.current = null
          resetRail()
        }
      }
    )

    return () => {
      mm.revert()
      triggerRef.current = null
    }
  }, [commitIndex])

  // On touch screens (and any reduced-motion fallback) the rail is a native
  // swipe strip, so a swipe should move the spotlight too. The read happens
  // once the swipe settles so a smooth scroll does not flick through editions.
  // When the stage is pinned this viewport never scrolls, so it stays quiet.
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return undefined

    let timer = 0
    const onScroll = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const nodes = nodeRefs.current.filter(Boolean) as HTMLButtonElement[]
        if (!nodes.length) return

        const middle = viewport.scrollLeft + viewport.clientWidth / 2
        let nearest = 0
        let best = Infinity

        nodes.forEach((node, index) => {
          const centre = node.offsetLeft + node.offsetWidth / 2
          const distance = Math.abs(centre - middle)
          if (distance < best) {
            best = distance
            nearest = index
          }
        })

        commitIndex(nearest)
      }, 110)
    }

    viewport.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      viewport.removeEventListener('scroll', onScroll)
      window.clearTimeout(timer)
    }
  }, [commitIndex])

  const selectEdition = useCallback(
    (index: number) => {
      const next = Math.max(0, Math.min(LAST_INDEX, index))
      commitIndex(next)

      const st = triggerRef.current

      if (st && st.isActive) {
        // Travel the pinned stage to the matching scroll position so the page
        // and the rail never disagree about which edition is active.
        const target = st.start + (st.end - st.start) * (next / LAST_INDEX)
        scrollToY(target)
        return
      }

      nodeRefs.current[next]?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'nearest',
        inline: 'center',
      })
    },
    [commitIndex]
  )

  const onRailKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null

    if (event.key === 'ArrowRight') next = Math.min(LAST_INDEX, activeIndexRef.current + 1)
    else if (event.key === 'ArrowLeft') next = Math.max(0, activeIndexRef.current - 1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = LAST_INDEX

    if (next === null) return

    event.preventDefault()
    selectEdition(next)
    nodeRefs.current[next]?.focus({ preventScroll: true })
  }

  return (
    <section
      id="legacy"
      data-scene="legacy"
      aria-labelledby="legacy-archive-heading"
      className="relative scroll-mt-20"
    >
      <div
        ref={stageRef}
        className="relative flex flex-col justify-center gap-8 px-[var(--container-px)] pb-16 pt-20 lg:min-h-[100svh] lg:gap-9 lg:pb-12 lg:pt-24"
      >
        <div className="container-editorial w-full">
          <div className="flex flex-col gap-4 border-b border-white/[0.09] pb-7 sm:flex-row sm:items-end sm:justify-between">
            <h2 id="legacy-archive-heading" className="type-section text-[#FFF0D6]">
              Legacy <span className="text-gold">I – X</span>
            </h2>
            <p className="type-meta text-[#E8C98D]">
              Ten editions · 2026 Lineup TBA
            </p>
          </div>

          <div className="mt-6 flex items-end justify-between gap-4">
            <p className="type-meta text-[#D8C5A5]/55">
              Decade archive
              <span className="hidden lg:inline"> · scroll to travel</span>
            </p>
            <p className="type-meta text-[#E8C98D]">
              {active.roman}
              <span className="text-[#D8C5A5]/35"> / X</span>
            </p>
          </div>

          <div className="relative mt-3">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-white/[0.09]" />
            <div
              ref={fillRef}
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-px origin-left bg-[#E6A93C]"
              style={{ transform: 'scaleX(0)' }}
            />

            <div
              ref={viewportRef}
              className="legacy-rail-fade max-lg:snap-x max-lg:snap-mandatory max-lg:overflow-x-auto lg:overflow-hidden [scrollbar-width:none]"
            >
              <div
                ref={trackRef}
                role="group"
                aria-label="Legacy editions I to X"
                onKeyDown={onRailKeyDown}
                className="relative flex w-max gap-8 py-5 lg:gap-10 lg:py-6"
              >
                {DECADE_EDITIONS.map((edition, index) => {
                  const isActive = index === activeIndex

                  return (
                    <button
                      key={edition.roman}
                      ref={(el) => {
                        nodeRefs.current[index] = el
                      }}
                      type="button"
                      onClick={() => selectEdition(index)}
                      aria-current={isActive ? 'step' : undefined}
                      aria-controls="legacy-spotlight"
                      aria-label={`Edition ${edition.roman}, ${edition.year}${
                        isActive ? ', selected' : ''
                      }`}
                      className={`group relative flex w-[clamp(8.25rem,13.5vw,12.5rem)] shrink-0 snap-center flex-col items-start pt-4 text-left transition-colors duration-300 ${
                        isActive
                          ? 'text-[#FFF0D6]'
                          : 'text-[#D8C5A5]/45 hover:text-[#D8C5A5]/85'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 -top-px h-3 w-px transition-colors duration-300 ${
                          isActive ? 'bg-[#E6A93C]' : 'bg-white/15'
                        }`}
                      />
                      <span className="font-display text-[clamp(2rem,3.4vw,3.1rem)] font-medium leading-none">
                        {edition.roman}
                      </span>
                      <span
                        className={`mt-3 type-meta transition-colors duration-300 ${
                          isActive ? 'text-[#E6A93C]' : 'text-current'
                        }`}
                      >
                        {edition.year}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Selected edition spotlight */}
        <div id="legacy-spotlight" className="container-editorial w-full">
          <div
            key={active.roman}
            className="legacy-edition-in grid grid-cols-1 gap-8 border-t border-white/[0.09] pt-7 lg:grid-cols-12 lg:gap-14 lg:pt-8"
          >
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="type-meta text-[#E6A93C]">
                Edition {active.roman} · {active.year}
              </p>
              <h3 className="mt-4 font-display text-3xl font-medium text-[#FFF0D6] sm:text-4xl lg:text-[2.7rem] lg:leading-[1.06]">
                {active.title}
              </h3>
              <p className="mt-3 max-w-[46ch] font-body text-base leading-relaxed text-[#D8C5A5] sm:text-lg">
                {active.milestone}
              </p>
              <p className="mt-5 min-h-[1.25rem] type-meta text-[#E8C98D]">
                {active.featuredArtist
                  ? `Archive spotlight · ${active.featuredArtist}`
                  : 'Archive record in progress'}
              </p>
            </div>

            <div className="lg:col-span-5">
              <figure className="relative overflow-hidden bg-[#0E0B08]">
                {active.photoUrl ? (
                  <img
                    src={active.photoUrl}
                    alt={`${active.title} — ${active.featuredArtist ?? 'archive'}`}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover lg:aspect-auto lg:h-[clamp(190px,28vh,320px)]"
                    style={{ objectPosition: active.focalPoint ?? '50% 22%' }}
                  />
                ) : (
                  <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 text-center lg:aspect-auto lg:h-[clamp(190px,28vh,320px)]">
                    <span className="font-display text-6xl leading-none text-[#E6A93C]/25">
                      {active.roman}
                    </span>
                    <span className="type-meta text-[#D8C5A5]/45">
                      Photo archive pending
                    </span>
                  </div>
                )}

                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 border border-[#A98743]/20"
                />

                <figcaption className="absolute bottom-0 left-0 flex items-center gap-2 border-t border-r border-[#A98743]/20 bg-[#080604]/85 px-3 py-1.5">
                  <span className="type-meta text-[#E6A93C]">{active.roman}</span>
                  <span className="h-1 w-1 rounded-full bg-[#A98743]/50" aria-hidden="true" />
                  <span className="type-meta text-[#D8C5A5]/60">{active.year}</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
