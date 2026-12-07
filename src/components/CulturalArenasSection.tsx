import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { CULTURAL_ARENAS } from '../config/festivalData'
import { soundEngine } from '../engine/SoundEngine'
import { MokshaButton } from './ui/MokshaButton'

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
          <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-8" data-reveal="up">
            <div>
              <div className="inline-flex items-center gap-3 type-meta text-[#D8C5A5] mb-4">
                <span className="text-[#E8C98D] tabular-nums">03</span>
                <span>Cultural Arenas</span>
              </div>
              <h2 className="type-section text-[#FFF0D6] text-balance">
                Six stages of <span className="text-gold">sound &amp; art.</span>
              </h2>
            </div>

            {/* Quiet Unboxed Active Index Readout (Desktop) */}
            <div className="hidden lg:block pt-6 border-t border-[#A98743]/32 space-y-2">
              <p className="type-meta text-[#E8C98D] tabular-nums">
                {activeArena.index} / {String(CULTURAL_ARENAS.length).padStart(2, '0')}
              </p>
              <p className="type-subheading text-[#FFF0D6]">
                {activeArena.title}
              </p>
              <p className="type-meta text-[#D8C5A5]">
                {activeArena.tag}
              </p>
            </div>
          </div>

          {/* Right Architectural Programme List */}
          <div className="lg:col-span-8 border-t border-[#A98743]/35" data-reveal="up">
            {CULTURAL_ARENAS.map((arena) => {
              const isActive = arena.id === activeArena.id
              return (
                <article
                  key={arena.id}
                  className={`border-b transition-colors duration-150 ${
                    isActive
                      ? 'border-b-[#E8C98D]/65 bg-[#15100C]/85'
                      : 'border-b-[#A98743]/28 hover:bg-[#26140C]/45'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isActive}
                    onMouseEnter={() => setActiveId(arena.id)}
                    onFocus={() => setActiveId(arena.id)}
                    onClick={() => setActiveId(arena.id)}
                    className="group w-full text-left py-6 sm:py-8 px-2 sm:px-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C98D] focus-visible:ring-inset"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 items-baseline">
                      <div className="sm:col-span-1">
                        <span
                          className={`type-meta tabular-nums transition-colors ${
                            isActive ? 'text-[#E8C98D]' : 'text-[#D8C5A5]/70 group-hover:text-[#E8C98D]'
                          }`}
                        >
                          {arena.index}
                        </span>
                      </div>

                      <div className="sm:col-span-11 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4">
                          <h3 className="type-subheading text-[#FFF0D6]">
                            {arena.title}
                          </h3>
                          <span className="type-meta text-[#E8C98D] shrink-0">
                            {arena.tag}
                          </span>
                        </div>

                        <p
                          className={`type-body max-w-[54ch] transition-colors duration-150 ${
                            isActive ? 'text-[#D8C5A5]' : 'text-[#D8C5A5]/75'
                          }`}
                        >
                          {arena.summary}
                        </p>
                      </div>
                    </div>
                  </button>

                  {isActive && (
                    <div className="px-2 sm:px-4 pb-5 sm:pb-6 sm:pl-[calc(8.333%+1.75rem)] flex flex-wrap items-center justify-between gap-3 border-t border-[#A98743]/24 pt-3.5 mx-2 sm:mx-4">
                      <p className="type-meta text-[#D8C5A5]">
                        NIT Agartala · Schedule TBA
                      </p>
                      {onRegisterClick && (
                        <MokshaButton
                          variant="text"
                          size="sm"
                          onClick={() => {
                            soundEngine.playUiCue('cta')
                            onRegisterClick()
                          }}
                          className="whitespace-nowrap"
                        >
                          <span>Passes</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#FFC15A]" />
                        </MokshaButton>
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
