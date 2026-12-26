import { ArrowLeft, ArrowRight, Bookmark, Camera, ExternalLink, Feather, Home, Mail, MapPin, Maximize2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { COMPETITIONS } from '../config/competitionsData'
import { GYMKHANA_CONTACTS } from '../config/contactData'
import { MAIN_EVENTS } from '../config/eventsData'
import type { FestivalConfigData } from '../config/festivalData'
import { FESTIVAL_STATS } from '../config/festivalData'
import {
  GALLERY_CATEGORIES,
  GALLERY_PHOTOS,
  type GalleryCategory,
} from '../config/galleryData'
import { HISTORICAL_ARTISTS } from '../config/historicalArtistsData'
import { MERCHANDISE_PRODUCTS } from '../config/merchandiseData'
import type { MyPlanItem } from '../config/myPlan'
import { UNIVERSE_STATIONS, type UniverseStationId } from '../engine/FlightUniverseTimeline'
import { soundEngine } from '../engine/SoundEngine'
import { useRouter } from '../router/RouterContext'
import { AnimatedCounter } from './ui/AnimatedCounter'
import { MokshaButton } from './ui/MokshaButton'

export interface DecadeEditionItem {
  roman: string
  title: string
  year: string
  milestone: string
  featuredArtist?: string
}

const DECADE_EDITIONS: readonly DecadeEditionItem[] = [
  { roman: 'I', title: 'MOKSHA I', year: 'Archive', milestone: 'Inaugural edition of NIT Agartala’s annual cultural festival.' },
  { roman: 'II', title: 'MOKSHA II', year: 'Archive', milestone: 'Early campus edition · Archive record pending.' },
  { roman: 'III', title: 'MOKSHA III', year: 'Archive', milestone: 'Early campus edition · Archive record pending.' },
  { roman: 'IV', title: 'MOKSHA IV', year: 'Pre-2015', milestone: 'Featured in NIT Agartala cultural archives.', featuredArtist: 'Vishal Dadlani · Sona Mohapatra' },
  { roman: 'V', title: 'MOKSHA V', year: 'Pre-2015', milestone: 'Keynote & spoken-word cultural archive.', featuredArtist: 'Chetan Bhagat · Dr. Kumar Vishwas' },
  { roman: 'VI', title: 'MOKSHA VI', year: '2019', milestone: 'Pro-Nite Concert & Acoustic Headline Set.', featuredArtist: "Nikhil D'Souza" },
  { roman: 'VII', title: 'MOKSHA VII', year: 'Archive', milestone: 'Campus cultural edition · Archive record pending.' },
  { roman: 'VIII', title: 'MOKSHA VIII', year: 'Archive', milestone: 'Campus cultural edition · Archive record pending.' },
  { roman: 'IX', title: 'MOKSHA IX', year: '2025', milestone: 'Live hip-hop headline concert at NIT Agartala.', featuredArtist: 'Yashraj' },
  { roman: 'X', title: 'MOKSHA X', year: '2026', milestone: 'The tenth edition — A Decade of Culture.' },
]

interface UniverseSectionViewProps {
  stationId: UniverseStationId
  festival: FestivalConfigData
  initialArtistIndex?: number
  initialLegacyIndex?: number
  initialFestivalTab?: 'events' | 'competitions' | 'merch'
  isPlanSaved: (id: string) => boolean
  onTogglePlan: (item: MyPlanItem) => boolean
  onBackToJourney: () => void
  onSelectStation: (stationId: UniverseStationId) => void
  onOpenIndex: () => void
  onRegisterClick: () => void
  onFlyBirdClick?: () => void
  flyBirdAvailable?: boolean
  onOpenLightbox: (index: number, category: GalleryCategory) => void
}

export function UniverseSectionView({
  stationId,
  festival,
  initialArtistIndex = 0,
  initialLegacyIndex = DECADE_EDITIONS.length - 1,
  initialFestivalTab = 'events',
  isPlanSaved,
  onTogglePlan,
  onBackToJourney,
  onSelectStation,
  onOpenIndex,
  onRegisterClick,
  onFlyBirdClick,
  flyBirdAvailable = false,
  onOpenLightbox,
}: UniverseSectionViewProps) {
  const { navigate } = useRouter()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const backBtnRef = useRef<HTMLButtonElement | null>(null)

  const [festivalTab, setFestivalTab] = useState<'events' | 'competitions' | 'merch'>(initialFestivalTab)
  const [selectedEventIdx, setSelectedEventIdx] = useState(0)
  const [artistIndex, setArtistIndex] = useState(initialArtistIndex)
  const [failedPortraits, setFailedPortraits] = useState<Record<string, boolean>>({})
  const [legacyIndex, setLegacyIndex] = useState(initialLegacyIndex)
  const [galleryCategory, setGalleryCategory] = useState<GalleryCategory>('All')

  useEffect(() => {
    window.requestAnimationFrame(() => backBtnRef.current?.focus())
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onBackToJourney()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBackToJourney])

  const stationMeta = useMemo(
    () => UNIVERSE_STATIONS.find((s) => s.id === stationId) ?? UNIVERSE_STATIONS[1],
    [stationId]
  )

  const stationPos = useMemo(
    () => UNIVERSE_STATIONS.findIndex((s) => s.id === stationId),
    [stationId]
  )
  const prevStation = stationPos > 1 ? UNIVERSE_STATIONS[stationPos - 1] : null
  const nextStation =
    stationPos >= 0 && stationPos < UNIVERSE_STATIONS.length - 1
      ? UNIVERSE_STATIONS[stationPos + 1]
      : null

  const activeEvent = MAIN_EVENTS[selectedEventIdx] ?? MAIN_EVENTS[0]
  const activeArtist = HISTORICAL_ARTISTS[artistIndex] ?? HISTORICAL_ARTISTS[0]
  const activeArtistTr = activeArtist.portraitTreatment
  const showPortrait =
    Boolean(activeArtist.hasLocalPhoto && activeArtist.imageUrl) &&
    !failedPortraits[activeArtist.id]
  const activeEdition = DECADE_EDITIONS[legacyIndex] ?? DECADE_EDITIONS[DECADE_EDITIONS.length - 1]

  const filteredPhotos = useMemo(() => {
    if (galleryCategory === 'All') return GALLERY_PHOTOS
    return GALLERY_PHOTOS.filter((p) => p.category === galleryCategory)
  }, [galleryCategory])

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={`${stationMeta.title} interactive view`}
      data-lenis-prevent
      className="pointer-events-auto fixed inset-0 z-30 pt-20 pb-[max(1.5rem,env(safe-area-inset-bottom))] px-4 sm:px-8 lg:px-12 overflow-y-auto bg-gradient-to-b from-[#080604]/82 via-[#080604]/72 to-[#080604]/88 backdrop-blur-md"
    >
      <div className="max-w-6xl mx-auto min-h-full flex flex-col justify-between gap-6">
        {/* TOP ACTION BAR: BACK TO JOURNEY + INDEX + SECTION STEPPER */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#A98743]/25">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              ref={backBtnRef}
              type="button"
              onClick={() => {
                soundEngine.playUiCue('chapter')
                onBackToJourney()
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-[5px] border border-[#FFC15A]/55 bg-[#140E0A]/90 text-[#FFF0D6] hover:border-[#FFC15A] hover:bg-[#1E140D] font-mono text-[11px] uppercase tracking-[0.14em] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#FFC15A]" aria-hidden="true" />
              <span>Back to Journey</span>
            </button>

            <button
              type="button"
              onClick={onOpenIndex}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-[5px] border border-[#A98743]/35 bg-[#0C0806]/80 text-[#E8C98D] hover:text-[#FFF0D6] hover:border-[#E8C98D]/65 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors cursor-pointer"
            >
              <span>Index</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {prevStation && (
              <button
                type="button"
                onClick={() => onSelectStation(prevStation.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-[5px] border border-[#A98743]/28 bg-[#0C0806]/75 text-[#D8C5A5] hover:text-[#FFF0D6] hover:border-[#FFC15A]/55 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{prevStation.navLabel}</span>
              </button>
            )}
            {nextStation && (
              <button
                type="button"
                onClick={() => onSelectStation(nextStation.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-[5px] border border-[#A98743]/28 bg-[#0C0806]/75 text-[#D8C5A5] hover:text-[#FFF0D6] hover:border-[#FFC15A]/55 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer"
              >
                <span className="hidden sm:inline">{nextStation.navLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* SECTION HEADER */}
        <header className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#FFC15A]">
            {String(stationMeta.index + 1).padStart(2, '0')} · {stationMeta.navLabel}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[#FFF0D6] leading-[1.06]">
            {stationMeta.title}
          </h2>
          <p className="font-body text-sm sm:text-base text-[#D8C5A5]/85 max-w-2xl">
            {stationMeta.subtitle}
          </p>
        </header>

        {/* ================================================================= */}
        {/* BESPOKE INTERACTIVE CONTENT PER SECTION                           */}
        {/* ================================================================= */}
        <div className="flex-1 py-2">
          {/* 1. ABOUT — EDITORIAL MANIFESTO & MONUMENTAL METRICS */}
          {stationId === 'about' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="lg:col-span-7 space-y-6">
                <p className="font-display text-xl sm:text-2xl text-[#FFF0D6] leading-relaxed">
                  Ten editions of music, theatre, fashion, and campus culture at the National Institute of Technology Agartala.
                </p>
                <p className="font-body text-sm sm:text-base text-[#D8C5A5]/85 leading-relaxed">
                  Organised by the Gymkhana &amp; Board of Cultural Committee, MOKSHA X marks a decade of Northeast India’s flagship college cultural festival — uniting artists, student collectives, and thousands of visitors across three nights in Jirania.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <MokshaButton
                    variant="primary"
                    size="md"
                    onClick={() => onSelectStation('events')}
                    className="uppercase tracking-[0.14em]"
                  >
                    Explore Events
                    <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
                  </MokshaButton>
                  <MokshaButton
                    variant="secondary"
                    size="md"
                    onClick={() => onSelectStation('visit')}
                    className="uppercase tracking-[0.14em]"
                  >
                    Campus &amp; Passes
                  </MokshaButton>
                </div>
              </div>

              <div className="lg:col-span-5 divide-y divide-[#A98743]/22 border-y border-[#A98743]/22">
                {FESTIVAL_STATS.map((stat) => (
                  <div
                    key={stat.id}
                    className="py-4 flex items-baseline justify-between gap-4"
                  >
                    <span className="font-mono text-xs uppercase tracking-[0.14em] text-[#D8C5A5]/80">
                      {stat.label}
                    </span>
                    <span className="font-display text-2xl sm:text-3xl text-[#FFC15A] tabular-nums">
                      {stat.value !== null ? (
                        <>
                          <AnimatedCounter target={stat.value} fallback={stat.displayFallback} />
                          {stat.id === 'footfall' ? '+' : ''}
                        </>
                      ) : (
                        stat.displayFallback
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. EVENTS — INTERACTIVE PROGRAM, COMPETITIONS & MERCH */}
          {stationId === 'events' && (
            <div className="space-y-6">
              <div
                className="flex flex-wrap items-center gap-2 border-b border-[#A98743]/20 pb-3"
                role="tablist"
                aria-label="Festival program categories"
              >
                {(
                  [
                    { id: 'events', label: `Main Events (${MAIN_EVENTS.length})` },
                    { id: 'competitions', label: `Competitions (${COMPETITIONS.length})` },
                    { id: 'merch', label: `Merchandise (${MERCHANDISE_PRODUCTS.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={festivalTab === tab.id}
                    onClick={() => {
                      soundEngine.playUiCue('chapter')
                      setFestivalTab(tab.id)
                    }}
                    className={`px-4 py-2 min-h-[40px] rounded-[5px] font-mono text-xs uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                      festivalTab === tab.id
                        ? 'bg-[#D95C18]/25 border-[#FFC15A]/75 text-[#FFF0D6]'
                        : 'border-[#A98743]/25 text-[#D8C5A5]/80 hover:text-[#FFF0D6]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {festivalTab === 'events' && activeEvent && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-5 divide-y divide-[#A98743]/20 border-y border-[#A98743]/20">
                    {MAIN_EVENTS.map((ev, idx) => {
                      const active = idx === selectedEventIdx
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEventIdx(idx)}
                          aria-current={active ? 'true' : undefined}
                          className={`w-full text-left py-3.5 px-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#D95C18]/18 text-[#FFF0D6]'
                              : 'text-[#D8C5A5]/80 hover:bg-[#A98743]/10 hover:text-[#FFF0D6]'
                          }`}
                        >
                          <div>
                            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E8C98D]">
                              {String(idx + 1).padStart(2, '0')} · {ev.category}
                            </p>
                            <p className="font-display text-lg text-[#FFF0D6]">{ev.title}</p>
                          </div>
                          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#FFC15A] shrink-0">
                            {ev.statusLabel}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <div className="lg:col-span-7 p-6 sm:p-8 border border-[#A98743]/30 bg-[#0E0906]/78 rounded-sm space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#FFC15A]">
                        {activeEvent.category} · {activeEvent.statusLabel}
                      </span>
                      <span className="font-mono text-xs text-[#D8C5A5]/75">
                        {activeEvent.venue} · {activeEvent.schedule}
                      </span>
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl text-[#FFF0D6]">
                      {activeEvent.title}
                    </h3>
                    <p className="font-body text-sm sm:text-base text-[#D8C5A5]/88 leading-relaxed">
                      {activeEvent.shortDescription}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <MokshaButton
                        variant="primary"
                        size="md"
                        onClick={() => navigate(`/events/${activeEvent.slug}`)}
                        className="uppercase tracking-[0.12em] !rounded-[3px]"
                      >
                        Open Event Page
                        <ExternalLink className="w-4 h-4 ml-1.5" aria-hidden="true" />
                      </MokshaButton>
                      <button
                        type="button"
                        onClick={() =>
                          onTogglePlan({
                            id: `arena:${activeEvent.slug}`,
                            kind: 'arena',
                            title: activeEvent.title,
                            subtitle: activeEvent.category,
                            venue: activeEvent.venue,
                            time: activeEvent.schedule,
                            sectionId: 'events',
                          })
                        }
                        className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-[3px] font-mono text-xs uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                          isPlanSaved(`arena:${activeEvent.slug}`)
                            ? 'bg-[#A98743]/25 border-[#FFC15A]/70 text-[#FFF0D6]'
                            : 'border-[#A98743]/35 text-[#D8C5A5] hover:text-[#FFF0D6]'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {isPlanSaved(`arena:${activeEvent.slug}`) ? 'Saved in My Plan' : 'Save to My Plan'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {festivalTab === 'competitions' && (
                <div className="space-y-4">
                  <div className="divide-y divide-[#A98743]/20 border-y border-[#A98743]/20">
                    {COMPETITIONS.map((comp) => {
                      const planId = `comp:${comp.slug}`
                      const saved = isPlanSaved(planId)
                      return (
                        <div
                          key={comp.id}
                          className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 max-w-xl">
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E8C98D]">
                                {comp.category}
                              </span>
                              <span className="font-mono text-[10px] text-[#FFC15A]">
                                {comp.registrationStatusLabel}
                              </span>
                            </div>
                            <h3 className="font-display text-xl text-[#FFF0D6]">{comp.title}</h3>
                            <p className="text-xs sm:text-sm text-[#D8C5A5]/80">{comp.shortIntro}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <MokshaButton
                              variant="secondary"
                              size="sm"
                              onClick={() => navigate(comp.route)}
                              className="uppercase tracking-[0.1em]"
                            >
                              Details
                            </MokshaButton>
                            <MokshaButton
                              variant="primary"
                              size="sm"
                              onClick={() => navigate(`${comp.route}?register=1`)}
                              className="uppercase tracking-[0.1em]"
                            >
                              Register
                            </MokshaButton>
                            <button
                              type="button"
                              onClick={() =>
                                onTogglePlan({
                                  id: planId,
                                  kind: 'competition',
                                  title: comp.title,
                                  subtitle: comp.category,
                                  sectionId: 'events',
                                })
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-[5px] font-mono text-[10px] uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
                                saved
                                  ? 'bg-[#A98743]/25 border-[#FFC15A]/70 text-[#FFF0D6]'
                                  : 'border-[#A98743]/30 text-[#D8C5A5] hover:text-[#FFF0D6]'
                              }`}
                            >
                              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{saved ? 'Saved' : 'Plan'}</span>
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="flex justify-end">
                    <MokshaButton
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate('/competitions')}
                      className="uppercase tracking-[0.12em]"
                    >
                      View All Competitions
                    </MokshaButton>
                  </div>
                </div>
              )}

              {festivalTab === 'merch' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {MERCHANDISE_PRODUCTS.map((item) => (
                      <div
                        key={item.id}
                        className="border-t border-[#A98743]/35 pt-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <span className="font-mono text-xs uppercase tracking-[0.14em] text-[#FFC15A]">
                            {item.priceDisplay}
                          </span>
                          <h3 className="font-display text-xl text-[#FFF0D6]">{item.name}</h3>
                          <p className="text-xs sm:text-sm text-[#D8C5A5]/82">{item.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(`/merchandise/order?product=${item.id}`)}
                          className="font-mono text-xs uppercase tracking-[0.12em] text-[#FFC15A] hover:text-[#FFF0D6] text-left py-2 cursor-pointer"
                        >
                          Order Details →
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <MokshaButton
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate('/merchandise')}
                      className="uppercase tracking-[0.12em]"
                    >
                      Open Merchandise Lookbook
                    </MokshaButton>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. ARTISTS — MUSEUM EXHIBITION SPOTLIGHT + ROSTER */}
          {stationId === 'artists' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center border border-[#A98743]/30 bg-[#0E0906]/82 p-5 rounded-sm">
                <div className="sm:col-span-6 aspect-[4/5] relative rounded-sm overflow-hidden border border-[#A98743]/35 bg-[#100B08]">
                  {showPortrait && activeArtist.imageUrl ? (
                    <>
                      <img
                        src={activeArtist.imageUrl}
                        alt={`${activeArtist.name} — ${activeArtist.editionLabel}`}
                        onError={() =>
                          setFailedPortraits((prev) => ({ ...prev, [activeArtist.id]: true }))
                        }
                        style={{
                          objectPosition: `${activeArtistTr?.focusX ?? 50}% ${activeArtistTr?.focusY ?? 15}%`,
                          filter: activeArtistTr
                            ? `brightness(${activeArtistTr.exposure}) contrast(${activeArtistTr.contrast}) saturate(${activeArtistTr.saturate})`
                            : undefined,
                          transform:
                            activeArtistTr && activeArtistTr.zoom > 1
                              ? `scale(${activeArtistTr.zoom})`
                              : undefined,
                        }}
                        className="w-full h-full object-cover"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background:
                            'radial-gradient(circle at 50% 38%, transparent 45%, rgba(8, 6, 4, 0.45) 100%)',
                        }}
                      />
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                      <span className="font-display text-4xl text-[#E8C98D]">
                        {activeArtist.monogram}
                      </span>
                      <span className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#D8C5A5]/70">
                        Archive Emblem
                      </span>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-6 space-y-3">
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#FFC15A]">
                    {activeArtist.editionLabel}
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl text-[#FFF0D6]">
                    {activeArtist.name}
                  </h3>
                  <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#E8C98D]">
                    {activeArtist.role}
                  </p>
                  <p className="font-body text-xs sm:text-sm text-[#D8C5A5]/85 leading-relaxed">
                    {activeArtist.note}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onTogglePlan({
                        id: `artist:${activeArtist.id}`,
                        kind: 'artist',
                        title: activeArtist.name,
                        subtitle: `${activeArtist.editionLabel} · ${activeArtist.role}`,
                        sectionId: 'artists',
                      })
                    }
                    className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-[3px] font-mono text-[11px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                      isPlanSaved(`artist:${activeArtist.id}`)
                        ? 'bg-[#A98743]/25 border-[#FFC15A]/70 text-[#FFF0D6]'
                        : 'border-[#A98743]/35 text-[#D8C5A5] hover:text-[#FFF0D6]'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isPlanSaved(`artist:${activeArtist.id}`) ? 'Saved in Plan' : 'Save Artist'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#D8C5A5]/75">
                  Past Performers Roster (2012–2025) · 2026 Lineup TBA
                </p>
                <div className="divide-y divide-[#A98743]/20 border-y border-[#A98743]/20">
                  {HISTORICAL_ARTISTS.map((a, idx) => {
                    const selected = idx === artistIndex
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setArtistIndex(idx)}
                        aria-current={selected ? 'true' : undefined}
                        className={`w-full text-left py-2.5 px-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#D95C18]/20 text-[#FFF0D6]'
                            : 'text-[#D8C5A5]/82 hover:bg-[#A98743]/10 hover:text-[#FFF0D6]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-xs text-[#FFC15A] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="font-display text-base truncate">{a.name}</span>
                        </div>
                        <span className="font-mono text-[11px] text-[#E8C98D] shrink-0">
                          {a.year}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 4. LEGACY — DECADE ARCHIVE TIMELINE */}
          {stationId === 'legacy' && (
            <div className="space-y-8">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 border-b border-[#A98743]/20">
                {DECADE_EDITIONS.map((ed, idx) => (
                  <button
                    key={ed.roman}
                    type="button"
                    onClick={() => setLegacyIndex(idx)}
                    aria-current={idx === legacyIndex ? 'true' : undefined}
                    className={`min-w-[48px] min-h-[42px] px-3 rounded-[5px] font-display text-sm border transition-colors cursor-pointer ${
                      idx === legacyIndex
                        ? 'bg-[#D95C18]/28 border-[#FFC15A] text-[#FFF0D6]'
                        : 'border-[#A98743]/25 text-[#D8C5A5]/80 hover:text-[#FFF0D6]'
                    }`}
                  >
                    {ed.roman}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-4 flex items-center justify-center py-6 border border-[#A98743]/25 bg-[#0C0806]/65 rounded-sm">
                  <span className="font-display text-7xl sm:text-8xl text-gold leading-none">
                    {activeEdition.roman}
                  </span>
                </div>
                <div className="md:col-span-8 space-y-3">
                  <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#FFC15A]">
                    Edition {activeEdition.roman} · {activeEdition.year}
                  </p>
                  <h3 className="font-display text-3xl sm:text-4xl text-[#FFF0D6]">
                    {activeEdition.title}
                  </h3>
                  <p className="font-body text-base text-[#D8C5A5]/90 leading-relaxed">
                    {activeEdition.milestone}
                  </p>
                  {activeEdition.featuredArtist && (
                    <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#E8C98D]">
                      Featured: {activeEdition.featuredArtist}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 5. GALLERY — MEMORY UNIVERSE MOSAIC */}
          {stationId === 'gallery' && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {GALLERY_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGalleryCategory(cat)}
                    className={`px-3.5 py-2 min-h-[38px] rounded-[5px] font-mono text-xs uppercase tracking-[0.12em] whitespace-nowrap border transition-colors cursor-pointer ${
                      galleryCategory === cat
                        ? 'bg-[#D95C18]/25 border-[#FFC15A]/75 text-[#FFF0D6]'
                        : 'border-[#A98743]/25 text-[#D8C5A5]/80 hover:text-[#FFF0D6]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredPhotos.map((photo, idx) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => onOpenLightbox(idx, galleryCategory)}
                    className="group text-left border-t border-[#A98743]/35 bg-[#0C0806]/65 p-4 hover:border-[#FFC15A] transition-colors flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E8C98D]">
                        {photo.category} · {photo.edition}
                      </span>
                      <Maximize2
                        className="w-4 h-4 text-[#D8C5A5]/60 group-hover:text-[#FFC15A]"
                        aria-hidden="true"
                      />
                    </div>
                    {photo.imageUrl ? (
                      <img
                        src={photo.imageUrl}
                        alt={photo.title}
                        className="w-full h-36 object-cover rounded-sm"
                      />
                    ) : (
                      <div className="w-full h-24 border border-dashed border-[#A98743]/25 rounded-sm flex items-center justify-center">
                        <Camera className="w-5 h-5 text-[#FFC15A]/70" aria-hidden="true" />
                      </div>
                    )}
                    <div>
                      <h3 className="font-display text-lg text-[#FFF0D6]">{photo.title}</h3>
                      <p className="text-xs text-[#D8C5A5]/80 mt-1">{photo.caption}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 6. VISIT — CAMPUS SANCTUARY & PASSES */}
          {stationId === 'visit' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 space-y-5">
                <div className="flex items-start gap-3 text-sm sm:text-base text-[#D8C5A5]/90">
                  <MapPin className="w-5 h-5 text-[#FFC15A] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-display text-xl text-[#FFF0D6]">
                      National Institute of Technology Agartala
                    </p>
                    <p className="mt-1 text-sm text-[#D8C5A5]/80">
                      Barjala, Jirania, Tripura 799046 · Gymkhana &amp; Board of Cultural Committee
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <MokshaButton
                    variant="primary"
                    size="md"
                    onClick={() => navigate('/register/passes')}
                    className="uppercase tracking-[0.12em]"
                  >
                    External Passes
                  </MokshaButton>
                  <MokshaButton
                    variant="secondary"
                    size="md"
                    onClick={() => navigate('/register')}
                    className="uppercase tracking-[0.12em]"
                  >
                    All Registration
                  </MokshaButton>
                </div>
              </div>

              <div className="lg:col-span-6 divide-y divide-[#A98743]/22 border-y border-[#A98743]/22">
                {GYMKHANA_CONTACTS.map((c) => (
                  <div
                    key={c.id}
                    className="py-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#FFC15A]">
                        {c.roleBadge}
                      </p>
                      <p className="font-display text-lg text-[#FFF0D6]">{c.name}</p>
                    </div>
                    {c.email && (
                      <a
                        href={`mailto:${c.email}`}
                        className="inline-flex items-center gap-1.5 font-mono text-xs text-[#E8C98D] hover:text-[#FFF0D6]"
                      >
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{c.email}</span>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. CLOSING HORIZON — FINAL DESTINATION */}
          {stationId === 'closing' && (
            <div className="py-8 max-w-2xl space-y-6">
              <p className="font-body text-base sm:text-lg text-[#D8C5A5]/90 leading-relaxed">
                {festival.dates.note}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <MokshaButton
                  variant="primary"
                  size="lg"
                  onClick={() => {
                    soundEngine.playUiCue('cta')
                    onRegisterClick()
                  }}
                  className="uppercase tracking-[0.14em]"
                >
                  Register Now
                </MokshaButton>
                {flyBirdAvailable && onFlyBirdClick && (
                  <MokshaButton
                    variant="special"
                    size="lg"
                    onClick={() => {
                      soundEngine.playUiCue('chapter')
                      onFlyBirdClick()
                    }}
                    className="uppercase tracking-[0.14em]"
                  >
                    <Feather className="w-4 h-4 mr-1.5" aria-hidden="true" />
                    Fly the Moksha Bird
                  </MokshaButton>
                )}
                <MokshaButton
                  variant="secondary"
                  size="lg"
                  onClick={() => onSelectStation('home')}
                  className="uppercase tracking-[0.14em]"
                >
                  <Home className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  Return to Origin
                </MokshaButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
