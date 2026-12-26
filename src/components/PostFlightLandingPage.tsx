import { ArrowUp, ArrowUpRight, Calendar, Flame, Mail, MapPin, Sparkles } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import { FESTIVAL_STATS } from '../config/festivalData'
import { GYMKHANA_CONTACTS } from '../config/contactData'
import { soundEngine } from '../engine/SoundEngine'
import { useRouter } from '../router/RouterContext'
import { MokshaButton, MokshaLinkButton } from './ui/MokshaButton'

interface PostFlightLandingPageProps {
  festival: FestivalConfigData
  onRegisterClick: () => void
  onNavigateSection: (id: string) => void
  onReturnToFlight: () => void
}

const QUICK_3D_STOPS = [
  { id: 'events', label: 'Events' },
  { id: 'artists', label: 'Artists' },
  { id: 'legacy', label: 'Legacy' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'visit', label: 'Visit' },
] as const

export function PostFlightLandingPage({
  festival,
  onRegisterClick,
  onNavigateSection,
  onReturnToFlight,
}: PostFlightLandingPageProps) {
  const { navigate } = useRouter()

  return (
    <section
      id="post-flight-landing"
      aria-labelledby="about-us-heading"
      className="relative z-20 pointer-events-auto bg-[#080604] text-[#FFF0D6] px-5 sm:px-8 lg:px-14 xl:px-24 pt-20 pb-10"
    >
      {/* Seamless atmospheric bridge from the 3D Horizon into the 2D page */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-36 sm:-top-48 h-36 sm:h-48"
        style={{
          background:
            'linear-gradient(to bottom, rgba(8, 6, 4, 0) 0%, rgba(8, 6, 4, 0.82) 64%, #080604 100%)',
        }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 45% at 50% 0%, rgba(217, 92, 24, 0.14), rgba(8, 6, 4, 0) 72%)',
        }}
      />

      <div className="container-editorial relative z-10 space-y-12">
        {/* 1. ABOUT US */}
        <div id="about-us" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start pt-4">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#A98743]/30 bg-[#15100C]/80 px-3.5 py-1.5">
              <Flame className="w-3.5 h-3.5 text-[#FFC15A]" aria-hidden="true" />
              <span className="type-meta text-[#E8C98D] tracking-[0.2em]">
                About Us · {festival.edition.subtitle} · NIT Agartala
              </span>
            </div>

            <h2
              id="about-us-heading"
              className="font-display text-3xl sm:text-5xl lg:text-[3.25rem] leading-[1.05] tracking-[-0.01em] text-[#FFF0D6]"
            >
              A Decade of Culture,{' '}
              <span className="text-gold">Risen From The Ashes</span>
            </h2>

            <div className="space-y-3.5 font-body text-sm sm:text-base text-[#D8C5A5]/90 leading-relaxed max-w-2xl">
              <p>
                <strong className="text-[#FFF0D6] font-semibold">MOKSHA X</strong> is the tenth
                milestone edition of the annual cultural festival of{' '}
                <strong className="text-[#FFF0D6] font-semibold">
                  National Institute of Technology Agartala
                </strong>
                , organised by Gymkhana &amp; the Board of Cultural Committee in Jirania, Tripura.
              </p>
              <p>
                Across concerts, performing arts, runway fashion, cinema, debate, and pan-India
                competitions, Moksha brings together students, artists, and cultural contingents
                from across Northeast India and beyond.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <MokshaButton
                variant="primary"
                size="md"
                onClick={() => {
                  soundEngine.playUiCue('cta')
                  onRegisterClick()
                }}
                className="uppercase tracking-[0.14em] text-xs"
              >
                Register Now <ArrowUpRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
              </MokshaButton>
              <MokshaButton
                variant="secondary"
                size="md"
                onClick={() => {
                  soundEngine.playUiCue('chapter')
                  navigate('/competitions')
                }}
                className="uppercase tracking-[0.12em] text-xs"
              >
                Competitions &amp; Passes
              </MokshaButton>
              <MokshaButton
                variant="secondary"
                size="md"
                onClick={() => {
                  soundEngine.playUiCue('chapter')
                  navigate('/merchandise')
                }}
                className="uppercase tracking-[0.12em] text-xs"
              >
                Merchandise
              </MokshaButton>
              <MokshaButton
                variant="secondary"
                size="md"
                onClick={() => {
                  soundEngine.playUiCue('chapter')
                  onReturnToFlight()
                }}
                className="uppercase tracking-[0.12em] text-xs text-[#E8C98D]"
              >
                <ArrowUp className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                Back to 3D Flight
              </MokshaButton>
            </div>
          </div>

          {/* Right: Festival Snapshot */}
          <div className="lg:col-span-5 space-y-4">
            <div className="editorial-surface rounded-md p-5 border border-[#A98743]/22 grid grid-cols-2 gap-4">
              {FESTIVAL_STATS.map((stat) => (
                <div key={stat.id} className="space-y-1">
                  <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#D95C18]">
                    {stat.label}
                  </span>
                  <span className="block font-display text-2xl sm:text-3xl text-[#FFF0D6]">
                    {stat.displayFallback}
                  </span>
                </div>
              ))}
            </div>

            <div className="editorial-surface rounded-md p-5 border border-[#A98743]/22 space-y-3">
              <div className="flex items-start gap-2.5">
                <Calendar className="w-4 h-4 text-[#FFC15A] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E8C98D]">
                    Edition Schedule
                  </p>
                  <p className="font-body text-sm text-[#D8C5A5]/90">{festival.dates.note}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#FFC15A] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E8C98D]">
                    Revisit 3D Worlds
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {QUICK_3D_STOPS.map((stop) => (
                      <button
                        key={stop.id}
                        type="button"
                        onClick={() => onNavigateSection(stop.id)}
                        className="px-2.5 py-1 rounded-[5px] border border-[#A98743]/28 bg-[#120D09] hover:border-[#FFC15A]/60 hover:text-[#FFC15A] font-mono text-[10px] uppercase tracking-[0.12em] text-[#D8C5A5] transition-colors cursor-pointer"
                      >
                        {stop.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. CONTACT US & OFFICIAL DESK */}
        <div
          id="contact-us"
          className="pt-10 border-t border-[#A98743]/20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          <div className="lg:col-span-5 space-y-4">
            <p className="type-meta text-[#FFC15A] tracking-[0.2em]">Contact Us</p>
            <h3 className="font-display text-2xl sm:text-3xl text-[#FFF0D6]">
              Campus &amp; Official Desk
            </h3>
            <p className="font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
              Reach out to the Gymkhana &amp; Board of Cultural Committee for contingent passes,
              sponsorships, artist hospitality, or event queries.
            </p>

            <div className="space-y-2.5 pt-1 text-sm">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#FFC15A] shrink-0 mt-0.5" aria-hidden="true" />
                <span className="text-[#D8C5A5]">
                  National Institute of Technology Agartala · Jirania, West Tripura — 799046
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#FFC15A] shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${festival.links.contactEmail}`}
                  className="font-semibold text-[#FFF0D6] hover:text-[#FFC15A] hover:underline transition-colors"
                >
                  {festival.links.contactEmail}
                </a>
              </div>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2 type-meta">
              <MokshaLinkButton
                href={festival.links.instagram}
                target="_blank"
                rel="noreferrer"
                variant="text"
                size="sm"
              >
                Instagram
              </MokshaLinkButton>
              <MokshaLinkButton
                href={festival.links.youtube}
                target="_blank"
                rel="noreferrer"
                variant="text"
                size="sm"
              >
                YouTube
              </MokshaLinkButton>
              <MokshaLinkButton
                href={festival.links.facebook}
                target="_blank"
                rel="noreferrer"
                variant="text"
                size="sm"
              >
                Facebook
              </MokshaLinkButton>
              <MokshaLinkButton
                href={festival.links.officialWebsite}
                target="_blank"
                rel="noreferrer"
                variant="text"
                size="sm"
              >
                nita.ac.in
              </MokshaLinkButton>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {GYMKHANA_CONTACTS.map((c) => (
              <div
                key={c.id}
                className="editorial-surface rounded-md p-4 sm:p-5 border border-[#A98743]/22 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#FFC15A]">
                    {c.roleBadge}
                  </span>
                  <p className="font-display text-base text-[#FFF0D6]">{c.name}</p>
                  <p className="font-body text-xs text-[#D8C5A5]/80 leading-relaxed">
                    {c.designation}
                  </p>
                </div>
                {c.email && (
                  <a
                    href={`mailto:${c.email}`}
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#E8C98D] hover:text-[#FFC15A] transition-colors break-all"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{c.email}</span>
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 3. WEBSITE FOOTER */}
        <footer className="pt-6 border-t border-[#A98743]/18 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#D8C5A5]/70 font-mono">
          <span>
            © {festival.dates.yearTarget} MOKSHA {festival.edition.roman} · NIT Agartala ·{' '}
            {festival.edition.tagline}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiCue('chapter')
              onReturnToFlight()
            }}
            className="inline-flex items-center gap-1.5 rounded-[5px] uppercase tracking-[0.14em] text-[#E8C98D] hover:text-[#FFC15A] transition-colors cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
            Return to Top
          </button>
        </footer>
      </div>
    </section>
  )
}
