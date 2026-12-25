import {
  Component,
  lazy,
  Suspense,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import gsap from 'gsap'
import Lenis from 'lenis'
import { Navbar } from './components/Navbar'
import { RisesFromAshesIntro } from './components/RisesFromAshesIntro'
import {
  isRisesFromAshesCapable,
  isTouchPrimaryDevice,
} from './engine/risesFromAshes/checkEligibility'
import {
  FlightUniverseStage,
  type FlightUniverseStageHandle,
} from './components/FlightUniverseStage'
import { PostFlightLandingPage } from './components/PostFlightLandingPage'
import {
  UNIVERSE_STATIONS,
  type UniverseStationId,
} from './engine/FlightUniverseTimeline'
import { FooterSection } from './components/FooterSection'
import { RegistrationModal } from './components/RegistrationModal'
import { MobileRegisterBar } from './components/MobileRegisterBar'
import { MyPlanDrawer } from './components/MyPlanDrawer'
import { MokshaGuide } from './components/MokshaGuide'
import { useMyPlan } from './config/myPlan'
import { AudioControl } from './components/AudioControl'
import { CinematicLoader } from './components/CinematicLoader'
import { MokshaButton } from './components/ui/MokshaButton'
import { soundEngine } from './engine/SoundEngine'
import { DEFAULT_PHOENIX_CONFIG, loadPhoenixAssetConfig } from './config/phoenixConfig'
import {
  DEFAULT_FESTIVAL_DATA,
  loadFestivalConfig,
  type FestivalConfigData,
} from './config/festivalData'
import type { CompetitionSlug } from './config/competitionsData'
import type { PhoenixEngine } from './engine/PhoenixEngine'
import type { EngineLoadState, PhoenixAssetConfig } from './engine/types'
import {
  markProgrammaticScroll,
  resolveScrollDeviceTier,
} from './config/scrollCalibration'
import { setLenis } from './utils/smoothScroll'
import { useRouter } from './router/RouterContext'

const CosmosStage = lazy(() =>
  import('./components/CosmosStage').then((module) => ({ default: module.CosmosStage }))
)

const MerchandiseDirectoryPage = lazy(() =>
  import('./pages/MerchandisePage').then((m) => ({ default: m.MerchandiseDirectoryPage }))
)
const MerchandiseOrderPage = lazy(() =>
  import('./pages/MerchandisePage').then((m) => ({ default: m.MerchandiseOrderPage }))
)
const EventDetailPage = lazy(() =>
  import('./pages/EventDetailPage').then((m) => ({ default: m.EventDetailPage }))
)
const CompetitionsPage = lazy(() =>
  import('./pages/CompetitionsPage').then((m) => ({ default: m.CompetitionsPage }))
)
const CompetitionDetailPage = lazy(() =>
  import('./pages/CompetitionDetailPage').then((m) => ({ default: m.CompetitionDetailPage }))
)
const RegisterSelectorPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterSelectorPage }))
)
const RegisterPassesPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPassesPage }))
)
const RegisterSuccessPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterSuccessPage }))
)

const LEGACY_SECTION_TO_STATION: Record<string, UniverseStationId> = {
  home: 'home',
  hero: 'home',
  about: 'about',
  scale: 'about',
  events: 'events',
  merchandise: 'events',
  competitions: 'events',
  artists: 'artists',
  legacy: 'legacy',
  gallery: 'gallery',
  visit: 'visit',
  rebirth: 'closing',
  'register-cta': 'closing',
  footer: 'closing',
  closing: 'closing',
}

function resolveStationId(id: string): UniverseStationId {
  return LEGACY_SECTION_TO_STATION[id] ?? 'home'
}

class StageErrorBoundary extends Component<
  { children: ReactNode; onFallback?: () => void },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch() {
    this.props.onFallback?.()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none bg-[#080604]"
          style={{
            background:
              'radial-gradient(circle at 50% 34%, rgba(217, 92, 24, 0.20), #080604 68%)',
          }}
        />
      )
    }
    return this.props.children
  }
}

