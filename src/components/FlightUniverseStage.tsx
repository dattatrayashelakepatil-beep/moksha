import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ArrowDown,
  ArrowUpRight,
  Bookmark,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Feather,
  Home,
  Mail,
  MapPin,
  Maximize2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react'
import {
  UNIVERSE_STATIONS,
  getUniverseStationAt,
  type UniverseStationId,
} from '../engine/FlightUniverseTimeline'
import { devicePerformanceManager } from '../engine/DevicePerformanceManager'
import { soundEngine } from '../engine/SoundEngine'
import type { QualityPreference } from '../engine/types'
import { useRouter } from '../router/RouterContext'
import { FESTIVAL_STATS, type FestivalConfigData } from '../config/festivalData'
import { MAIN_EVENTS } from '../config/eventsData'
import { COMPETITIONS } from '../config/competitionsData'
import { MERCHANDISE_PRODUCTS } from '../config/merchandiseData'
import { HISTORICAL_ARTISTS } from '../config/historicalArtistsData'
import {
  GALLERY_CATEGORIES,
  GALLERY_PHOTOS,
  type GalleryCategory,
  type GalleryPhotoItem,
} from '../config/galleryData'
import { GYMKHANA_CONTACTS } from '../config/contactData'
import type { MyPlanItem } from '../config/myPlan'
import { AnimatedCounter } from './ui/AnimatedCounter'
import { MokshaButton } from './ui/MokshaButton'
import { MokshaIndexOverlay, MokshaIndexRail } from './MokshaIndexPanel'
import { UniverseSectionView } from './UniverseSectionView'

interface DecadeEditionItem {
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

const QUALITY_OPTIONS: { id: QualityPreference; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'high', label: 'High' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'performance', label: 'Performance' },
]

export interface FlightUniverseStageHandle {
  syncProgress: (progress: number) => void
  enterSectionView: (
    stationId: UniverseStationId,
    opts?: {
      artistIndex?: number
      legacyIndex?: number
      festivalTab?: 'events' | 'competitions' | 'merch'
    }
  ) => void
  openIndexOverlay: () => void
}

interface FlightUniverseStageProps {
  festival: FestivalConfigData
  calmMode: boolean
  useStaticFallback: boolean
  onToggleCalmMode: () => void
  onFlyToStation: (
    stationId: UniverseStationId,
    opts?: {
      openInteractive?: boolean
      artistIndex?: number
      legacyIndex?: number
      festivalTab?: 'events' | 'competitions' | 'merch'
    }
  ) => void
  onStationChange?: (stationId: UniverseStationId) => void
  onFocusStationChange?: (stationId: UniverseStationId | null) => void
  onPickBanner?: (
    clientX: number,
    clientY: number
  ) => {
    stationId: UniverseStationId
    label: string
    artistIndex?: number
    legacyIndex?: number
    festivalTab?: 'events' | 'competitions' | 'merch'
    openIndex?: boolean
  } | null
  onRegisterClick: () => void
  onFlyBirdClick?: () => void
  flyBirdAvailable?: boolean
  isPlanSaved: (id: string) => boolean
  onTogglePlan: (item: MyPlanItem) => boolean
  onLightboxOpenChange?: (open: boolean) => void
  inLandingPage?: boolean
}

export const FlightUniverseStage = forwardRef<
  FlightUniverseStageHandle,
  FlightUniverseStageProps
