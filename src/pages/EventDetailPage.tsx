import { ArrowLeft, Calendar, MapPin, ShieldCheck, Ticket } from 'lucide-react'
import { getEventBySlug, MAIN_EVENTS } from '../config/eventsData'
import { useRouter } from '../router/RouterContext'
import { MokshaButton } from '../components/ui/MokshaButton'

interface EventDetailPageProps {
  slug: string
  onRegisterClick: () => void
}

export function EventDetailPage({ slug, onRegisterClick }: EventDetailPageProps) {
  const { navigate } = useRouter()
  const event = getEventBySlug(slug)

  if (!event) {
    return (
      <div className="min-h-[80svh] pt-28 pb-24 px-5 sm:px-8 lg:px-14 bg-[#080604]">
        <div className="container-editorial max-w-2xl space-y-4">
          <p className="type-meta text-[#FFC15A]">EVENT NOT FOUND</p>
          <h1 className="type-major text-[#FFF0D6]">Event details unavailable</h1>
          <p className="font-body text-sm text-[#D8C5A5]/85">
            The requested MOKSHA X event category could not be found.
          </p>
          <MokshaButton variant="secondary" onClick={() => navigate('/', { scrollToId: 'events' })}>
            Back to Events
          </MokshaButton>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-[85svh] pt-24 pb-28 px-5 sm:px-8 lg:px-14 xl:px-24 bg-[#080604]">
      <div className="container-editorial max-w-5xl">
        <button
          type="button"
          onClick={() => navigate('/', { scrollToId: 'events' })}
          className="inline-flex items-center gap-2 type-meta text-[#E8C98D] hover:text-[#FFF0D6] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to Main Events
        </button>

        <div className="editorial-surface rounded-sm p-7 sm:p-10 space-y-6 border-t-2" style={{ borderTopColor: event.accentColor }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="type-meta text-[#FFC15A]">
              {event.index} · {event.category}
            </span>
            <span className="px-3 py-1 border border-[#A98743]/35 bg-[#080604] type-meta text-[#E8C98D]">
              {event.statusLabel}
            </span>
          </div>

          <h1 className="type-major text-[#FFF0D6]">{event.title}</h1>
          <p className="font-display text-lg text-[#E8C98D]">{event.tagline}</p>
          <p className="font-body text-sm sm:text-base text-[#D8C5A5]/90 leading-relaxed">
            {event.overview}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#A98743]/20">
            <div className="p-4 rounded-sm bg-[#0D0A08] border border-[#A98743]/20 space-y-1">
              <p className="inline-flex items-center gap-2 type-meta text-[#E8C98D]">
                <ShieldCheck className="w-4 h-4 text-[#FFC15A]" aria-hidden="true" /> Event Format
              </p>
              <p className="font-body text-sm text-[#FFF0D6]">{event.format}</p>
            </div>
            <div className="p-4 rounded-sm bg-[#0D0A08] border border-[#A98743]/20 space-y-1">
              <p className="inline-flex items-center gap-2 type-meta text-[#E8C98D]">
                <MapPin className="w-4 h-4 text-[#FFC15A]" aria-hidden="true" /> Venue
              </p>
              <p className="font-body text-sm text-[#FFF0D6]">{event.venue}</p>
            </div>
            <div className="p-4 rounded-sm bg-[#0D0A08] border border-[#A98743]/20 space-y-1">
              <p className="inline-flex items-center gap-2 type-meta text-[#E8C98D]">
                <Calendar className="w-4 h-4 text-[#FFC15A]" aria-hidden="true" /> Schedule
              </p>
              <p className="font-body text-sm text-[#FFF0D6]">{event.schedule}</p>
            </div>
            <div className="p-4 rounded-sm bg-[#0D0A08] border border-[#A98743]/20 space-y-1">
              <p className="inline-flex items-center gap-2 type-meta text-[#E8C98D]">
                <Ticket className="w-4 h-4 text-[#FFC15A]" aria-hidden="true" /> Participation
              </p>
              <p className="font-body text-sm text-[#FFF0D6]">{event.participation}</p>
            </div>
          </div>

          <div className="pt-4 flex flex-wrap gap-3">
            <MokshaButton variant="primary" size="md" onClick={onRegisterClick} className="uppercase tracking-[0.12em] text-xs">
              Register / Get Passes
            </MokshaButton>
            <MokshaButton variant="secondary" size="md" onClick={() => navigate('/competitions')} className="uppercase tracking-[0.12em] text-xs">
              Explore Competitions
            </MokshaButton>
          </div>
        </div>

        {/* Quick switcher to other main events */}
        <div className="mt-12">
          <p className="type-meta text-[#E8C98D] mb-4">Other Major Festival Events</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {MAIN_EVENTS.filter((item) => item.slug !== event.slug).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/events/${item.slug}`)}
                className="text-left p-4 rounded-sm border border-[#A98743]/25 bg-[#0D0A08] hover:border-[#E8C98D]/60 transition-colors cursor-pointer"
              >
                <span className="type-meta text-[#FFC15A]">{item.index} · {item.category}</span>
                <p className="mt-1 font-display text-base text-[#FFF0D6]">{item.title}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
