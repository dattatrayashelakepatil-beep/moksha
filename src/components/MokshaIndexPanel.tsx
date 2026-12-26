import { ArrowUpRight, Compass, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { UNIVERSE_STATIONS, type UniverseStationId } from '../engine/FlightUniverseTimeline'
import { soundEngine } from '../engine/SoundEngine'

interface MokshaIndexPanelProps {
  activeStationId: UniverseStationId
  onSelectStation: (stationId: UniverseStationId, openInteractive: boolean) => void
}

export function MokshaIndexRail({
  visible,
  onOpenFullIndex,
}: {
  visible: boolean
  onOpenFullIndex: () => void
}) {
  return (
    <>
      {/* Tablet / Mobile Compact Editorial Index Trigger (Unobstructed Center) */}
      <div
        className={`lg:hidden fixed top-20 right-3 sm:right-5 z-20 transition-all duration-500 ${
          visible
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-2 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiCue('chapter')
            onOpenFullIndex()
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-[5px] border border-[#A98743]/45 bg-[#0A0705]/82 backdrop-blur-md text-[#FFF0D6] hover:border-[#FFC15A] font-mono text-[10px] uppercase tracking-[0.18em] cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 text-[#FFC15A]" aria-hidden="true" />
          <span>Index · 01–08</span>
        </button>
      </div>
    </>
  )
}

export function MokshaIndexOverlay({
  open,
  activeStationId,
  onClose,
  onSelectStation,
}: MokshaIndexPanelProps & {
  open: boolean
  onClose: () => void
}) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!open) return undefined
    window.requestAnimationFrame(() => closeBtnRef.current?.focus())
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MOKSHA X Editorial Index"
      data-lenis-prevent
      className="pointer-events-auto fixed inset-0 z-[135] bg-[#080604]/90 backdrop-blur-xl overflow-y-auto p-5 sm:p-10 lg:p-14"
    >
      <div className="max-w-5xl mx-auto min-h-full flex flex-col justify-between gap-8">
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#A98743]/25">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#FFC15A]">
              MOKSHA X · NAVIGATION INSTALLATION
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-4xl text-[#FFF0D6]">
              THE UNIVERSE INDEX
            </h2>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close MOKSHA X Index"
            className="inline-flex items-center justify-center w-11 h-11 rounded-[5px] border border-[#A98743]/40 bg-[#140E0A] text-[#FFF0D6] hover:border-[#FFC15A] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <nav
          aria-label="All MOKSHA X sections"
          className="grid grid-cols-1 md:grid-cols-2 gap-x-10 divide-y divide-[#A98743]/18 border-y border-[#A98743]/18"
        >
          {UNIVERSE_STATIONS.map((st, idx) => {
            const num = String(idx + 1).padStart(2, '0')
            const isCurrent = st.id === activeStationId
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  soundEngine.playUiCue('chapter')
                  onClose()
                  onSelectStation(st.id, st.id !== 'home')
                }}
                aria-current={isCurrent ? 'location' : undefined}
                className="group py-4 sm:py-5 px-2 flex items-center justify-between gap-4 text-left hover:bg-[#D95C18]/10 transition-colors cursor-pointer"
              >
                <div className="flex items-baseline gap-4 min-w-0">
                  <span className="font-mono text-sm sm:text-base text-[#FFC15A] tabular-nums shrink-0">
                    {num}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-xl sm:text-2xl text-[#FFF0D6] tracking-[0.08em] uppercase group-hover:text-[#FFC15A] transition-colors">
                      {st.navLabel}
                    </p>
                    <p className="mt-0.5 font-body text-xs sm:text-sm text-[#D8C5A5]/75 truncate">
                      {st.title} · {st.subtitle}
                    </p>
                  </div>
                </div>
                <ArrowUpRight
                  className="w-5 h-5 text-[#E8C98D]/70 group-hover:text-[#FFC15A] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0"
                  aria-hidden="true"
                />
              </button>
            )
          })}
        </nav>

        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#D8C5A5]/65">
          Select any destination to fly the Phoenix smoothly into its interactive view, or press Escape to return.
        </p>
      </div>
    </div>
  )
}
