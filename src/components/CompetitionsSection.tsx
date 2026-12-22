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
      data-scene="partners"
      aria-labelledby="competitions-heading"
      className="relative py-20 sm:py-28 px-5 sm:px-8 lg:px-14 xl:px-24 border-t border-[#A98743]/16"
    >
      <div className="container-editorial">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 sm:mb-14">
          <SectionHeading
            id="competitions-heading"
            kicker="04 · Competitions"
            title={
              <>
                Step Onto the <span className="text-gold">Competitive Stage</span>
              </>
            }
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
              <div className="space-y-3">
                <span className="inline-flex items-center gap-2 type-meta text-[#D8C5A5]/75">
                  <CompetitionMotif motif={comp.motif} color={comp.accentHue} />
                  {comp.index} · {comp.category}
                </span>
                <h3 className="font-display text-xl sm:text-2xl text-[#FFF0D6] leading-snug">
                  {comp.title}
                </h3>
                <p className="font-body text-sm text-[#D8C5A5]/80 leading-relaxed">
                  {comp.shortIntro}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#A98743]/14">
                <MokshaButton
                  variant="text"
                  size="sm"
                  onClick={() => go(comp.route)}
                  className="uppercase tracking-[0.12em] text-[11px]"
                >
                  Details
                </MokshaButton>
                <MokshaButton
                  variant="secondary"
                  size="sm"
                  onClick={() => go(`${comp.route}?register=1`)}
                  className="uppercase tracking-[0.12em] text-[11px]"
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
