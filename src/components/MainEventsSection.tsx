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
      className="relative py-20 sm:py-28 px-5 sm:px-8 lg:px-14 xl:px-24 bg-[#080604]"
    >
      <div className="container-editorial">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 sm:mb-16">
          <SectionHeading
            id="events-heading"
            kicker="03 · Major Festival Events"
            title={
              <>
                Six Signature <span className="text-gold">Experiences</span>
              </>
            }
            subtitle="From open-air headline concerts to couture runways, drama, comedy, and campus ensembles. Timings and performers are marked TBA until officially announced."
          />
        </div>

        {/* 1. MAIN ARTIST — Full-width editorial performer stage */}
        {headliner && (
          <article className="relative mb-8 overflow-hidden rounded-sm border border-[#A98743]/30 bg-gradient-to-r from-[#19100A] via-[#100B08] to-[#080604] p-7 sm:p-10 lg:p-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 w-72 h-72 rounded-full blur-3xl opacity-25"
              style={{ background: headliner.accentColor }}
            />
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="type-meta text-[#FFC15A]">{headliner.index} · {headliner.category}</span>
                  <span className="px-2.5 py-0.5 border border-[#E8C98D]/35 text-[11px] font-mono text-[#E8C98D]">
                    {headliner.statusLabel}
                  </span>
                </div>
                <h3 className="font-display text-3xl sm:text-5xl text-[#FFF0D6] tracking-[0.04em]">
                  {headliner.title}
                </h3>
                <p className="font-body text-sm sm:text-base text-[#D8C5A5]/90 max-w-2xl leading-relaxed">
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
                  Explore More <ArrowUpRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
                </MokshaButton>
              </div>
            </div>
          </article>
        )}

        {/* 2 & 3. DJ PERFORMANCE (nightlife sonic frame) + STAND-UP COMEDY (spotlight stage) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 mb-8">
          {djNight && (
            <article className="lg:col-span-7 relative overflow-hidden rounded-sm border border-[#D95C18]/35 bg-[#120B08] p-7 sm:p-9 flex flex-col justify-between gap-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#D95C18] via-[#F2A33A] to-transparent"
              />
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 type-meta text-[#F07822]">
                    <EventIcon style={djNight.visualStyle} />
                    {djNight.index} · {djNight.category}
                  </span>
                  <span className="type-meta text-[#E8C98D]/85">{djNight.statusLabel}</span>
                </div>
                <h3 className="font-display text-2xl sm:text-4xl text-[#FFF0D6]">
                  {djNight.title}
                </h3>
                <p className="font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
                  {djNight.shortDescription}
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-white/[0.08]">
                <span className="type-meta text-[#D8C5A5]/70">Venue: {djNight.venue}</span>
                <MokshaButton
                  variant="secondary"
                  size="sm"
                  onClick={() => openEvent(djNight.slug)}
                  className="uppercase tracking-[0.12em] text-xs"
                >
                  Explore More
                </MokshaButton>
              </div>
            </article>
          )}

          {comedy && (
            <article className="lg:col-span-5 relative overflow-hidden rounded-sm border border-[#FFC15A]/28 bg-[#0E0B09] p-7 sm:p-9 flex flex-col justify-between gap-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-48 h-28 bg-[#FFC15A]/12 blur-2xl"
              />
              <div className="space-y-3 relative z-10">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 type-meta text-[#FFC15A]">
                    <EventIcon style={comedy.visualStyle} />
                    {comedy.index} · {comedy.category}
                  </span>
                  <span className="type-meta text-[#E8C98D]/85">{comedy.statusLabel}</span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl text-[#FFF0D6]">
                  {comedy.title}
                </h3>
                <p className="font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
                  {comedy.shortDescription}
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-white/[0.08] relative z-10">
                <span className="type-meta text-[#D8C5A5]/70">Schedule: {comedy.schedule}</span>
                <MokshaButton
                  variant="secondary"
                  size="sm"
                  onClick={() => openEvent(comedy.slug)}
                  className="uppercase tracking-[0.12em] text-xs"
                >
                  Explore More
                </MokshaButton>
              </div>
            </article>
          )}
        </div>

        {/* 4, 5, 6. ELEGANCIA, AAVEG DRAMA, MUSIC PERFORMANCE BY MALHAR — distinct editorial treatments */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {[elegancia, aaveg, malhar].filter(Boolean).map((ev) => (
            <article
              key={ev.id}
              className="editorial-surface rounded-sm p-6 sm:p-7 flex flex-col justify-between gap-6 border-t-2"
              style={{ borderTopColor: ev.accentColor }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 type-meta" style={{ color: ev.accentColor }}>
                    <EventIcon style={ev.visualStyle} />
                    {ev.index}
                  </span>
                  <span className="type-meta text-[#D8C5A5]/75">{ev.statusLabel}</span>
                </div>
                <p className="type-meta text-[#E8C98D]/80">{ev.category}</p>
                <h3 className="font-display text-xl sm:text-2xl text-[#FFF0D6] leading-snug">
                  {ev.title}
                </h3>
                <p className="font-body text-sm text-[#D8C5A5]/80 leading-relaxed">
                  {ev.shortDescription}
                </p>
              </div>

              <div className="pt-4 border-t border-[#A98743]/16 flex items-center justify-between gap-2">
                <span className="type-meta text-[#D8C5A5]/65 truncate">{ev.format}</span>
                <button
                  type="button"
                  onClick={() => openEvent(ev.slug)}
                  className="inline-flex items-center gap-1 type-meta text-[#FFC15A] hover:text-[#FFF0D6] transition-colors cursor-pointer shrink-0"
                >
                  Explore More <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
