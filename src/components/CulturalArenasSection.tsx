import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { CULTURAL_ARENAS } from '../config/festivalData'
import { soundEngine } from '../engine/SoundEngine'

interface CulturalArenasSectionProps {
  onRegisterClick?: () => void
}

export function CulturalArenasSection({ onRegisterClick }: CulturalArenasSectionProps) {
  const [activeId, setActiveId] = useState<string>(CULTURAL_ARENAS[0].id)
  const activeArena = CULTURAL_ARENAS.find((a) => a.id === activeId) || CULTURAL_ARENAS[0]

  return (
    <section
      id="arenas"
      data-scene="arenas"
      className="relative section-shell"
    >
      <div className="container-editorial xl:pr-14">
        {/* Asymmetric 12-Column Editorial Programme Index */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Sticky Left Editorial Anchor */}
          <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-6" data-reveal="up">
            <div>
              <div className="inline-flex items-center gap-3 type-meta text-[#BEB08F] mb-3.5">
                <span className="text-[#B68D45] font-semibold tabular-nums">03</span>
                <span>Cultural Arenas</span>
              </div>
              <h2 className="type-section text-[#E4CC96] text-balance">
                Six stages of{' '}
                <span className="italic font-medium gold-foil-text">sound &amp; art.</span>
              </h2>
            </div>

            <p className="type-body text-[#BEB08F] max-w-[34ch]">
              Concerts, runway couture, live bands, dance, street theatre, and literary arenas
              across the NIT Agartala campus.
            </p>

            {/* Quiet Unboxed Active Index Readout (Desktop) */}
            <div className="hidden lg:block pt-6 border-t border-[#80643B]/32 space-y-2">
              <p className="font-mono-meta text-xs tracking-[0.16em] text-[#B68D45] tabular-nums">
                {activeArena.index} / {String(CULTURAL_ARENAS.length).padStart(2, '0')}
              </p>
              <p className="font-display text-lg font-semibold text-[#E4CC96]">
                {activeArena.title}
              </p>
              <p className="font-mono-meta text-[11px] tracking-[0.14em] uppercase text-[#BEB08F]">
                {activeArena.tag}
              </p>
              <p className="pt-2 font-mono-meta text-[10px] tracking-[0.14em] uppercase text-[#9A8C70]">
                NIT Agartala Campus · Schedule TBA
              </p>
            </div>
          </div>

          {/* Right Architectural Programme List — Accessible Interactive Rows on Obsidian Canvas */}
          <div className="lg:col-span-8 border-t border-[#80643B]/35" data-reveal="up">
            {CULTURAL_ARENAS.map((arena) => {
              const isActive = arena.id === activeArena.id
              return (
                <article
                  key={arena.id}
                  className={`border-b transition-colors duration-150 ${
                    isActive
                      ? 'border-b-[#B68D45]/75 bg-[#15120D]/80'
                      : 'border-b-[#80643B]/28 hover:bg-[#15120D]/45'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isActive}
                    onMouseEnter={() => setActiveId(arena.id)}
                    onFocus={() => setActiveId(arena.id)}
                    onClick={() => setActiveId(arena.id)}
                    className="group w-full text-left py-6 sm:py-8 px-2 sm:px-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B68D45] focus-visible:ring-inset"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 items-baseline">
                      <div className="sm:col-span-1">
                        <span
                          className={`font-mono-meta text-xs font-semibold tracking-[0.16em] tabular-nums transition-colors ${
                            isActive ? 'text-[#B68D45]' : 'text-[#9A8C70] group-hover:text-[#B68D45]'
                          }`}
                        >
                          {arena.index}
                        </span>
                      </div>

                      <div className="sm:col-span-11 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4">
                          <h3 className="type-card-title text-[#E4CC96]">
                            {arena.title}
                          </h3>
                          <span className="font-mono-meta text-[11px] tracking-[0.14em] uppercase text-[#9A8C70] shrink-0">
                            {arena.tag}
                          </span>
                        </div>

                        <p
                          className={`text-sm sm:text-[15px] leading-[1.68] max-w-[58ch] transition-colors duration-150 ${
                            isActive ? 'text-[#BEB08F]' : 'text-[#9A8C70]'
                          }`}
                        >
                          {arena.summary}
                        </p>
                      </div>
                    </div>
                  </button>

                  {isActive && (
                    <div className="px-2 sm:px-4 pb-5 sm:pb-6 sm:pl-[calc(8.333%+1.75rem)] flex flex-wrap items-center justify-between gap-3 border-t border-[#80643B]/24 pt-3.5 mx-2 sm:mx-4">
                      <p className="font-mono-meta text-[11px] tracking-[0.14em] uppercase text-[#9A8C70]">
                        Venue: NIT Agartala Campus · Timings Announced by Gymkhana &amp; BCC
                      </p>
                      {onRegisterClick && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiCue('cta')
                            onRegisterClick()
                          }}
                          className="link-editorial text-xs font-semibold tracking-[0.02em] py-1 min-h-[36px] cursor-pointer whitespace-nowrap"
                        >
                          <span>Participation &amp; Passes</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#B68D45]" />
                        </button>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
