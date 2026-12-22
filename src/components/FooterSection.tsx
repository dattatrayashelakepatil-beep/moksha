import { useEffect, useState } from 'react'
import { ArrowUp, Mail, Phone, UserCheck } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import { GYMKHANA_CONTACTS } from '../config/contactData'
import { devicePerformanceManager } from '../engine/DevicePerformanceManager'
import type { QualityPreference, QualityTier } from '../engine/types'
import { useRouter } from '../router/RouterContext'
import { MokshaButton, MokshaLinkButton } from './ui/MokshaButton'

const QUALITY_OPTIONS: readonly { id: QualityPreference; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'high', label: 'High' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'performance', label: 'Performance' },
]

interface FooterSectionProps {
  festival: FestivalConfigData
  onNavigateSection: (id: string) => void
  onRegisterClick: () => void
}

export function FooterSection({
  festival,
  onNavigateSection,
  onRegisterClick,
}: FooterSectionProps) {
  const { pathname, navigate } = useRouter()
  const [qualityPref, setQualityPref] = useState<QualityPreference>(() =>
    devicePerformanceManager.getPreference()
  )
  const [activeTier, setActiveTier] = useState<QualityTier>(() =>
    devicePerformanceManager.getTier()
  )

  useEffect(() => {
    return devicePerformanceManager.subscribe((profile, telemetry) => {
      setQualityPref(telemetry.preference)
      setActiveTier(profile.tier)
    })
  }, [])

  const handleSelectQuality = (pref: QualityPreference) => {
    const nextProfile = devicePerformanceManager.setPreference(pref)
    setQualityPref(pref)
    setActiveTier(nextProfile.tier)
  }

  const goSection = (id: string) => {
    if (pathname === '/') {
      onNavigateSection(id)
    } else {
      navigate('/', { scrollToId: id })
    }
  }

  return (
    <footer
      id="footer"
      data-scene="footer"
      className="relative pt-16 sm:pt-20 pb-24 sm:pb-12 px-5 sm:px-8 lg:px-14 xl:px-24 bg-gradient-to-b from-[#080604]/55 via-[#080604]/82 to-[#080604]/94 backdrop-blur-[6px] border-t border-[#A98743]/22 safe-bottom"
    >
      <div className="container-editorial">
        {/* Top Wordmark + Return-to-Top Control */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-[#A98743]/16">
          <div>
            <p className="type-meta text-[#E8C98D] mb-2">
              08 · Gymkhana Cultural Committee · NIT Agartala
            </p>
            <h2 className="type-section tracking-[0.06em] text-[#FFF0D6] leading-none">
              MOKSHA <span className="text-gold">{festival.edition.roman}</span>
            </h2>
          </div>

          <MokshaButton
            variant="icon"
            size="sm"
            onClick={() => (pathname === '/' ? onNavigateSection('hero') : window.scrollTo({ top: 0, behavior: 'smooth' }))}
            aria-label="Back to top"
            className="self-start sm:self-auto shrink-0"
          >
            <ArrowUp className="w-4 h-4 text-[#FFC15A]" aria-hidden="true" />
          </MokshaButton>
        </div>

        {/* Three Separate Gymkhana Cultural Committee Contact Cards */}
        <div className="py-10 border-b border-[#A98743]/16">
          <p className="type-meta text-[#E8C98D] mb-5">
            Gymkhana Cultural Committee Contacts
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {GYMKHANA_CONTACTS.map((contact) => (
              <article
                key={contact.id}
                className="editorial-surface rounded-md p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="type-meta text-[#D95C18]">{contact.roleBadge}</span>
                    <UserCheck className="w-4 h-4 text-[#E8C98D]/70" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-lg text-[#FFF0D6]">{contact.name}</h3>
                  <p className="font-body text-xs text-[#D8C5A5]/85">{contact.designation}</p>
                  <p className="font-body text-xs text-[#D8C5A5]/65 leading-relaxed">
                    {contact.note}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#A98743]/16 space-y-2">
                  {contact.email && (
                    <a
                      href={`mailto:${contact.email}`}
                      className="inline-flex items-center gap-2 font-mono text-xs text-[#FFF0D6] hover:text-[#FFC15A] transition-colors break-all"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#E8C98D] shrink-0" aria-hidden="true" />
                      {contact.email}
                    </a>
                  )}
                  <div className="flex items-center gap-2 font-mono text-xs text-[#D8C5A5]/70">
                    <Phone className="w-3.5 h-3.5 text-[#E8C98D]/65 shrink-0" aria-hidden="true" />
                    {contact.phone ? (
                      <a href={`tel:${contact.phone}`} className="hover:text-[#FFF0D6]">
                        {contact.phone}
                      </a>
                    ) : (
                      <span>Phone: TBA</span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Navigation, Venue & Official Links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 py-10">
          <div className="lg:col-span-4 space-y-3">
            <p className="type-meta text-[#E8C98D]">Festival Directory</p>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 font-body text-xs sm:text-sm text-[#D8C5A5]">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/competitions')}
                  className="hover:text-[#FFF0D6] transition-colors cursor-pointer py-1 text-left"
                >
                  Competitions
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/merchandise')}
                  className="hover:text-[#FFF0D6] transition-colors cursor-pointer py-1 text-left"
                >
                  Merchandise
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onRegisterClick}
                  className="hover:text-[#FFF0D6] transition-colors cursor-pointer py-1 text-left"
                >
                  Registration
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goSection('events')}
                  className="hover:text-[#FFF0D6] transition-colors cursor-pointer py-1 text-left"
                >
                  Main Events
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goSection('artists')}
                  className="hover:text-[#FFF0D6] transition-colors cursor-pointer py-1 text-left"
                >
                  Past Artists
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goSection('gallery')}
                  className="hover:text-[#FFF0D6] transition-colors cursor-pointer py-1 text-left"
                >
                  Photo Gallery
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-4 space-y-3">
            <p className="type-meta text-[#E8C98D]">Venue &amp; Official Desk</p>
            <p className="font-body text-xs sm:text-sm text-[#D8C5A5]">
              <a
                href={`mailto:${festival.links.contactEmail}`}
                className="font-semibold text-[#FFF0D6] hover:text-[#E8C98D] hover:underline transition-colors break-all"
              >
                {festival.links.contactEmail}
              </a>
            </p>
            <p className="font-body text-xs sm:text-sm text-[#D8C5A5]/85 leading-relaxed">
              National Institute of Technology Agartala · Jirania, Tripura 799046
            </p>
          </div>

          <div className="lg:col-span-4 space-y-3">
            <p className="type-meta text-[#E8C98D]">Official Links</p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 type-meta">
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
        </div>

        {/* Legal Colophon + Graphics Quality Control */}
        <div className="pt-8 pb-6 sm:pb-4 sm:pr-36 flex flex-col gap-4 border-t border-[#A98743]/12">
          <div className="flex flex-wrap items-center justify-center sm:justify-between gap-3">
            <div
              role="group"
              aria-label="Graphics quality"
              className="inline-flex flex-wrap items-center gap-1.5"
            >
              <span className="type-meta text-[#D8C5A5]/65 mr-1">
                Visuals{qualityPref === 'auto' ? ` (${activeTier})` : ''}:
              </span>
              {QUALITY_OPTIONS.map((opt) => {
                const selected = qualityPref === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectQuality(opt.id)}
                    className={`px-2 py-0.5 rounded text-[11px] tracking-[0.06em] uppercase transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#E8C98D]/16 text-[#FFF0D6] border border-[#E8C98D]/45'
                        : 'text-[#D8C5A5]/70 hover:text-[#FFF0D6] border border-transparent'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            <p className="type-meta text-[#D8C5A5]">
              Created by Shivraj &amp; Swaraj
            </p>
          </div>

          <p className="type-meta text-[#D8C5A5]/80 text-center sm:text-left">
            &copy; {festival.dates.yearTarget} MOKSHA X · GYMKHANA, NIT AGARTALA.
          </p>
        </div>
      </div>
    </footer>
  )
}