export function App() {
  const { pathname, navigate } = useRouter()
  const isHome = pathname === '/'

  const [assetConfig, setAssetConfig] = useState<PhoenixAssetConfig>(DEFAULT_PHOENIX_CONFIG)
  const [festival, setFestival] = useState<FestivalConfigData>(DEFAULT_FESTIVAL_DATA)
  const [activeStation, setActiveStation] = useState<UniverseStationId>('home')
  const [pureIntro, setPureIntro] = useState(true)
  const [reloadNonce, setReloadNonce] = useState(0)
  const [fontsReady, setFontsReady] = useState(
    () => typeof document === 'undefined' || !document.fonts?.ready
  )
  const [autostartMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return new URLSearchParams(window.location.search).get('autostart') === '1'
  })
  const [loaderTestMode] = useState<'slow' | 'fast' | 'error' | 'reduced' | null>(() => {
    if (typeof window === 'undefined') return null
    const param = new URLSearchParams(window.location.search).get('loaderTest')
    if (param === 'slow' || param === 'fast' || param === 'error' || param === 'reduced') {
      return param
    }
    return null
  })
  const [simulatedLoadState, setSimulatedLoadState] = useState<EngineLoadState | null>(null)
  const [loaderDismissed, setLoaderDismissed] = useState(
    () => autostartMode || (typeof window !== 'undefined' && window.location.pathname !== '/')
  )
  const [ashesIntroActive, setAshesIntroActive] = useState(false)
  const [portalRevealPhase, setPortalRevealPhase] = useState<'idle' | 'peak' | 'fading'>('idle')
  const [ashesCapable] = useState<boolean>(() => isRisesFromAshesCapable())
  const [touchIntroDevice] = useState<boolean>(() => isTouchPrimaryDevice())
  const [useStaticFallback, setUseStaticFallback] = useState(false)
  const [calmMode, setCalmMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const [engineLoadState, setEngineLoadState] = useState<EngineLoadState>({
    progress: 4,
    stage: 'Awakening the cosmos',
    phase: 'void',
    ready: false,
    error: null,
  })

  const engineRef = useRef<PhoenixEngine | null>(null)
  const lenisRef = useRef<Lenis | null>(null)
  const runwayRef = useRef<HTMLDivElement | null>(null)
  const universeStageRef = useRef<FlightUniverseStageHandle | null>(null)
  const [inLandingPage, setInLandingPage] = useState(false)
  const [registerOpen, setRegisterOpen] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  const overlayStateRef = useRef({ nav: false, modal: false, lightbox: false })
  const questReturnScrollRef = useRef(0)
  const questActiveRef = useRef(false)
  const questHistoryPushedRef = useRef(false)
  const sectionEnterTimerRef = useRef<number | null>(null)
  const myPlan = useMyPlan()

  useEffect(() => {
    void loadPhoenixAssetConfig().then(setAssetConfig)
    void loadFestivalConfig().then(setFestival)

    if (typeof document === 'undefined' || !document.fonts?.ready) {
      return undefined
    }

    let cancelled = false
    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled) setFontsReady(true)
    }, 2800)
    void document.fonts.ready.then(() => {
      window.clearTimeout(fallbackTimer)
      if (!cancelled) setFontsReady(true)
    })
    return () => {
      cancelled = true
      window.clearTimeout(fallbackTimer)
    }
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    if (isHome && !ashesIntroActive) {
      document.documentElement.classList.add('universe-flight-active')
    } else {
      document.documentElement.classList.remove('universe-flight-active')
    }
    return () => {
      document.documentElement.classList.remove('universe-flight-active')
    }
  }, [isHome, ashesIntroActive])

  useEffect(() => {
    if (ashesIntroActive) {
      lenisRef.current?.stop()
      document.body.style.overflow = 'hidden'
    } else {
      const overlayLocked =
        overlayStateRef.current.nav ||
        overlayStateRef.current.modal ||
        overlayStateRef.current.lightbox
      if (!overlayLocked) {
        document.body.style.overflow = ''
        lenisRef.current?.start()
      }
    }
  }, [ashesIntroActive])

  const handleEngineLoadProgress = useCallback((state: EngineLoadState) => {
    setEngineLoadState(state)
  }, [])

  const handleRetryLoad = useCallback(() => {
    setLoaderDismissed(false)
    setSimulatedLoadState(null)
    setEngineLoadState({
      progress: 6,
      stage: 'Awakening the cosmos',
      phase: 'void',
      ready: false,
      error: null,
    })
    setReloadNonce((n) => n + 1)
  }, [])

  const handleDismissLoader = useCallback(() => {
    setLoaderDismissed(true)
  }, [])

  useEffect(() => {
    if (loaderTestMode !== 'slow' && loaderTestMode !== 'fast') return undefined

    const durationMs = loaderTestMode === 'slow' ? 7600 : 900
    const start = performance.now()
    let rafId = 0

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      const pct = Math.round(4 + t * 96)
      const stage =
        pct < 16
          ? 'Awakening the cosmos'
          : pct < 48
            ? 'Gathering celestial energy'
            : pct < 82
              ? 'Reconstructing the Phoenix'
              : pct < 96
                ? 'Igniting the feathers'
                : 'Preparing the experience'
      const phase =
        pct < 16
          ? 'void'
          : pct < 48
            ? 'energy'
            : pct < 82
              ? 'reconstruct'
              : pct < 96
                ? 'ignite'
                : 'ready'

      setSimulatedLoadState({
        progress: pct,
        stage,
        phase,
        ready: t >= 1,
        error: null,
      })
      if (t < 1) {
        rafId = window.requestAnimationFrame(step)
      }
    }

    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [loaderTestMode, reloadNonce])

  const errorTestState: EngineLoadState | null =
    loaderTestMode === 'error' && !loaderDismissed && reloadNonce === 0
      ? {
          progress: 34,
          stage: 'Gathering celestial energy',
          phase: 'error',
          ready: false,
          error:
            'Unable to retrieve the Phoenix asset stream. Check connection or enter experience directly.',
        }
      : null

  const activeSimulatedState = errorTestState ?? simulatedLoadState
  const effectiveEngineState = activeSimulatedState ?? engineLoadState

  const combinedLoadState: EngineLoadState = {
    progress: loaderDismissed
      ? 100
      : activeSimulatedState
        ? activeSimulatedState.progress
        : Math.min(100, Math.round(effectiveEngineState.progress * 0.94 + (fontsReady ? 6 : 0))),
    stage:
      effectiveEngineState.ready && !fontsReady
        ? 'Preparing the experience'
        : effectiveEngineState.stage,
    phase:
      loaderDismissed || (effectiveEngineState.ready && fontsReady)
        ? 'ready'
        : effectiveEngineState.phase,
    ready:
      loaderDismissed ||
      (activeSimulatedState ? activeSimulatedState.ready : effectiveEngineState.ready && fontsReady),
    error: effectiveEngineState.error,
    usedFallback: effectiveEngineState.usedFallback,
  }

  useEffect(() => {
    soundEngine.syncLoadingProgress(combinedLoadState.progress / 100, !combinedLoadState.ready)
  }, [combinedLoadState.progress, combinedLoadState.ready])

  const syncScrollLock = useCallback(
    (source: 'nav' | 'modal' | 'lightbox', open: boolean) => {
      overlayStateRef.current[source] = open
      const locked =
        overlayStateRef.current.nav ||
        overlayStateRef.current.modal ||
        overlayStateRef.current.lightbox
      if (locked) {
        lenisRef.current?.stop()
        document.body.style.overflow = 'hidden'
      } else {
        document.body.style.overflow = ''
        lenisRef.current?.start()
      }
    },
    []
  )

  const handleNavMenuChange = useCallback(
    (open: boolean) => syncScrollLock('nav', open),
    [syncScrollLock]
  )

  const handleModalChange = useCallback(
    (open: boolean) => syncScrollLock('modal', open),
    [syncScrollLock]
  )

  const handleLightboxChange = useCallback(
    (open: boolean) => syncScrollLock('lightbox', open),
    [syncScrollLock]
  )

  const handleRegisterOpen = useCallback(() => {
    soundEngine.playUiCue('cta')
    setRegisterOpen(true)
  }, [])

  const handleRegisterClose = useCallback(() => {
    setRegisterOpen(false)
  }, [])

  useEffect(() => {
    questActiveRef.current = ashesIntroActive
  }, [ashesIntroActive])

  // Continuous Scroll-to-Flight Universe Driver on Home ('/')
  useEffect(() => {
    if (!isHome) {
      engineRef.current?.setUniverseMode(false, calmMode)
      engineRef.current?.setScene('footer')
      return undefined
    }

    engineRef.current?.setUniverseMode(true, calmMode)

    const prefersReducedMotion =
      calmMode || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const deviceTier = resolveScrollDeviceTier(window.innerWidth)

    const lenis = new Lenis({
      duration: prefersReducedMotion ? 0 : deviceTier === 'desktop' ? 1.08 : 0.9,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: !prefersReducedMotion && deviceTier !== 'mobile',
      wheelMultiplier: deviceTier === 'desktop' ? 0.9 : 0.96,
      syncTouch: false,
      touchMultiplier: 1.0,
    })
    lenisRef.current = lenis
    setLenis(lenis)

    let cachedFlightSpan = runwayRef.current
      ? Math.max(1, runwayRef.current.offsetHeight - window.innerHeight)
      : Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    let lastSyncedY = -1

    const updateFlightSpan = () => {
      cachedFlightSpan = runwayRef.current
        ? Math.max(1, runwayRef.current.offsetHeight - window.innerHeight)
        : Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    }

    const syncUniverseFlight = () => {
      if (questActiveRef.current) return
      const y = window.scrollY
      if (y === lastSyncedY) return
      lastSyncedY = y
      const p = Math.max(0, Math.min(1, y / cachedFlightSpan))
      setPureIntro(p < 0.03)
      setInLandingPage(y > cachedFlightSpan + window.innerHeight * 0.2)
      engineRef.current?.setUniverseProgress(p)
      universeStageRef.current?.syncProgress(p)
    }

    lenis.on('scroll', syncUniverseFlight)
    window.addEventListener('scroll', syncUniverseFlight, { passive: true })

    const rafTick = (time: number) => {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(rafTick)
    gsap.ticker.lagSmoothing(0)

    syncUniverseFlight()

    let resizeTimer = 0
    const onResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        updateFlightSpan()
        lastSyncedY = -1
        lenis.resize()
        syncUniverseFlight()
      }, 150)
    }
    window.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('orientationchange', onResize, { passive: true })

    return () => {
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
      window.removeEventListener('scroll', syncUniverseFlight)
      gsap.ticker.remove(rafTick)
      lenis.destroy()
      lenisRef.current = null
      setLenis(null)
      document.body.style.overflow = ''
    }
  }, [isHome, calmMode])

  const flyToStation = useCallback(
    (
      id: string,
      opts?: {
        openInteractive?: boolean
        artistIndex?: number
        legacyIndex?: number
        festivalTab?: 'events' | 'competitions' | 'merch'
      }
    ) => {
      if (sectionEnterTimerRef.current !== null) {
        window.clearTimeout(sectionEnterTimerRef.current)
        sectionEnterTimerRef.current = null
      }
      const stationId = resolveStationId(id)
      const station = UNIVERSE_STATIONS.find((s) => s.id === stationId) ?? UNIVERSE_STATIONS[0]

      overlayStateRef.current.nav = false
      overlayStateRef.current.modal = false
      document.body.style.overflow = ''
      lenisRef.current?.start()

      markProgrammaticScroll(1500)
      soundEngine.playUiCue('chapter')
      setActiveStation(stationId)

      const flightSpan = runwayRef.current
        ? Math.max(1, runwayRef.current.offsetHeight - window.innerHeight)
        : Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const currentProgress = Math.max(0, Math.min(1, (window.scrollY || 0) / flightSpan))
      const targetY = station.focusProgress * flightSpan
      const instant =
        calmMode || window.matchMedia('(prefers-reduced-motion: reduce)').matches

      if (lenisRef.current && !instant) {
        lenisRef.current.scrollTo(targetY, { duration: 1.35, force: true })
      } else {
        window.scrollTo({ top: targetY, behavior: instant ? 'auto' : 'smooth' })
        engineRef.current?.setUniverseProgress(station.focusProgress)
        universeStageRef.current?.syncProgress(station.focusProgress)
      }

      if (opts?.openInteractive && station.id !== 'home') {
        engineRef.current?.setFocusedUniverseStation(station.id)
        const nearTarget = Math.abs(currentProgress - station.focusProgress) < 0.04
        if (instant || nearTarget) {
          universeStageRef.current?.enterSectionView(station.id, opts)
        } else {
          sectionEnterTimerRef.current = window.setTimeout(() => {
            sectionEnterTimerRef.current = null
            universeStageRef.current?.enterSectionView(station.id, opts)
          }, 520)
        }
      } else if (station.id === 'home') {
        engineRef.current?.setFocusedUniverseStation(null)
        universeStageRef.current?.enterSectionView('home')
      }
    },
    [calmMode]
  )

  useEffect(() => {
    const onFlyEvent = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail
      if (isHome && typeof detail === 'string') {
        flyToStation(detail)
      }
    }
    window.addEventListener('moksha:fly-to-station', onFlyEvent)
    return () => window.removeEventListener('moksha:fly-to-station', onFlyEvent)
  }, [isHome, flyToStation])

  const handleSecondaryNavigate = useCallback(
    (id: string) => {
      if (isHome) {
        flyToStation(id)
      } else {
        navigate('/', { scrollToId: id })
      }
    },
    [isHome, flyToStation, navigate]
  )

  const handleQuestEnter = useCallback(() => {
    if (questActiveRef.current || !ashesCapable) return
    questActiveRef.current = true
    questReturnScrollRef.current = window.scrollY || window.pageYOffset || 0
    lenisRef.current?.stop()
    document.body.style.overflow = 'hidden'
    setAshesIntroActive(true)

    if (typeof window !== 'undefined') {
      window.history.pushState({ mokshaQuest: true }, '')
      questHistoryPushedRef.current = true
    }
  }, [ashesCapable])

  const handleQuestExit = useCallback(
    (fromPortal = false) => {
      if (fromPortal) {
        setPortalRevealPhase('peak')
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            setPortalRevealPhase('fading')
          })
        })
        window.setTimeout(() => {
          setPortalRevealPhase('idle')
        }, 1150)
      }

      engineRef.current?.stopRisesFromAshesIntro()
      questActiveRef.current = false
      setAshesIntroActive(false)
      document.body.style.overflow = ''

      const returnY = questReturnScrollRef.current
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          lenisRef.current?.resize()
          lenisRef.current?.start()
          if (lenisRef.current) {
            lenisRef.current.scrollTo(returnY, { immediate: true, force: true })
          } else {
            window.scrollTo(0, returnY)
          }
          if (isHome) {
            const flightSpan = runwayRef.current
              ? Math.max(1, runwayRef.current.offsetHeight - window.innerHeight)
              : Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
            const p = Math.max(0, Math.min(1, returnY / flightSpan))
            engineRef.current?.setUniverseProgress(p)
            universeStageRef.current?.syncProgress(p)
          }
        })
      })

      if (questHistoryPushedRef.current) {
        questHistoryPushedRef.current = false
        window.history.back()
      }
    },
    [isHome]
  )

  useEffect(() => {
    const onPopState = () => {
      if (!questActiveRef.current) return
      questHistoryPushedRef.current = false
      handleQuestExit(false)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [handleQuestExit])

  const renderSecondaryPage = () => {
    if (pathname === '/merchandise') return <MerchandiseDirectoryPage />
    if (pathname === '/merchandise/order') return <MerchandiseOrderPage />
    if (pathname.startsWith('/events/')) {
      const slug = pathname.replace('/events/', '').split('/')[0]
      return <EventDetailPage slug={slug} onRegisterClick={handleRegisterOpen} />
    }
    if (pathname === '/competitions') return <CompetitionsPage />
    if (pathname.startsWith('/competitions/')) {
      const slug = pathname.replace('/competitions/', '').split('/')[0] as CompetitionSlug
      return <CompetitionDetailPage slug={slug} />
    }
    if (pathname === '/register') return <RegisterSelectorPage />
    if (pathname === '/register/passes') return <RegisterPassesPage />
    if (pathname === '/register/success') return <RegisterSuccessPage />
    return (
      <div className="min-h-[75svh] pt-28 pb-24 px-5 sm:px-8">
        <div className="container-editorial max-w-2xl space-y-4">
          <p className="type-meta text-[#FFC15A]">404 · PAGE NOT FOUND</p>
          <h1 className="type-major text-[#FFF0D6]">This page does not exist</h1>
          <MokshaButton
            variant="secondary"
            size="md"
            onClick={() => navigate('/')}
            className="uppercase tracking-[0.14em] text-xs"
          >
            Return to MOKSHA X
          </MokshaButton>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-[100svh] bg-[#080604] text-[#FFF0D6]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 moksha-btn-secondary px-4 py-2.5 text-xs font-semibold tracking-[0.12em] uppercase"
      >
        Skip to content
      </a>

      {!autostartMode && (ashesIntroActive || loaderTestMode !== null) && (
        <CinematicLoader
          key={reloadNonce}
          loadState={combinedLoadState}
          onRetry={handleRetryLoad}
          onDismissFallback={handleDismissLoader}
          forceReducedMotion={loaderTestMode === 'reduced'}
          isOpenworld={ashesIntroActive}
        />
      )}

      {/* Persistent 3D Universe + Phoenix Stage */}
      <StageErrorBoundary onFallback={() => setUseStaticFallback(true)}>
        <Suspense fallback={null}>
          <CosmosStage
            assetConfig={assetConfig}
            activeScene={isHome ? 'hero' : 'footer'}
            universeMode={isHome}
            calmMode={calmMode}
            engineRef={engineRef}
            reloadNonce={reloadNonce}
            onLoadProgress={handleEngineLoadProgress}
            onFallbackChange={setUseStaticFallback}
          />
        </Suspense>
      </StageErrorBoundary>

      {/* FLY THE MOKSHA BIRD — Separate 3D interactive flight experience */}
      {ashesIntroActive && (
        <RisesFromAshesIntro
          engineRef={engineRef}
          active={ashesIntroActive}
          onComplete={handleQuestExit}
        />
      )}

      {portalRevealPhase !== 'idle' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[70] pointer-events-none transition-opacity duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            opacity: portalRevealPhase === 'peak' ? 1 : 0,
            background:
              'radial-gradient(circle at 50% 45%, rgba(255, 240, 214, 0.98) 0%, rgba(232, 201, 141, 0.96) 40%, rgba(169, 67, 18, 0.94) 76%, rgba(8, 6, 4, 0.98) 100%)',
          }}
        />
      )}

      {!ashesIntroActive && !(isHome && pureIntro) && (
        <Navbar
          festival={festival}
          activeSection={activeStation}
          planCount={myPlan.count}
          onNavigate={handleSecondaryNavigate}
          onMenuOpenChange={handleNavMenuChange}
          onRegisterClick={handleRegisterOpen}
          onOpenPlan={() => setPlanOpen(true)}
          onOpenIndex={() => universeStageRef.current?.openIndexOverlay()}
          onFlyBirdClick={handleQuestEnter}
          flyBirdAvailable={ashesCapable}
        />
      )}

      {ashesIntroActive && !touchIntroDevice && <AudioControl />}

      <main
        id="main-content"
        aria-hidden={ashesIntroActive}
        className={
          ashesIntroActive
            ? 'relative z-10 opacity-0 invisible pointer-events-none'
            : isHome
              ? 'relative z-10 opacity-100 visible transition-opacity duration-500 pointer-events-none'
              : 'relative z-10 opacity-100 visible transition-opacity duration-500'
        }
      >
        {isHome ? (
          <>
            {/* Continuous Scroll-to-Flight Runway */}
            <div ref={runwayRef} className="relative h-[860svh] sm:h-[960svh] pointer-events-none" aria-hidden="true" />
            <FlightUniverseStage
              ref={universeStageRef}
              festival={festival}
              calmMode={calmMode}
              useStaticFallback={useStaticFallback}
              onToggleCalmMode={() => setCalmMode((c) => !c)}
              onFlyToStation={flyToStation}
              onStationChange={setActiveStation}
              onFocusStationChange={(id) => engineRef.current?.setFocusedUniverseStation(id)}
              onPickBanner={(x, y) => engineRef.current?.pickUniverseBanner(x, y) ?? null}
              onRegisterClick={handleRegisterOpen}
              onFlyBirdClick={handleQuestEnter}
              flyBirdAvailable={ashesCapable}
              isPlanSaved={myPlan.isSaved}
              onTogglePlan={myPlan.toggleItem}
              onLightboxOpenChange={handleLightboxChange}
              inLandingPage={inLandingPage}
            />
            <PostFlightLandingPage
              festival={festival}
              onRegisterClick={handleRegisterOpen}
              onNavigateSection={handleSecondaryNavigate}
              onReturnToFlight={() => flyToStation('home')}
            />
          </>
        ) : (
          <>
            <Suspense
              fallback={
                <div className="min-h-[75svh] flex items-center justify-center pt-24">
                  <p className="type-meta text-[#E8C98D]">Loading MOKSHA X...</p>
                </div>
              }
            >
              {renderSecondaryPage()}
            </Suspense>
            <FooterSection
              festival={festival}
              onNavigateSection={handleSecondaryNavigate}
              onRegisterClick={handleRegisterOpen}
            />
          </>
        )}
      </main>

      <MobileRegisterBar
        visible={!isHome && !ashesIntroActive}
        onRegisterClick={handleRegisterOpen}
      />

      <RegistrationModal
        open={registerOpen}
        onClose={handleRegisterClose}
        festival={festival}
        onOpenChange={handleModalChange}
      />

      <MyPlanDrawer
        open={planOpen}
        items={myPlan.items}
        onClose={() => setPlanOpen(false)}
        onRemove={myPlan.removeItem}
        onClearAll={myPlan.clearAll}
        onNavigate={handleSecondaryNavigate}
        onOpenChange={handleModalChange}
      />

      <MokshaGuide suppressed={ashesIntroActive || (isHome && pureIntro)} />
    </div>
  )
}

export default App