>(function FlightUniverseStage(
  {
    festival,
    calmMode,
    useStaticFallback,
    onToggleCalmMode,
    onFlyToStation,
    onStationChange,
    onFocusStationChange,
    onPickBanner,
    onRegisterClick,
    onFlyBirdClick,
    flyBirdAvailable = false,
    isPlanSaved,
    onTogglePlan,
    onLightboxOpenChange,
    inLandingPage = false,
  },
  ref
) {
  const { navigate } = useRouter()

  const [stationId, setStationId] = useState<UniverseStationId>('home')
  const [pureIntro, setPureIntro] = useState(true)
  const [indexVisible, setIndexVisible] = useState(false)
  const [activeSectionView, setActiveSectionView] = useState<UniverseStationId | null>(null)
  const [indexOverlayOpen, setIndexOverlayOpen] = useState(false)
  const [sectionArtistIdx, setSectionArtistIdx] = useState(0)
  const [sectionLegacyIdx, setSectionLegacyIdx] = useState(DECADE_EDITIONS.length - 1)
  const [sectionFestivalTab, setSectionFestivalTab] = useState<'events' | 'competitions' | 'merch'>('events')
  const [hoveredBanner, setHoveredBanner] = useState<{
    stationId: UniverseStationId
    label: string
    openIndex?: boolean
  } | null>(null)
  const stationIdRef = useRef<UniverseStationId>('home')
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null)

  // Contextual drawer expansion (closed by default so 3D world & world-space banners stay unobstructed)
  const [detailsExpanded, setDetailsExpanded] = useState(false)

  // Events World interactive tab
  const [festivalTab, setFestivalTab] = useState<'events' | 'competitions' | 'merch'>('events')

  // Artists Corridor state
  const [artistIndex, setArtistIndex] = useState(0)
  const [failedPortraits, setFailedPortraits] = useState<Record<string, boolean>>({})

  // Legacy Decade Archive state
  const [legacyIndex, setLegacyIndex] = useState(DECADE_EDITIONS.length - 1)

  // Gallery Memory Universe state
  const [galleryCategory, setGalleryCategory] = useState<GalleryCategory>('All')
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const lightboxDialogRef = useRef<HTMLDivElement | null>(null)
  const lightboxCloseBtnRef = useRef<HTMLButtonElement | null>(null)
  const lightboxRestoreFocusRef = useRef<HTMLElement | null>(null)

  // Quality tier selector
  const [qualityPref, setQualityPref] = useState<QualityPreference>(() =>
    devicePerformanceManager.getTelemetry().preference
  )
  const [qualityOpen, setQualityOpen] = useState(false)

  useEffect(() => {
    return devicePerformanceManager.subscribe(() => {
      setQualityPref(devicePerformanceManager.getPreference())
    })
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      syncProgress: (progress: number) => {
        const clamped = Math.max(0, Math.min(1, progress))
        setPureIntro(clamped < 0.03)
        setIndexVisible(clamped >= 0.055)
        const nextStation = getUniverseStationAt(clamped)
        if (nextStation.id !== stationIdRef.current) {
          stationIdRef.current = nextStation.id
          setStationId(nextStation.id)
          setDetailsExpanded(false)
          onStationChange?.(nextStation.id)
        }
      },
      enterSectionView: (targetId, opts) => {
        if (targetId === 'home') {
          setActiveSectionView(null)
          onFocusStationChange?.(null)
          return
        }
        if (opts?.artistIndex !== undefined) setSectionArtistIdx(opts.artistIndex)
        if (opts?.legacyIndex !== undefined) setSectionLegacyIdx(opts.legacyIndex)
        setSectionFestivalTab(opts?.festivalTab ?? 'events')
        setDetailsExpanded(false)
        setActiveSectionView(targetId)
        onFocusStationChange?.(targetId)
      },
      openIndexOverlay: () => {
        setIndexOverlayOpen(true)
      },
    }),
    [onStationChange, onFocusStationChange]
  )

  const closeSectionView = useCallback(() => {
    setActiveSectionView(null)
    onFocusStationChange?.(null)
  }, [onFocusStationChange])

  // World-space 3D banner raycast hover & click
  useEffect(() => {
    if (!onPickBanner || activeSectionView !== null || indexOverlayOpen || lightboxIndex !== null || pureIntro || inLandingPage) {
      setHoveredBanner(null)
      document.body.style.cursor = ''
      return undefined
    }

    const isCanvasTarget = (target: EventTarget | null): target is HTMLCanvasElement =>
      target instanceof HTMLCanvasElement

    const setHoverCursor = (canvas: HTMLCanvasElement | null, active: boolean) => {
      const value = active ? 'pointer' : ''
      document.body.style.cursor = value
      if (canvas) canvas.style.cursor = value
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!isCanvasTarget(e.target)) {
        setHoveredBanner(null)
        setHoverCursor(null, false)
        return
      }
      const hit = onPickBanner(e.clientX, e.clientY)
      if (hit) {
        setHoveredBanner((prev) =>
          prev?.stationId === hit.stationId &&
          prev.label === hit.label &&
          prev.openIndex === hit.openIndex
            ? prev
            : { stationId: hit.stationId, label: hit.label, openIndex: hit.openIndex }
        )
        setHoverCursor(e.target, true)
      } else {
        setHoveredBanner(null)
        setHoverCursor(e.target, false)
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) {
        pointerDownPosRef.current = null
        return
      }
      if (isCanvasTarget(e.target)) {
        pointerDownPosRef.current = { x: e.clientX, y: e.clientY }
      } else {
        pointerDownPosRef.current = null
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) {
        pointerDownPosRef.current = null
        return
      }
      if (!pointerDownPosRef.current || !isCanvasTarget(e.target)) {
        pointerDownPosRef.current = null
        return
      }
      const dx = e.clientX - pointerDownPosRef.current.x
      const dy = e.clientY - pointerDownPosRef.current.y
      pointerDownPosRef.current = null
      if (dx * dx + dy * dy > 144) return
      const hit = onPickBanner(e.clientX, e.clientY)
      if (hit) {
        soundEngine.playUiCue('chapter')
        if (hit.openIndex) {
          setIndexOverlayOpen(true)
          return
        }
        onFlyToStation(hit.stationId, {
          openInteractive: true,
          artistIndex: hit.artistIndex,
          legacyIndex: hit.legacyIndex,
          festivalTab: hit.festivalTab,
        })
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('pointerup', onPointerUp, { passive: true })
    return () => {
      setHoverCursor(document.querySelector('canvas[data-engine="three.js"]'), false)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
    }
  }, [onPickBanner, activeSectionView, indexOverlayOpen, lightboxIndex, pureIntro, inLandingPage, onFlyToStation])

  const filteredPhotos = useMemo(() => {
    if (galleryCategory === 'All') return GALLERY_PHOTOS
    return GALLERY_PHOTOS.filter((item) => item.category === galleryCategory)
  }, [galleryCategory])

  const activePhoto: GalleryPhotoItem | null =
    lightboxIndex !== null ? (filteredPhotos[lightboxIndex] ?? null) : null

  const openLightbox = (idx: number) => {
    lightboxRestoreFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    setLightboxIndex(idx)
    onLightboxOpenChange?.(true)
  }

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null)
    onLightboxOpenChange?.(false)
    window.requestAnimationFrame(() => {
      lightboxRestoreFocusRef.current?.focus?.()
    })
  }, [onLightboxOpenChange])

  const stepLightbox = useCallback(
    (delta: number) => {
      setLightboxIndex((prev) => {
        if (prev === null || filteredPhotos.length === 0) return null
        return (prev + delta + filteredPhotos.length) % filteredPhotos.length
      })
    },
    [filteredPhotos.length]
  )

  useEffect(() => {
    if (lightboxIndex === null) return undefined
    window.requestAnimationFrame(() => lightboxCloseBtnRef.current?.focus())
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeLightbox()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        stepLightbox(1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        stepLightbox(-1)
      } else if (e.key === 'Tab' && lightboxDialogRef.current) {
        const focusables = Array.from(
          lightboxDialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )
        )
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxIndex, closeLightbox, stepLightbox])

  const stationIndex = useMemo(
    () => Math.max(0, UNIVERSE_STATIONS.findIndex((s) => s.id === stationId)),
    [stationId]
  )

  // Keyboard station shortcuts (PageUp / PageDown / Home / End) when not typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxIndex !== null) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (e.key === 'PageDown') {
        e.preventDefault()
        const nextIdx = Math.min(UNIVERSE_STATIONS.length - 1, stationIndex + 1)
        onFlyToStation(UNIVERSE_STATIONS[nextIdx].id)
      } else if (e.key === 'PageUp') {
        e.preventDefault()
        const prevIdx = Math.max(0, stationIndex - 1)
        onFlyToStation(UNIVERSE_STATIONS[prevIdx].id)
      } else if (e.key === 'Home') {
        e.preventDefault()
        onFlyToStation('home')
      } else if (e.key === 'End') {
        e.preventDefault()
        onFlyToStation('closing')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [stationIndex, lightboxIndex, onFlyToStation])

  const activeArtist = HISTORICAL_ARTISTS[artistIndex] ?? HISTORICAL_ARTISTS[0]
  const activeEdition = DECADE_EDITIONS[legacyIndex] ?? DECADE_EDITIONS[DECADE_EDITIONS.length - 1]
  const showPortrait =
    Boolean(activeArtist.hasLocalPhoto && activeArtist.imageUrl) &&
    !failedPortraits[activeArtist.id]

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Subtle bottom legibility gradient preserving sky & Phoenix silhouette */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[36%]"
        style={{
          background:
            'linear-gradient(to top, rgba(8, 6, 4, 0.68) 0%, rgba(8, 6, 4, 0.22) 56%, transparent 100%)',
        }}
      />

      {useStaticFallback && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-[14%] flex justify-center pointer-events-none opacity-35"
        >
          <span className="font-display text-[11px] uppercase tracking-[0.34em] text-[#E8C98D]/70 border border-[#A98743]/30 px-3 py-1 rounded-full bg-[#15100C]/80">
            Ambient Cosmic Fallback
          </span>
        </div>
      )}

      {/* =================================================================== */}
      {/* FULL-BLEED OVERLAY CONTROLS (NO 8-PART BOTTOM LAYOUT OR MARGINS)    */}
      {/* =================================================================== */}
      <div
        aria-hidden={inLandingPage}
        className={`relative w-full h-full flex flex-col justify-end pt-16 pb-[max(1rem,env(safe-area-inset-bottom))] px-3 sm:px-5 transition-opacity duration-500 ${
          inLandingPage ? 'opacity-0 invisible pointer-events-none' : 'opacity-100 visible'
        }`}
      >
        {/* HOME OPENING HERO (PURE BLACK + PARTICLES + TITLE INITIALLY; CONTROLS REVEAL ON SCROLL) */}
        {stationId === 'home' && (
          <section
            aria-label="MOKSHA X Opening"
            className="pointer-events-none w-full flex flex-col items-center text-center pb-5 sm:pb-6 transition-opacity duration-500"
          >
            <p
              className={`font-mono text-[10px] sm:text-xs uppercase tracking-[0.3em] text-[#E8C98D]/88 transition-opacity duration-500 ${
                pureIntro ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              {festival.edition.subtitle} · NIT AGARTALA
            </p>

            <h1
              className="mt-1.5 type-hero text-[#FFF0D6] whitespace-nowrap"
              style={{
                textShadow:
                  '0 6px 32px rgba(8, 6, 4, 0.92), 0 0 24px rgba(232, 201, 141, 0.16)',
              }}
            >
              MOKSHA <span className="text-gold">{festival.edition.roman}</span>
            </h1>

            <p
              className={`mt-1.5 sm:mt-2 font-body text-xs sm:text-sm uppercase tracking-[0.24em] text-[#FFF0D6]/85 transition-opacity duration-500 ${
                pureIntro ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              {festival.edition.tagline}
            </p>

            <div
              className={`mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 transition-opacity duration-500 ${
                pureIntro ? 'opacity-0 pointer-events-none' : 'pointer-events-auto opacity-100'
              }`}
            >
              <MokshaButton
                variant="primary"
                size="md"
                onClick={() => {
                  soundEngine.playUiCue('cta')
                  onRegisterClick()
                }}
                className="uppercase tracking-[0.14em] px-6"
              >
                Register Now
              </MokshaButton>
              <MokshaButton
                variant="secondary"
                size="md"
                onClick={() => {
                  soundEngine.playUiCue('chapter')
                  onFlyToStation('about')
                }}
                className="uppercase tracking-[0.12em] px-5"
              >
                Begin Flight
                <ArrowDown className="w-3.5 h-3.5 ml-1.5 text-[#E8C98D]" aria-hidden="true" />
              </MokshaButton>
              {flyBirdAvailable && onFlyBirdClick && (
                <MokshaButton
                  variant="special"
                  size="md"
                  onClick={() => {
                    soundEngine.playUiCue('chapter')
                    onFlyBirdClick()
                  }}
                  className="uppercase tracking-[0.12em] px-5"
                >
                  <Feather className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  Fly the Moksha Bird
                </MokshaButton>
              )}
            </div>

            <button
              type="button"
              onClick={() => onFlyToStation('about')}
              className={`mt-3.5 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#D8C5A5]/78 hover:text-[#FFC15A] transition-opacity duration-500 py-1 ${
                pureIntro ? 'opacity-0 pointer-events-none' : 'pointer-events-auto opacity-100'
              }`}
            >
              <span>Scroll to fly through the world</span>
              <ArrowDown
                className={`w-3.5 h-3.5 text-[#FFC15A] ${calmMode ? '' : 'animate-bounce'}`}
                aria-hidden="true"
              />
            </button>
          </section>
        )}

        {/* ON-DEMAND INTERACTIVE FESTIVAL DRAWER (OPENED ONLY WHEN USER CLICKS ACTION PILL) */}
        {stationId !== 'home' && detailsExpanded && (
          <div
            className="pointer-events-auto mb-3 max-w-[500px] w-full editorial-surface rounded-sm p-4 sm:p-5 backdrop-blur-md space-y-3 max-h-[54dvh] overflow-y-auto no-scrollbar"
            data-lenis-prevent
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#A98743]/20">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#FFC15A]">
                {stationId === 'about' && 'Festival Scale & Heritage'}
                {stationId === 'events' && 'Arenas, Competitions & Merchandise'}
                {stationId === 'artists' && 'Past Performers (2012–2025) · 2026 TBA'}
                {stationId === 'legacy' && `${activeEdition.title} · ${activeEdition.year}`}
                {stationId === 'gallery' && 'NIT Agartala Grounds Archive'}
                {stationId === 'visit' && 'NIT Agartala · Jirania, Tripura'}
                {stationId === 'closing' && 'Experience MOKSHA X'}
              </span>
              <button
                type="button"
                onClick={() => setDetailsExpanded(false)}
                aria-label="Close panel"
                className="inline-flex items-center justify-center w-7 h-7 rounded-[3px] border border-[#A98743]/30 text-[#D8C5A5] hover:text-[#FFF0D6] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {stationId === 'about' && (
              <div className="grid grid-cols-2 gap-3">
                {FESTIVAL_STATS.map((stat) => (
                  <div key={stat.id} className="space-y-0.5">
                    <div className="font-display text-xl font-semibold text-[#FFF0D6]">
                      {stat.value !== null ? (
                        <>
                          <AnimatedCounter target={stat.value} fallback={stat.displayFallback} />
                          {stat.id === 'footfall' ? '+' : ''}
                        </>
                      ) : (
                        <span className="text-[#E8C98D]">{stat.displayFallback}</span>
                      )}
                    </div>
                    <p className="font-mono text-[10px] text-[#D8C5A5]/80">{stat.label}</p>
                  </div>
                ))}
              </div>
            )}

            {stationId === 'events' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Festival categories">
                  {(
                    [
                      { id: 'events', label: 'Events (6)' },
                      { id: 'competitions', label: 'Competitions (6)' },
                      { id: 'merch', label: 'Merch (3)' },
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
                      className={`px-2.5 py-1.5 min-h-[34px] rounded-[3px] font-mono text-[10px] uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
                        festivalTab === tab.id
                          ? 'bg-[#D95C18]/25 border-[#FFC15A]/70 text-[#FFF0D6]'
                          : 'bg-[#0C0806]/60 border-[#A98743]/25 text-[#D8C5A5]/80 hover:text-[#FFF0D6]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {festivalTab === 'events' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {MAIN_EVENTS.map((ev) => {
                      const planId = `arena:${ev.slug}`
                      const saved = isPlanSaved(planId)
                      return (
                        <div
                          key={ev.id}
                          className="rounded-sm border border-[#A98743]/25 bg-[#0C0806]/72 p-3 flex flex-col justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E8C98D]">
                                {ev.category}
                              </span>
                              <span className="font-mono text-[10px] text-[#FFC15A]">
                                {ev.statusLabel}
                              </span>
                            </div>
                            <h3 className="font-display text-base text-[#FFF0D6]">{ev.title}</h3>
                            <p className="text-xs text-[#D8C5A5]/80 leading-relaxed">
                              {ev.shortDescription}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#A98743]/15">
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playUiCue('chapter')
                                navigate(`/events/${ev.slug}`)
                              }}
                              className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.1em] text-[#FFC15A] hover:text-[#FFF0D6] min-h-[34px] cursor-pointer"
                            >
                              <span>Inspect</span>
                              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onTogglePlan({
                                  id: planId,
                                  kind: 'arena',
                                  title: ev.title,
                                  subtitle: ev.category,
                                  venue: ev.venue,
                                  time: ev.schedule,
                                  sectionId: 'events',
                                })
                              }
                              aria-label={saved ? `Remove ${ev.title} from My Plan` : `Save ${ev.title} to My Plan`}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] rounded-[3px] font-mono text-[10px] uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
                                saved
                                  ? 'bg-[#A98743]/25 border-[#FFC15A]/65 text-[#FFF0D6]'
                                  : 'border-[#A98743]/25 text-[#D8C5A5]/75 hover:text-[#FFF0D6]'
                              }`}
                            >
                              <Bookmark className="w-3 h-3" aria-hidden="true" />
                              <span>{saved ? 'Saved' : 'Plan'}</span>
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {festivalTab === 'competitions' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {COMPETITIONS.map((comp) => {
                        const planId = `comp:${comp.slug}`
                        const saved = isPlanSaved(planId)
                        return (
                          <div
                            key={comp.id}
                            className="rounded-sm border border-[#A98743]/25 bg-[#0C0806]/72 p-3 flex flex-col justify-between gap-2"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E8C98D]">
                                  {comp.category}
                                </span>
                                <span className="font-mono text-[10px] text-[#FFC15A]">
                                  {comp.registrationStatusLabel}
                                </span>
                              </div>
                              <h3 className="font-display text-base text-[#FFF0D6]">{comp.title}</h3>
                              <p className="text-xs text-[#D8C5A5]/80 leading-relaxed">
                                {comp.shortIntro}
                              </p>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#A98743]/15">
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => navigate(comp.route)}
                                  className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#E8C98D] hover:text-[#FFF0D6] min-h-[34px] cursor-pointer"
                                >
                                  Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate(`${comp.route}?register=1`)}
                                  className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#FFC15A] hover:text-[#FFF0D6] min-h-[34px] cursor-pointer"
                                >
                                  Register
                                </button>
                              </div>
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
                                aria-label={saved ? `Remove ${comp.title} from My Plan` : `Save ${comp.title} to My Plan`}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] rounded-[3px] font-mono text-[10px] uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
                                  saved
                                    ? 'bg-[#A98743]/25 border-[#FFC15A]/65 text-[#FFF0D6]'
                                    : 'border-[#A98743]/25 text-[#D8C5A5]/75 hover:text-[#FFF0D6]'
                                }`}
                              >
                                <Bookmark className="w-3 h-3" aria-hidden="true" />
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
                        className="uppercase tracking-[0.12em] !rounded-[3px]"
                      >
                        All Competitions
                        <ArrowUpRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
                      </MokshaButton>
                    </div>
                  </div>
                )}

                {festivalTab === 'merch' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {MERCHANDISE_PRODUCTS.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-sm border border-[#A98743]/25 bg-[#0C0806]/72 p-3 flex flex-col justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#FFC15A]">
                              {item.priceDisplay}
                            </span>
                            <h3 className="font-display text-sm text-[#FFF0D6]">{item.name}</h3>
                            <p className="text-xs text-[#D8C5A5]/80">{item.description}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate(`/merchandise/order?product=${item.id}`)}
                            className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#FFC15A] hover:text-[#FFF0D6] text-left min-h-[34px] cursor-pointer"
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
                        className="uppercase tracking-[0.12em] !rounded-[3px]"
                      >
                        Merchandise Lookbook
                        <ArrowUpRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
                      </MokshaButton>
                    </div>
                  </div>
                )}
              </div>
            )}

            {stationId === 'artists' && (
              <div className="space-y-3">
                <div className="flex flex-row gap-3 items-center">
                  <div className="w-16 h-16 shrink-0 relative rounded-sm overflow-hidden border border-[#A98743]/35 bg-[#120D09]">
                    {showPortrait && activeArtist.imageUrl ? (
                      <img
                        src={activeArtist.imageUrl}
                        alt={`${activeArtist.name} — ${activeArtist.editionLabel}`}
                        onError={() =>
                          setFailedPortraits((prev) => ({ ...prev, [activeArtist.id]: true }))
                        }
                        style={{
                          objectPosition: `${activeArtist.portraitTreatment?.focusX ?? 50}% ${activeArtist.portraitTreatment?.focusY ?? 15}%`,
                          filter: activeArtist.portraitTreatment
                            ? `brightness(${activeArtist.portraitTreatment.exposure}) contrast(${activeArtist.portraitTreatment.contrast}) saturate(${activeArtist.portraitTreatment.saturate})`
                            : undefined,
                          transform:
                            activeArtist.portraitTreatment && activeArtist.portraitTreatment.zoom > 1
                              ? `scale(${activeArtist.portraitTreatment.zoom})`
                              : undefined,
                        }}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <span className="font-display text-xl text-[#E8C98D]">
                          {activeArtist.monogram}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E8C98D]">
                      {activeArtist.editionLabel}
                    </p>
                    <h3 className="font-display text-base text-[#FFF0D6] truncate">
                      {activeArtist.name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <MokshaButton
                        variant="icon"
                        size="sm"
                        onClick={() =>
                          setArtistIndex(
                            (i) => (i - 1 + HISTORICAL_ARTISTS.length) % HISTORICAL_ARTISTS.length
                          )
                        }
                        aria-label="Previous historical artist"
                      >
                        <ChevronLeft className="w-4 h-4 text-[#E8C98D]" aria-hidden="true" />
                      </MokshaButton>
                      <MokshaButton
                        variant="icon"
                        size="sm"
                        onClick={() => setArtistIndex((i) => (i + 1) % HISTORICAL_ARTISTS.length)}
                        aria-label="Next historical artist"
                      >
                        <ChevronRight className="w-4 h-4 text-[#E8C98D]" aria-hidden="true" />
                      </MokshaButton>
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
                        className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] rounded-sm font-mono text-[10px] uppercase tracking-[0.1em] border transition-colors ${
                          isPlanSaved(`artist:${activeArtist.id}`)
                            ? 'bg-[#A98743]/25 border-[#FFC15A]/65 text-[#FFF0D6]'
                            : 'border-[#A98743]/30 text-[#D8C5A5] hover:text-[#FFF0D6]'
                        }`}
                      >
                        <Bookmark className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {isPlanSaved(`artist:${activeArtist.id}`) ? 'In My Plan' : 'Save'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[#D8C5A5]/88">{activeArtist.note}</p>
              </div>
            )}

            {stationId === 'legacy' && (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm text-[#D8C5A5]/90 leading-relaxed">
                  {activeEdition.milestone}
                  {activeEdition.featuredArtist ? ` — ${activeEdition.featuredArtist}` : ''}
                </p>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {DECADE_EDITIONS.map((ed, idx) => (
                    <button
                      key={ed.roman}
                      type="button"
                      onClick={() => setLegacyIndex(idx)}
                      aria-label={`Select ${ed.title}`}
                      className={`min-w-[38px] min-h-[34px] px-2 rounded-[3px] font-display text-xs border transition-colors cursor-pointer ${
                        idx === legacyIndex
                          ? 'bg-[#D95C18]/28 border-[#FFC15A]/75 text-[#FFF0D6]'
                          : 'border-[#A98743]/25 text-[#D8C5A5]/75 hover:text-[#FFF0D6]'
                      }`}
                    >
                      {ed.roman}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {stationId === 'gallery' && (
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {GALLERY_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setGalleryCategory(cat)}
                      className={`px-2.5 py-1.5 min-h-[34px] rounded-[3px] font-mono text-[10px] uppercase tracking-[0.12em] whitespace-nowrap border transition-colors cursor-pointer ${
                        galleryCategory === cat
                          ? 'bg-[#D95C18]/25 border-[#FFC15A]/70 text-[#FFF0D6]'
                          : 'border-[#A98743]/25 text-[#D8C5A5]/75 hover:text-[#FFF0D6]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredPhotos.map((photo, idx) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => openLightbox(idx)}
                      className="group text-left rounded-sm border border-[#A98743]/25 bg-[#0C0806]/78 p-3 hover:border-[#FFC15A]/60 transition-colors flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E8C98D]">
                          {photo.category}
                        </span>
                        <Maximize2
                          className="w-3.5 h-3.5 text-[#D8C5A5]/60 group-hover:text-[#FFC15A]"
                          aria-hidden="true"
                        />
                      </div>
                      <h3 className="font-display text-sm text-[#FFF0D6]">{photo.title}</h3>
                      <p className="text-xs text-[#D8C5A5]/75">{photo.caption}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {stationId === 'visit' && (
              <div className="space-y-3">
                <p className="flex items-center gap-2 text-xs sm:text-sm text-[#D8C5A5]/90">
                  <MapPin className="w-4 h-4 text-[#FFC15A] shrink-0" aria-hidden="true" />
                  <span>Barjala, Jirania, Tripura 799046 · Gymkhana &amp; BCC</span>
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {GYMKHANA_CONTACTS.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-sm border border-[#A98743]/25 bg-[#0C0806]/72 p-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#FFC15A]">
                          {c.roleBadge}
                        </p>
                        <p className="font-display text-sm text-[#FFF0D6]">{c.name}</p>
                      </div>
                      {c.email && (
                        <a
                          href={`mailto:${c.email}`}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-[#E8C98D] hover:text-[#FFF0D6]"
                        >
                          <Mail className="w-3 h-3" aria-hidden="true" />
                          <span>{c.email}</span>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <MokshaButton
                    variant="primary"
                    size="sm"
                    onClick={() => navigate('/register/passes')}
                    className="uppercase tracking-[0.12em] !rounded-[3px]"
                  >
                    External Passes
                  </MokshaButton>
                  <MokshaButton
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate('/register')}
                    className="uppercase tracking-[0.12em] !rounded-[3px]"
                  >
                    All Registration
                  </MokshaButton>
                </div>
              </div>
            )}

            {stationId === 'closing' && (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm text-[#D8C5A5]/90 leading-relaxed">
                  {festival.dates.note}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <MokshaButton
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      soundEngine.playUiCue('cta')
                      onRegisterClick()
                    }}
                    className="uppercase tracking-[0.12em] px-5 !rounded-[3px]"
                  >
                    Register Now
                  </MokshaButton>
                  {flyBirdAvailable && onFlyBirdClick && (
                    <MokshaButton
                      variant="special"
                      size="sm"
                      onClick={() => {
                        soundEngine.playUiCue('chapter')
                        onFlyBirdClick()
                      }}
                      className="uppercase tracking-[0.12em] !rounded-[3px]"
                    >
                      <Feather className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                      Fly Moksha Bird
                    </MokshaButton>
                  )}
                  <MokshaButton
                    variant="secondary"
                    size="sm"
                    onClick={() => onFlyToStation('home')}
                    className="uppercase tracking-[0.12em] !rounded-[3px]"
                  >
                    <Home className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                    Origin
                  </MokshaButton>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MINIMAL FLOATING CORNER CONTROLS (HIDDEN IN PURE PARTICLE OPENING) */}
        <div
          className={`flex items-center justify-between gap-2 w-full pr-14 sm:pr-16 transition-opacity duration-500 ${
            pureIntro ? 'opacity-0 pointer-events-none' : 'pointer-events-auto opacity-100'
          }`}
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            {stationId !== 'home' && (
              <button
                type="button"
                onClick={() => onFlyToStation('home')}
                aria-label="Return to Home Origin"
                title="Return to Home"
                className="inline-flex items-center justify-center w-9 h-9 rounded-[5px] border border-[#A98743]/30 bg-[#080604]/75 backdrop-blur-md text-[#E8C98D] hover:text-[#FFF0D6] hover:border-[#FFC15A]/60 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleCalmMode}
              aria-pressed={calmMode}
              title={calmMode ? 'Calm Camera enabled (minimal roll)' : 'Enable Calm Camera mode'}
              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-[5px] border backdrop-blur-md font-mono text-[10px] uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                calmMode
                  ? 'bg-[#A98743]/25 border-[#FFC15A]/70 text-[#FFF0D6]'
                  : 'bg-[#080604]/75 border-[#A98743]/30 text-[#D8C5A5]/85 hover:text-[#FFF0D6]'
              }`}
            >
              {calmMode ? (
                <Shield className="w-3.5 h-3.5 text-[#FFC15A]" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#E8C98D]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{calmMode ? 'Calm' : 'Dynamic'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setQualityOpen((o) => !o)}
                aria-expanded={qualityOpen}
                aria-label="Graphics quality settings"
                className="inline-flex items-center justify-center w-9 h-9 rounded-[5px] border border-[#A98743]/30 bg-[#080604]/75 backdrop-blur-md text-[#D8C5A5] hover:text-[#FFF0D6] transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              </button>

              {qualityOpen && (
                <div
                  role="menu"
                  aria-label="Graphics quality tiers"
                  className="absolute bottom-11 left-0 w-44 rounded-sm border border-[#A98743]/40 bg-[#0C0806]/95 p-2 shadow-2xl backdrop-blur-md space-y-1"
                >
                  <p className="px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#E8C98D]">
                    Visual Quality
                  </p>
                  {QUALITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={qualityPref === opt.id}
                      onClick={() => {
                        devicePerformanceManager.setPreference(opt.id)
                        setQualityOpen(false)
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-[3px] font-mono text-[11px] uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                        qualityPref === opt.id
                          ? 'bg-[#D95C18]/28 text-[#FFF0D6]'
                          : 'text-[#D8C5A5]/80 hover:bg-[#A98743]/15 hover:text-[#FFF0D6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiCue('chapter')
                setIndexOverlayOpen(true)
              }}
              aria-label="Open MOKSHA X Index"
              className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-[5px] border border-[#A98743]/30 bg-[#080604]/75 backdrop-blur-md font-mono text-[10px] uppercase tracking-[0.12em] text-[#E8C98D] hover:text-[#FFF0D6] hover:border-[#FFC15A]/60 transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-[#FFC15A]" aria-hidden="true" />
              <span>Index</span>
            </button>
          </div>
        </div>
      </div>

      {/* HOVER TOOLTIP FOR CLICKABLE 3D BANNERS */}
      {hoveredBanner && activeSectionView === null && !pureIntro && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-16 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-sm border border-[#FFC15A]/60 bg-[#0A0705]/86 backdrop-blur-md font-mono text-[11px] uppercase tracking-[0.16em] text-[#FFF0D6]"
        >
          {hoveredBanner.openIndex ? 'Click to open ' : 'Click to enter '}
          <span className="text-[#FFC15A]">{hoveredBanner.label}</span>
        </div>
      )}

      {/* MOKSHA X OPENING EDITORIAL INDEX (REVEALS AS PHOENIX FORMS) */}
      {stationId === 'home' && activeSectionView === null && !indexOverlayOpen && (
        <MokshaIndexRail
          visible={indexVisible}
          onOpenFullIndex={() => setIndexOverlayOpen(true)}
        />
      )}

      {/* DEDICATED INTERACTIVE SECTION VIEW */}
      {activeSectionView !== null && (
        <UniverseSectionView
          key={`${activeSectionView}-${sectionArtistIdx}-${sectionLegacyIdx}-${sectionFestivalTab}`}
          stationId={activeSectionView}
          festival={festival}
          initialArtistIndex={sectionArtistIdx}
          initialLegacyIndex={sectionLegacyIdx}
          initialFestivalTab={sectionFestivalTab}
          isPlanSaved={isPlanSaved}
          onTogglePlan={onTogglePlan}
          onBackToJourney={closeSectionView}
          onSelectStation={(id) => {
            if (id === 'home') {
              closeSectionView()
              onFlyToStation('home', { openInteractive: false })
            } else {
              onFlyToStation(id, { openInteractive: true })
            }
          }}
          onOpenIndex={() => setIndexOverlayOpen(true)}
          onRegisterClick={onRegisterClick}
          onFlyBirdClick={onFlyBirdClick}
          flyBirdAvailable={flyBirdAvailable}
          onOpenLightbox={(idx, cat) => {
            setGalleryCategory(cat)
            openLightbox(idx)
          }}
        />
      )}

      {/* FULL-SCREEN EDITORIAL INDEX OVERLAY */}
      <MokshaIndexOverlay
        open={indexOverlayOpen}
        activeStationId={activeSectionView ?? stationId}
        onClose={() => setIndexOverlayOpen(false)}
        onSelectStation={(id, openInteractive) => {
          if (id === 'home') {
            closeSectionView()
            onFlyToStation('home', { openInteractive: false })
          } else {
            onFlyToStation(id, { openInteractive })
          }
        }}
      />

      {/* =================================================================== */}
      {/* FULL-SCREEN ACCESSIBLE GALLERY LIGHTBOX                             */}
      {/* =================================================================== */}
      {activePhoto && lightboxIndex !== null && (
        <div
          ref={lightboxDialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          className="pointer-events-auto fixed inset-0 z-[140] bg-[#080604]/86 backdrop-blur-lg flex flex-col justify-between p-4 sm:p-8"
        >
          <div className="flex items-center justify-between gap-4">
            <span className="type-meta text-[#E8C98D]">
              {activePhoto.category} · {lightboxIndex + 1} / {filteredPhotos.length}
            </span>
            <button
              ref={lightboxCloseBtnRef}
              type="button"
              onClick={closeLightbox}
              aria-label="Close gallery lightbox"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-[#A98743]/40 bg-[#15100C] text-[#FFF0D6] hover:border-[#FFC15A]"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="my-auto max-w-2xl mx-auto w-full editorial-surface rounded-sm p-6 sm:p-10 text-center space-y-4">
            {activePhoto.imageUrl ? (
              <img
                src={activePhoto.imageUrl}
                alt={activePhoto.title}
                className="w-full max-h-[55dvh] object-contain mx-auto rounded-sm"
              />
            ) : (
              <div className="py-12 border border-dashed border-[#A98743]/35 rounded-sm space-y-2">
                <Camera className="w-8 h-8 text-[#FFC15A] mx-auto" aria-hidden="true" />
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#E8C98D]">
                  {activePhoto.edition} · Visual Archive Frame
                </p>
              </div>
            )}
            <h3 className="font-display text-2xl text-[#FFF0D6]">{activePhoto.title}</h3>
            <p className="type-body text-[#D8C5A5]">{activePhoto.caption}</p>
          </div>

          <div className="flex items-center justify-center gap-4">
            <MokshaButton
              variant="icon"
              size="md"
              onClick={() => stepLightbox(-1)}
              aria-label="Previous gallery photo"
            >
              <ChevronLeft className="w-5 h-5 text-[#E8C98D]" aria-hidden="true" />
            </MokshaButton>
            <MokshaButton
              variant="icon"
              size="md"
              onClick={() => stepLightbox(1)}
              aria-label="Next gallery photo"
            >
              <ChevronRight className="w-5 h-5 text-[#E8C98D]" aria-hidden="true" />
            </MokshaButton>
          </div>
        </div>
      )}
    </div>
  )
})
