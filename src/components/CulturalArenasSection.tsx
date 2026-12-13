import { useEffect, useState } from 'react'
import { ArrowUpRight, Bookmark, X } from 'lucide-react'
import { CULTURAL_ARENAS, type CulturalArenaItem } from '../config/festivalData'
import type { MyPlanItem } from '../config/myPlan'
import { soundEngine } from '../engine/SoundEngine'
import { MokshaButton } from './ui/MokshaButton'

interface CulturalArenasSectionProps {
  onRegisterClick?: () => void
  isSaved: (id: string) => boolean
  onTogglePlan: (item: MyPlanItem) => void
}

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'] as const

export function CulturalArenasSection({
  onRegisterClick,
  isSaved,
  onTogglePlan,
}: CulturalArenasSectionProps) {
  const [drawerArena, setDrawerArena] = useState<CulturalArenaItem | null>(null)

  useEffect(() => {
    if (!drawerArena) return undefined
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerArena(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawerArena])

  return (
    <section
      id="arenas"
      data-scene="arenas"
      className="relative section-shell scroll-mt-20"
    >
      <div className="container-editorial">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-white/[0.09]">
          <h2 className="type-section text-[#FFF0D6] text-balance">
            Six <span className="text-gold">Arenas</span>
          </h2>
          <p className="type-meta text-[#D8C5A5]/80">Select any arena for details</p>
        </div>

        {/* Uniform two-column editorial directory: every arena follows the same
            rhythm of number, title, summary, then actions on the baseline. */}
        <div className="grid grid-cols-1 md:grid-cols-2">
          {CULTURAL_ARENAS.map((arena, idx) => {
            const roman = ROMAN_NUMERALS[idx] ?? arena.index
            const saved = isSaved(`arena-${arena.id}`)

            return (
              <article
                key={arena.id}
                className={`group relative flex flex-col border-b border-white/[0.09] py-8 transition-colors duration-500 hover:bg-[#A98743]/[0.03] sm:py-10 md:py-11 md:odd:border-r md:odd:border-white/[0.09] lg:py-12 ${
                  idx % 2 === 0 ? 'md:pr-9 lg:pr-12' : 'md:pl-9 lg:pl-12'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-[#E6A93C]/70 transition-transform duration-500 group-hover:scale-x-100 group-focus-within:scale-x-100"
                />

                <div className="flex items-center justify-between gap-4">
                  <span className="type-meta text-[#E6A93C]">{roman}</span>

                  <button
                    type="button"
                    onClick={() =>
                      onTogglePlan({
                        id: `arena-${arena.id}`,
                        kind: 'arena',
                        title: arena.title,
                        subtitle: arena.tag,
                        venue: arena.venue,
                        sectionId: 'arenas',
                      })
                    }
                    aria-pressed={saved}
                    aria-label={
                      saved
                        ? `Remove ${arena.title} from My Plan`
                        : `Save ${arena.title} to My Plan`
                    }
                    className={`-mr-2 inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8C98D]/60 ${
                      saved
                        ? 'text-[#E6A93C]'
                        : 'text-[#D8C5A5]/45 hover:bg-[#A98743]/10 hover:text-[#FFF0D6]'
                    }`}
                  >
                    <Bookmark
                      className={`h-4 w-4 ${saved ? 'fill-[#E6A93C]' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <h3 className="mt-6 font-display text-[1.6rem] font-medium leading-tight text-[#FFF0D6] sm:text-[1.85rem] md:mt-7 md:min-h-[2.5em] md:text-[1.5rem] lg:min-h-0 lg:text-[1.85rem]">
                  <button
                    type="button"
                    onClick={() => setDrawerArena(arena)}
                    aria-haspopup="dialog"
                    className="text-left transition-colors duration-300 hover:text-[#E8C98D] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8C98D]/60"
                  >
                    {arena.title}
                  </button>
                </h3>

                <p className="mt-3 max-w-[36ch] font-body text-sm leading-relaxed text-[#D8C5A5]/85 sm:text-[15px]">
                  {arena.summary}
                </p>

                <div className="mt-8 flex items-end justify-between gap-4 pt-5 md:mt-auto">
                  <span className="type-meta text-[#D8C5A5]/45">{arena.tag}</span>

                  <button
                    type="button"
                    onClick={() => setDrawerArena(arena)}
                    aria-haspopup="dialog"
                    aria-label={`Explore ${arena.title}`}
                    className="inline-flex shrink-0 items-center gap-1.5 type-meta text-[#E8C98D] transition-colors hover:text-[#FFF0D6] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8C98D]/60"
                  >
                    <span>Explore</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </div>

      {/* Clean Arena Detail Drawer */}
      {drawerArena && (
        <div
          className="fixed inset-0 z-[130] flex justify-end bg-[#08080A]/82 backdrop-blur-[4px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDrawerArena(null)
          }}
          data-testid="arena-detail-drawer"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="arena-drawer-title"
            className="relative h-full w-full max-w-lg bg-[#101014] border-l border-white/[0.09] p-6 sm:p-9 flex flex-col justify-between overflow-y-auto"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/[0.09]">
                <span className="type-meta text-[#E6A93C]">{drawerArena.tag}</span>
                <MokshaButton
                  variant="icon"
                  size="sm"
                  onClick={() => setDrawerArena(null)}
                  aria-label="Close arena details"
                >
                  <X className="w-4 h-4" />
                </MokshaButton>
              </div>

              <div className="space-y-3">
                <h3
                  id="arena-drawer-title"
                  className="font-display text-3xl font-medium text-[#FFF0D6]"
                >
                  {drawerArena.title}
                </h3>
                <p className="font-body text-base text-[#D8C5A5] leading-relaxed">
                  {drawerArena.summary}
                </p>
              </div>

              <dl className="divide-y divide-white/[0.09] border-y border-white/[0.09]">
                <div className="py-4 flex justify-between gap-4">
                  <dt className="type-meta text-[#D8C5A5]/70">Venue</dt>
                  <dd className="font-body text-sm text-[#FFF0D6] text-right">{drawerArena.venue}</dd>
                </div>
                <div className="py-4 flex justify-between gap-4">
                  <dt className="type-meta text-[#D8C5A5]/70">Format</dt>
                  <dd className="font-body text-sm text-[#FFF0D6] text-right">{drawerArena.format}</dd>
                </div>
                <div className="py-4 flex justify-between gap-4">
                  <dt className="type-meta text-[#D8C5A5]/70">Schedule &amp; Competitions</dt>
                  <dd className="font-body text-sm text-[#E8C98D] text-right">Official roster TBA</dd>
                </div>
              </dl>
            </div>

            <div className="pt-6 border-t border-white/[0.09] flex flex-wrap items-center justify-between gap-3">
              <MokshaButton
                variant="secondary"
                size="md"
                onClick={() =>
                  onTogglePlan({
                    id: `arena-${drawerArena.id}`,
                    kind: 'arena',
                    title: drawerArena.title,
                    subtitle: drawerArena.tag,
                    venue: drawerArena.venue,
                    sectionId: 'arenas',
                  })
                }
              >
                <Bookmark
                  className={`w-4 h-4 ${isSaved(`arena-${drawerArena.id}`) ? 'fill-[#E6A93C] text-[#E6A93C]' : ''}`}
                  aria-hidden="true"
                />
                <span>{isSaved(`arena-${drawerArena.id}`) ? 'Saved to Plan' : 'Save to Plan'}</span>
              </MokshaButton>

              {onRegisterClick && (
                <MokshaButton
                  variant="primary"
                  size="md"
                  onClick={() => {
                    setDrawerArena(null)
                    soundEngine.playUiCue('cta')
                    onRegisterClick()
                  }}
                  className="uppercase"
                >
                  <span>Passes</span>
                  <ArrowUpRight className="w-4 h-4" />
                </MokshaButton>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
