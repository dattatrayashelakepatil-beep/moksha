import { ArrowUpRight, Film, Globe2, MessageSquareQuote, Mic, Music, Sparkles } from 'lucide-react'
import { COMPETITIONS, type CompetitionItem } from '../config/competitionsData'
import { useRouter } from '../router/RouterContext'
import { soundEngine } from '../engine/SoundEngine'
import { MokshaButton } from './ui/MokshaButton'
import { SectionHeading } from './ui/SectionPrimitives'

function CompetitionMotif({ motif, color }: { motif: CompetitionItem['motif']; color: string }) {
  const props = { className: 'w-5 h-5', style: { color }, 'aria-hidden': true as const }
  switch (motif) {
    case 'oratory':
      return <MessageSquareQuote {...props} />
    case 'diplomacy':
      return <Globe2 {...props} />
    case 'cinema':
      return <Film {...props} />
    case 'rhythm':
      return <Music {...props} />
    case 'acoustic':
      return <Mic {...props} />
    case 'spotlight':
      return <Sparkles {...props} />
  }
}

export function CompetitionsSection() {
  const { navigate } = useRouter()

  const go = (route: string) => {
    soundEngine.playUiCue('cta')
    navigate(route)
  }

  return (
    <section
      id="competitions"
      aria-labelledby="competitions-heading"
      className="relative py-20 sm:py-28 px-5 sm:px-8 lg:px-14 xl:px-24 bg-[#0B0806] border-t border-[#A98743]/16"
    >
      <div className="container-editorial">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 sm:mb-14">
          <SectionHeading
            id="competitions-heading"
            kicker="04 · Competitions Directory"
            title={
              <>
                Step Onto the <span className="text-gold">Competitive Stage</span>
              </>
            }
            subtitle="Six flagship competition categories open for discovery. Each competition has its own dedicated page with rules, eligibility, and category-specific registration."
          />
          <MokshaButton
            variant="secondary"
            size="md"
            onClick={() => go('/competitions')}
            className="self-start lg:self-auto uppercase tracking-[0.14em] text-xs shrink-0"
          >
            All Competitions <ArrowUpRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
          </MokshaButton>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {COMPETITIONS.map((comp) => (
            <article
              key={comp.id}
              className="group editorial-surface rounded-sm p-6 sm:p-7 flex flex-col justify-between gap-6 transition-colors hover:border-[#E8C98D]/45"
            >
              <div className="space-y-4">
                {/* Distinct visual header per competition */}
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#A98743]/18">
                  <div
                    className="w-10 h-10 rounded-sm flex items-center justify-center border border-[#A98743]/30 bg-[#080604]"
                  >
                    <CompetitionMotif motif={comp.motif} color={comp.accentHue} />
                  </div>
                  <span className="px-2.5 py-1 border border-[#A98743]/28 bg-[#080604]/80 type-meta text-[#E8C98D]">
                    {comp.registrationStatusLabel}
                  </span>
                </div>

                <div>
                  <p className="type-meta text-[#D8C5A5]/75">
                    {comp.index} · {comp.category}
                  </p>
                  <h3 className="mt-1.5 font-display text-xl sm:text-2xl text-[#FFF0D6] leading-snug">
                    {comp.title}
                  </h3>
                  <p className="mt-2.5 font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
                    {comp.shortIntro}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-[#A98743]/16">
                <MokshaButton
                  variant="secondary"
                  size="sm"
                  onClick={() => go(comp.route)}
                  className="flex-1 uppercase tracking-[0.12em] text-[11px]"
                >
                  View Details
                </MokshaButton>
                <MokshaButton
                  variant="primary"
                  size="sm"
                  onClick={() => go(`${comp.route}?register=1`)}
                  className="flex-1 uppercase tracking-[0.12em] text-[11px]"
                >
                  Register
                </MokshaButton>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
