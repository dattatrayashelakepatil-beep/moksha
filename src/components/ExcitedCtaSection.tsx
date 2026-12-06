import { useEffect, useState } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import { CULTURAL_ARENAS, type FestivalConfigData } from '../config/festivalData'
import { soundEngine } from '../engine/SoundEngine'

interface ExcitedCtaSectionProps {
  festival: FestivalConfigData
  onModalOpenChange?: (open: boolean) => void
}

export function ExcitedCtaSection({ festival, onModalOpenChange }: ExcitedCtaSectionProps) {
  const [modalMode, setModalMode] = useState<'none' | 'register' | 'events'>('none')

  useEffect(() => {
    onModalOpenChange?.(modalMode !== 'none')
  }, [modalMode, onModalOpenChange])

  useEffect(() => {
    if (modalMode === 'none') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalMode('none')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalMode])

  return (
    <section
      id="excited"
      data-scene="excited"
      className="relative min-h-[100svh] flex flex-col justify-end pt-20 pb-16 sm:pb-24 lg:pb-28 px-5 sm:px-8 lg:px-14"
    >
      {/* Lower Obsidian readability scrim while preserving unobstructed upper sky for the reborn Phoenix */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%]"
        style={{
          background:
            'linear-gradient(to top, rgba(8,7,6,0.97) 0%, rgba(8,7,6,0.65) 58%, transparent 100%)',
        }}
      />

      {/* Dedicated upper sky window so the reborn soaring Phoenix crowns the invitation */}
      <div className="h-[34svh] sm:h-[38svh] lg:h-[40svh] shrink-0" />

      <div className="relative z-10 container-editorial max-w-4xl text-center flex flex-col items-center" data-reveal="up">
        <div className="inline-flex items-center gap-3 font-mono-meta text-[11px] tracking-[0.2em] uppercase text-[#BEB08F] mb-4">
          <span className="text-[#B68D45] font-semibold">09</span>
          <span>The Tenth Edition</span>
        </div>

        <h2 className="font-display text-[clamp(2.7rem,6.2vw,5.25rem)] font-semibold leading-[1.0] tracking-[-0.012em] text-[#E4CC96] text-balance">
          Moksha X{' '}
          <span className="italic font-medium gold-foil-text">is calling.</span>
        </h2>

        <p className="mt-5 max-w-[44ch] font-body text-base sm:text-lg leading-[1.68] text-[#BEB08F]">
          Join NIT Agartala for the tenth edition of Northeast India&apos;s flagship campus
          cultural festival.
        </p>

        {/* Primary Antique Gold & Secondary Deep Charcoal Action Hierarchy */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-4 sm:gap-5">
          {festival.links.registerUrl.startsWith('#') ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiCue('cta')
                setModalMode('register')
              }}
              className="btn-primary-gold rounded-[3px] px-7 sm:px-8 py-3.5 text-xs sm:text-sm font-bold tracking-[0.02em] min-h-[48px] cursor-pointer whitespace-nowrap"
            >
              <span>Register for Moksha X</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <a
              href={festival.links.registerUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => soundEngine.playUiCue('cta')}
              className="btn-primary-gold rounded-[3px] px-7 sm:px-8 py-3.5 text-xs sm:text-sm font-bold tracking-[0.02em] min-h-[48px] whitespace-nowrap"
            >
              <span>Register for Moksha X</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </a>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiCue('cta')
              setModalMode('events')
            }}
            className="btn-secondary-editorial rounded-[3px] px-6 sm:px-7 py-3.5 text-xs sm:text-sm font-semibold tracking-[0.02em] min-h-[48px] cursor-pointer whitespace-nowrap"
          >
            <span>Explore Arenas</span>
            <ArrowUpRight className="w-4 h-4 text-[#B68D45] shrink-0" />
          </button>
        </div>

        {/* Honest Festival Participation & Logistics Strip */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 w-full max-w-2xl border-t border-b border-[#80643B]/35 py-5 text-left sm:text-center">
          <div className="space-y-1">
            <p className="font-mono-meta text-[10px] tracking-[0.18em] uppercase text-[#B68D45]">
              Edition
            </p>
            <p className="font-body text-sm font-semibold text-[#E4CC96]">
              {festival.edition.subtitle}
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-mono-meta text-[10px] tracking-[0.18em] uppercase text-[#B68D45]">
              Schedule
            </p>
            <p className="font-body text-sm font-semibold text-[#E4CC96]">
              {festival.dates.isConfirmed
                ? `${festival.dates.dayDisplay} ${festival.dates.monthDisplay} ${festival.dates.yearTarget}`
                : 'Dates & Lineup TBA'}
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-mono-meta text-[10px] tracking-[0.18em] uppercase text-[#B68D45]">
              Venue
            </p>
            <p className="font-body text-sm font-semibold text-[#E4CC96]">
              NIT Agartala, Jirania
            </p>
          </div>
        </div>

        {/* Official Channels */}
        <div className="mt-6 w-full max-w-md flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-mono-meta text-[11px] tracking-[0.16em] uppercase text-[#9A8C70]">
          <a
            href={festival.links.instagram}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#E4CC96] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            Instagram
          </a>
          <a
            href={festival.links.youtube}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#E4CC96] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            YouTube
          </a>
          <a
            href={festival.links.facebook}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#E4CC96] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            Facebook
          </a>
          <a
            href={festival.links.officialWebsite}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#E4CC96] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            nita.ac.in
          </a>
        </div>
      </div>

      {/* Accessible Registration / Arenas Modal */}
      {modalMode !== 'none' && (
        <div
          className="fixed inset-0 z-50 bg-[#080706]/92 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={
            modalMode === 'register' ? 'Moksha X Registrations' : 'Explore Moksha X Arenas'
          }
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalMode('none')
          }}
        >
          <div className="editorial-surface max-w-xl w-full rounded-sm p-6 sm:p-9 relative my-auto">
            <button
              type="button"
              onClick={() => setModalMode('none')}
              aria-label="Close modal"
              className="btn-secondary-editorial absolute top-4 right-4 w-10 h-10 rounded-[3px] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {modalMode === 'register' ? (
              <div className="space-y-4 pr-10">
                <p className="font-mono-meta text-[11px] tracking-[0.18em] uppercase text-[#B68D45]">
                  Registration Portal Opening Soon
                </p>
                <h3 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.01em] text-[#E4CC96]">
                  Moksha X Passes &amp; Registrations
                </h3>
                <p className="font-body text-sm sm:text-[15px] text-[#BEB08F] leading-[1.72]">
                  Official delegate passes, campus entries, and event registrations for the 10th
                  edition of Moksha will open upon formal announcement by Gymkhana &amp; Board of
                  Cultural Committee, NIT Agartala.
                </p>
                <div className="pt-4 border-t border-[#80643B]/32 font-body text-xs text-[#9A8C70] space-y-1.5">
                  <p>
                    Official Enquiries:{' '}
                    <a
                      href={`mailto:${festival.links.contactEmail}`}
                      className="text-[#B68D45] hover:text-[#E4CC96] hover:underline font-medium"
                    >
                      {festival.links.contactEmail}
                    </a>
                  </p>
                  <p>Venue: National Institute of Technology Agartala, Jirania, Tripura</p>
                </div>
              </div>
            ) : (
              <div className="space-y-5 pr-8">
                <p className="font-mono-meta text-[11px] tracking-[0.18em] uppercase text-[#B68D45]">
                  Moksha X · Cultural Lineup
                </p>
                <h3 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.01em] text-[#E4CC96]">
                  Festival Arenas
                </h3>
                <div className="divide-y divide-[#80643B]/28 border-t border-[#80643B]/28 max-h-[55vh] overflow-y-auto pr-1">
                  {CULTURAL_ARENAS.map((ev) => (
                    <div key={ev.id} className="py-3.5 flex items-baseline justify-between gap-4">
                      <div className="flex items-baseline gap-3.5 min-w-0">
                        <span className="font-mono-meta text-[11px] text-[#B68D45] shrink-0">
                          {ev.index}
                        </span>
                        <p className="font-display font-semibold text-lg text-[#E4CC96] truncate">
                          {ev.title}
                        </p>
                      </div>
                      <p className="font-mono-meta text-[10px] tracking-[0.12em] uppercase text-[#9A8C70] shrink-0 hidden sm:block">
                        {ev.tag}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
