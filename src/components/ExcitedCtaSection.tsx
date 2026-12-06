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
            'linear-gradient(to top, rgba(8, 6, 4, 0.97) 0%, rgba(8, 6, 4, 0.65) 58%, transparent 100%)',
        }}
      />

      {/* Dedicated upper sky window so the reborn soaring Phoenix crowns the invitation */}
      <div className="h-[34svh] sm:h-[38svh] lg:h-[40svh] shrink-0" />

      <div className="relative z-10 container-editorial max-w-4xl text-center flex flex-col items-center" data-reveal="up">
        <div className="inline-flex items-center gap-3 type-meta text-[#D8C5A5] mb-4">
          <span className="text-[#E8C98D] font-semibold">09</span>
          <span>Tenth Edition</span>
        </div>

        <h2 className="type-major text-[#FFF0D6] text-balance">
          Moksha X <span className="text-gold">is calling.</span>
        </h2>

        {/* Primary Antique Gold & Secondary Deep Charcoal Action Hierarchy */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4 sm:gap-5">
          {festival.links.registerUrl.startsWith('#') ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiCue('cta')
                setModalMode('register')
              }}
              className="btn-primary-gold rounded-[3px] px-7 sm:px-8 py-3.5 text-xs sm:text-sm font-bold tracking-[0.04em] uppercase min-h-[48px] cursor-pointer whitespace-nowrap"
            >
              <span>Register</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <a
              href={festival.links.registerUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => soundEngine.playUiCue('cta')}
              className="btn-primary-gold rounded-[3px] px-7 sm:px-8 py-3.5 text-xs sm:text-sm font-bold tracking-[0.04em] uppercase min-h-[48px] whitespace-nowrap"
            >
              <span>Register</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </a>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiCue('cta')
              setModalMode('events')
            }}
            className="btn-secondary-editorial rounded-[3px] px-6 sm:px-7 py-3.5 text-xs sm:text-sm font-semibold tracking-[0.04em] uppercase min-h-[48px] cursor-pointer whitespace-nowrap"
          >
            <span>Arenas</span>
            <ArrowUpRight className="w-4 h-4 text-[#E8C98D] shrink-0" />
          </button>
        </div>

        {/* Honest Festival Participation & Logistics Strip */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 w-full max-w-2xl border-t border-b border-[#A98743]/35 py-5 text-left sm:text-center">
          <div className="space-y-1">
            <p className="type-meta text-[#E8C98D]">
              Edition
            </p>
            <p className="font-body text-sm font-semibold text-[#FFF0D6]">
              {festival.edition.subtitle}
            </p>
          </div>
          <div className="space-y-1">
            <p className="type-meta text-[#E8C98D]">
              Schedule
            </p>
            <p className="font-body text-sm font-semibold text-[#FFF0D6]">
              {festival.dates.isConfirmed
                ? `${festival.dates.dayDisplay} ${festival.dates.monthDisplay} ${festival.dates.yearTarget}`
                : 'Dates & Lineup TBA'}
            </p>
          </div>
          <div className="space-y-1">
            <p className="type-meta text-[#E8C98D]">
              Venue
            </p>
            <p className="font-body text-sm font-semibold text-[#FFF0D6]">
              NIT Agartala, Jirania
            </p>
          </div>
        </div>

        {/* Official Channels */}
        <div className="mt-6 w-full max-w-md flex flex-wrap items-center justify-center gap-x-6 gap-y-2 type-meta text-[#D8C5A5]">
          <a
            href={festival.links.instagram}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#FFF0D6] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            Instagram
          </a>
          <a
            href={festival.links.youtube}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#FFF0D6] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            YouTube
          </a>
          <a
            href={festival.links.facebook}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#FFF0D6] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            Facebook
          </a>
          <a
            href={festival.links.officialWebsite}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#FFF0D6] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            nita.ac.in
          </a>
        </div>
      </div>

      {/* Accessible Registration / Arenas Modal */}
      {modalMode !== 'none' && (
        <div
          className="fixed inset-0 z-50 bg-[#080604]/92 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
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
                <p className="type-meta text-[#E8C98D]">
                  Registrations Opening Soon
                </p>
                <h3 className="type-section text-[#FFF0D6]">
                  Moksha X Registrations
                </h3>
                <p className="type-body text-[#D8C5A5]">
                  Delegate passes and event registrations open upon official announcement by
                  Gymkhana &amp; Board of Cultural Committee, NIT Agartala.
                </p>
                <div className="pt-4 border-t border-[#A98743]/32 font-body text-xs text-[#D8C5A5] space-y-1.5">
                  <p>
                    Enquiries:{' '}
                    <a
                      href={`mailto:${festival.links.contactEmail}`}
                      className="text-[#E8C98D] hover:text-[#FFF0D6] hover:underline font-medium"
                    >
                      {festival.links.contactEmail}
                    </a>
                  </p>
                  <p>NIT Agartala, Jirania, Tripura</p>
                </div>
              </div>
            ) : (
              <div className="space-y-5 pr-8">
                <p className="type-meta text-[#E8C98D]">
                  Moksha X · Arenas
                </p>
                <h3 className="type-section text-[#FFF0D6]">
                  Festival Arenas
                </h3>
                <div className="divide-y divide-[#A98743]/28 border-t border-[#A98743]/28 max-h-[55vh] overflow-y-auto pr-1">
                  {CULTURAL_ARENAS.map((ev) => (
                    <div key={ev.id} className="py-3.5 flex items-baseline justify-between gap-4">
                      <div className="flex items-baseline gap-3.5 min-w-0">
                        <span className="type-meta text-[#E8C98D] shrink-0 tabular-nums">
                          {ev.index}
                        </span>
                        <p className="font-display font-medium text-lg text-[#FFF0D6] truncate">
                          {ev.title}
                        </p>
                      </div>
                      <p className="type-meta text-[#D8C5A5] shrink-0 hidden sm:block">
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
