import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { CULTURAL_ARENAS } from '../config/festivalData'
import { ChapterHeader } from './ui/SectionPrimitives'
import { useTiltSheen } from '../hooks/useInteractiveMotion'

export function CulturalArenasSection() {
  const [activeId, setActiveId] = useState<string>(CULTURAL_ARENAS[0].id)
  const activeArena = CULTURAL_ARENAS.find((a) => a.id === activeId) || CULTURAL_ARENAS[0]
  const tilt = useTiltSheen(3.8)

  return (
    <section
      id="arenas"
      data-scene="arenas"
      className="relative section-shell"
    >
      <div className="container-editorial">
        <ChapterHeader
          index="03"
          kicker="Cultural Arenas & Experiences"
          title={
            <>
              SIX STAGES OF <span className="gold-text-gradient">SOUND, MOTION &amp; ART.</span>
            </>
          }
          aside="From open-air concert nights and runway couture to street theatre, live bands, and literary discourse — every arena carries a decade of NIT Agartala campus craft."
          className="mb-12 sm:mb-16"
        />

        {/* Asymmetric 12-Column Editorial Programme Index */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Sticky Programme Spotlight (Desktop) */}
          <div className="hidden lg:block lg:col-span-4 lg:sticky lg:top-28" data-reveal="up">
            <div
              onMouseMove={tilt.onMouseMove}
              onMouseLeave={tilt.onMouseLeave}
              className="editorial-surface corner-frame tilt-sheen rounded-2xl p-7 space-y-5"
            >
              <div className="flex items-center justify-between text-[10px] tracking-[0.28em] uppercase text-[#FFB84A]/85">
                <span>Selected Arena</span>
                <span className="font-editorial text-[#FFB84A] tabular-nums">
                  {activeArena.index} / 06
                </span>
              </div>

              <div className="hairline-subtle" />

              <div className="space-y-3 min-h-[152px]">
                <p className="text-[11px] tracking-[0.24em] uppercase text-indigo-200/85">
                  {activeArena.tag}
                </p>
                <h3 className="font-editorial text-2xl font-semibold leading-snug text-[#fff3cf]">
                  {activeArena.title}
                </h3>
                <p className="text-sm leading-[1.7] text-[#c9c5bc]/90">
                  {activeArena.summary}
                </p>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[10px] tracking-[0.24em] uppercase text-[#8b91a6]">
                <span>NIT Agartala Campus</span>
                <span className="text-amber-300/85">Moksha X</span>
              </div>
            </div>
          </div>

          {/* Right Architectural Programme Rows */}
          <div className="lg:col-span-8 border-t border-white/12" data-reveal="up">
            {CULTURAL_ARENAS.map((arena) => {
              const isActive = arena.id === activeArena.id
              return (
                <article
                  key={arena.id}
                  onMouseEnter={() => setActiveId(arena.id)}
                  onFocus={() => setActiveId(arena.id)}
                  onClick={() => setActiveId(arena.id)}
                  tabIndex={0}
                  className={`group relative py-6 sm:py-7 px-3 sm:px-5 border-b border-white/10 transition-all duration-300 cursor-pointer outline-none ${
                    isActive
                      ? 'bg-amber-300/[0.045] border-b-amber-300/35'
                      : 'hover:bg-white/[0.02]'
                  }`}
                >
                  {/* Active left gold indicator bar */}
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-0 bottom-0 w-[2px] bg-gradient-to-b from-amber-300 to-orange-500 transition-opacity duration-300 ${
                      isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-60'
                    }`}
                  />

                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-baseline gap-4 sm:gap-6 min-w-0">
                      <span
                        className={`font-editorial text-xs sm:text-sm tracking-[0.24em] shrink-0 transition-colors ${
                          isActive ? 'text-amber-300' : 'text-[#8b91a6] group-hover:text-amber-200/80'
                        }`}
                      >
                        {arena.index}
                      </span>

                      <div className="min-w-0">
                        <h3
                          className={`font-editorial text-lg sm:text-2xl font-medium leading-snug tracking-[0.02em] transition-all duration-300 ${
                            isActive
                              ? 'text-[#fff3cf] translate-x-1'
                              : 'text-[#f5efe6] group-hover:text-[#fff3cf] group-hover:translate-x-1'
                          }`}
                        >
                          {arena.title}
                        </h3>
                        <p className="mt-1 text-[10px] sm:text-[11px] tracking-[0.24em] uppercase text-[#8b91a6]">
                          {arena.tag}
                        </p>
                      </div>
                    </div>

                    <ArrowUpRight
                      className={`w-4 h-4 shrink-0 mt-1.5 transition-all duration-300 ${
                        isActive
                          ? 'text-amber-300 opacity-100 translate-x-0'
                          : 'text-amber-300/60 opacity-40 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0'
                      }`}
                      aria-hidden="true"
                    />
                  </div>

                  {/* Always readable on mobile/tablet; subtly emphasized on active row on desktop */}
                  <p
                    className={`mt-3 pl-8 sm:pl-11 text-xs sm:text-sm leading-[1.68] max-w-2xl transition-colors duration-300 ${
                      isActive ? 'text-[#c9c5bc]/95' : 'text-[#8b91a6] lg:text-[#8b91a6]/75'
                    }`}
                  >
                    {arena.summary}
                  </p>
                </article>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
