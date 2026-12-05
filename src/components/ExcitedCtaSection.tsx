import { useEffect, useState } from 'react'
import { ArrowUpRight, CalendarClock, X } from 'lucide-react'
import { CULTURAL_ARENAS, type FestivalConfigData } from '../config/festivalData'
import { useMagneticMotion } from '../hooks/useInteractiveMotion'
import { soundEngine } from '../engine/SoundEngine'

interface ExcitedCtaSectionProps {
  festival: FestivalConfigData
  onModalOpenChange?: (open: boolean) => void
}

export function ExcitedCtaSection({ festival, onModalOpenChange }: ExcitedCtaSectionProps) {
  const [modalMode, setModalMode] = useState<'none' | 'register' | 'events'>('none')
  const magneticRegister = useMagneticMotion(6)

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
      {/* Lower readability vignette while preserving unobstructed upper sky for the reborn Phoenix */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%]"
        style={{
          background:
            'linear-gradient(to top, rgba(7,9,18,0.95) 0%, rgba(7,9,18,0.58) 58%, transparent 100%)',
        }}
      />

      {/* Dedicated upper sky window so the reborn soaring Phoenix crowns the invitation on all viewports */}
      <div className="h-[34svh] sm:h-[38svh] lg:h-[40svh] shrink-0" />

      <div className="relative z-10 container-editorial max-w-4xl text-center flex flex-col items-center" data-reveal="up">
        <div className="inline-flex items-center gap-3 text-[10px] sm:text-[11px] tracking-[0.34em] uppercase text-amber-200/85 mb-4">
          <span className="font-editorial text-amber-300">IX</span>
          <span className="w-6 h-px bg-amber-300/40" aria-hidden="true" />
          <span>The Call of the Tenth Edition</span>
        </div>

        <h2 className="font-display text-[clamp(2.15rem,6.2vw,4.7rem)] font-bold leading-[1.04] tracking-[0.04em] text-[#f5efe6] text-balance drop-shadow-[0_12px_36px_rgba(0,0,0,0.88)]">
          ARE YOU EXCITED?
          <span className="block mt-2 gold-text-gradient">MOKSHA X IS CALLING.</span>
        </h2>

        <p className="mt-5 max-w-2xl font-serif-body italic text-lg sm:text-2xl text-[#f5efe6]/88">
          Ten editions. Countless memories. One unforgettable celebration under the NIT Agartala
          sky.
        </p>

        {/* Primary & Secondary Action Hierarchy */}
        <div className="mt-8 sm:mt-10 flex flex-wrap items-center justify-center gap-4 sm:gap-5">
          {festival.links.registerUrl.startsWith('#') ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiCue('cta')
                setModalMode('register')
              }}
              onMouseMove={magneticRegister.onMouseMove}
              onMouseLeave={magneticRegister.onMouseLeave}
              className="btn-primary-gold rounded-full px-7 sm:px-9 py-3.5 text-[11px] sm:text-xs font-semibold tracking-[0.2em] uppercase min-h-[50px] cursor-pointer whitespace-nowrap will-change-transform"
            >
              <span>Register for Moksha X</span>
              <ArrowUpRight className="w-4 h-4 text-[#FFB84A] shrink-0" />
            </button>
          ) : (
            <a
              href={festival.links.registerUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => soundEngine.playUiCue('cta')}
              onMouseMove={magneticRegister.onMouseMove}
              onMouseLeave={magneticRegister.onMouseLeave}
              className="btn-primary-gold rounded-full px-7 sm:px-9 py-3.5 text-[11px] sm:text-xs font-semibold tracking-[0.2em] uppercase min-h-[50px] whitespace-nowrap will-change-transform"
            >
              <span>Register for Moksha X</span>
              <ArrowUpRight className="w-4 h-4 text-[#FFB84A] shrink-0" />
            </a>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiCue('cta')
              setModalMode('events')
            }}
            className="btn-secondary-editorial rounded-full px-6 sm:px-8 py-3.5 text-[11px] sm:text-xs font-medium tracking-[0.2em] uppercase min-h-[50px] cursor-pointer whitespace-nowrap"
          >
            <span>Explore Arenas</span>
            <ArrowUpRight className="w-4 h-4 text-[#FFB84A] shrink-0" />
          </button>
        </div>

        {/* Official Channels */}
        <div className="mt-10 pt-6 border-t border-white/10 w-full max-w-lg flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[10px] sm:text-[11px] tracking-[0.26em] uppercase text-[#c9c5bc]/80">
          <a
            href={festival.links.instagram}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#fff3cf] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            Instagram
          </a>
          <span className="text-white/20" aria-hidden="true">
            ·
          </span>
          <a
            href={festival.links.youtube}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#fff3cf] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            YouTube
          </a>
          <span className="text-white/20" aria-hidden="true">
            ·
          </span>
          <a
            href={festival.links.facebook}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#fff3cf] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            Facebook
          </a>
          <span className="text-white/20" aria-hidden="true">
            ·
          </span>
          <a
            href={festival.links.officialWebsite}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#fff3cf] transition-colors py-2 min-h-[40px] inline-flex items-center"
          >
            nita.ac.in
          </a>
        </div>
      </div>

      {/* Accessible Registration / Arenas Modal */}
      {modalMode !== 'none' && (
        <div
          className="fixed inset-0 z-50 bg-[#070912]/90 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={
            modalMode === 'register' ? 'Moksha X Registrations' : 'Explore Moksha X Arenas'
          }
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalMode('none')
          }}
        >
          <div className="editorial-surface corner-frame max-w-xl w-full rounded-2xl p-6 sm:p-9 relative my-auto">
            <button
              type="button"
              onClick={() => setModalMode('none')}
              aria-label="Close modal"
              className="btn-secondary-editorial absolute top-4 right-4 w-11 h-11 rounded-full cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {modalMode === 'register' ? (
              <div className="space-y-4 pr-10">
                <div className="inline-flex items-center gap-2 text-[11px] tracking-[0.26em] uppercase text-amber-300">
                  <CalendarClock className="w-4 h-4 shrink-0" />
                  <span>Registration Portal Opening Soon</span>
                </div>
                <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#f5efe6]">
                  MOKSHA X PASSES &amp; REGISTRATIONS
                </h3>
                <p className="text-sm text-[#c9c5bc] leading-[1.7]">
                  Official delegate passes, campus entries, and event registrations for the 10th
                  edition of Moksha will open shortly upon formal announcement by Gymkhana &amp;
                  Board of Cultural Committee, NIT Agartala.
                </p>
                <div className="pt-4 border-t border-white/10 text-xs text-[#8b91a6] space-y-1.5">
                  <p>
                    Official Enquiries:{' '}
                    <a
                      href={`mailto:${festival.links.contactEmail}`}
                      className="text-amber-200 hover:underline"
                    >
                      {festival.links.contactEmail}
                    </a>
                  </p>
                  <p>Venue: National Institute of Technology Agartala, Jirania, Tripura</p>
                </div>
              </div>
            ) : (
              <div className="space-y-5 pr-8">
                <p className="text-[11px] tracking-[0.26em] uppercase text-amber-300">
                  Moksha X · Cultural Lineup
                </p>
                <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#f5efe6]">
                  FESTIVAL ARENAS
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[55vh] overflow-y-auto pr-1">
                  {CULTURAL_ARENAS.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
                    >
                      <span className="font-editorial text-[10px] tracking-[0.24em] text-amber-300/80">
                        {ev.index}
                      </span>
                      <p className="font-editorial text-sm text-[#fff3cf] mt-1">{ev.title}</p>
                      <p className="text-[11px] text-[#8b91a6] mt-1">{ev.tag}</p>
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
