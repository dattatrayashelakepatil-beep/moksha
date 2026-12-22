import { ArrowUpRight, Disc3, Drama, Mic2, Music2, Sparkles, Star } from 'lucide-react'
import { MAIN_EVENTS, type MainEventItem } from '../config/eventsData'
import { useRouter } from '../router/RouterContext'
import { soundEngine } from '../engine/SoundEngine'
import { MokshaButton } from './ui/MokshaButton'
import { SectionHeading } from './ui/SectionPrimitives'

function EventIcon({ style }: { style: MainEventItem['visualStyle'] }) {
  switch (style) {
    case 'headliner-editorial':
      return <Star className="w-5 h-5" aria-hidden="true" />
    case 'nightlife-stage':
      return <Disc3 className="w-5 h-5" aria-hidden="true" />
    case 'spotlight-comedy':
      return <Mic2 className="w-5 h-5" aria-hidden="true" />
    case 'couture-runway':
      return <Sparkles className="w-5 h-5" aria-hidden="true" />
    case 'theatrical-stage':
      return <Drama className="w-5 h-5" aria-hidden="true" />
    case 'acoustic-ensemble':
      return <Music2 className="w-5 h-5" aria-hidden="true" />
  }
}

export function MainEventsSection() {
  const { navigate } = useRouter()
  const [headliner, djNight, comedy, elegancia, aaveg, malhar] = MAIN_EVENTS

  const openEvent = (slug: string) => {
    soundEngine.playUiCue('chapter')
    navigate(`/events/${slug}`)
  }

  return (
    <section
      id="events"
      data-scene="arenas"
      aria-labelledby="events-heading"
      className="relative py-20 sm:py-28 px-5 sm:px-8 lg:px-14 xl:px-24"
    >
      <div className="container-editorial">
        <div className="mb-12 sm:mb-14">
          <SectionHeading
            id="events-heading"
            kicker="03 · Main Events"
            title={
              <>
                Six Signature <span className="text-gold">Experiences</span>
              </>
            }
          />
        </div>

        {/* 1. MAIN ARTIST — Full-width editorial performer stage */}
        {headliner && (
          <article className="relative mb-6 lg:mb-8 overflow-hidden rounded-md editorial-surface p-7 sm:p-10 lg:p-12">
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-3">
                <span className="type-meta text-[#FFC15A] block">
                  {headliner.index} · {headliner.category}
                </span>
                <h3 className="font-display text-3xl sm:text-5xl text-[#FFF0D6] tracking-[0.04em]">
                  {headliner.title}
                </h3>
                <p className="font-body text-sm sm:text-base text-[#D8C5A5]/85 max-w-xl leading-relaxed">
                  {headliner.shortDescription}
                </p>
              </div>
              <div className="lg:col-span-4 flex lg:justify-end">
                <MokshaButton
                  variant="primary"
                  size="lg"
                  onClick={() => openEvent(headliner.slug)}
                  className="uppercase tracking-[0.14em] text-xs"
                >
                  Explore <ArrowUpRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
                </MokshaButton>
              </div>
            </div>
          </article>
        )}

        {/* 2 & 3. DJ PERFORMANCE + STAND-UP COMEDY */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 mb-6 lg:mb-8">
          {djNight && (
            <article className="lg:col-span-7 relative overflow-hidden rounded-md editorial-surface p-7 sm:p-9 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-2 type-meta text-[#F07822]">
                  <EventIcon style={djNight.visualStyle} />
                  {djNight.index} · {djNight.category}
                </span>
                <h3 className="font-display text-2xl sm:text-4xl text-[#FFF0D6]">
                  {djNight.title}
                </h3>
                <p className="font-body text-sm text-[#D8C5A5]/85 leading-relaxed max-w-lg">
                  {djNight.shortDescription}
                </p>
              </div>
              <div className="flex items-center justify-end pt-4 border-t border-white/[0.08]">
                <MokshaButton
                  variant="secondary"
                  size="sm"
                  onClick={() => openEvent(djNight.slug)}
                  className="uppercase tracking-[0.12em] text-xs"
                >
                  Explore
                </MokshaButton>
              </div>
            </article>
          )}

          {comedy && (
            <article className="lg:col-span-5 relative overflow-hidden rounded-md editorial-surface p-7 sm:p-9 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-2 type-meta text-[#FFC15A]">
                  <EventIcon style={comedy.visualStyle} />
                  {comedy.index} · {comedy.category}
                </span>
                <h3 className="font-display text-2xl sm:text-3xl text-[#FFF0D6]">
                  {comedy.title}
                </h3>
                <p className="font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
                  {comedy.shortDescription}
                </p>
              </div>
              <div className="flex items-center justify-end pt-4 border-t border-white/[0.08]">
                <MokshaButton
                  variant="secondary"
                  size="sm"
                  onClick={() => openEvent(comedy.slug)}
                  className="uppercase tracking-[0.12em] text-xs"
                >
                  Explore
                </MokshaButton>
              </div>
            </article>
          )}
        </div>

        {/* 4, 5, 6. ELEGANCIA, AAVEG DRAMA, MUSIC PERFORMANCE BY MALHAR */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {[elegancia, aaveg, malhar].filter(Boolean).map((ev) => (
            <article
              key={ev.id}
              className="editorial-surface rounded-sm p-6 sm:p-7 flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <span className="inline-flex items-center gap-2 type-meta text-[#E8C98D]">
                  <EventIcon style={ev.visualStyle} />
                  {ev.index} · {ev.category}
                </span>
                <h3 className="font-display text-xl sm:text-2xl text-[#FFF0D6] leading-snug">
                  {ev.title}
                </h3>
                <p className="font-body text-sm text-[#D8C5A5]/80 leading-relaxed">
                  {ev.shortDescription}
                </p>
              </div>

              <div className="pt-4 border-t border-[#A98743]/14 flex items-center justify-end">
                <MokshaButton
                  variant="text"
                  size="sm"
                  onClick={() => openEvent(ev.slug)}
                  className="type-meta text-[#FFC15A] shrink-0"
                >
                  Explore <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </MokshaButton>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
