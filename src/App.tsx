import {
  Component,
  lazy,
  startTransition,
  Suspense,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { Navbar } from './components/Navbar'
import { RisesFromAshesIntro } from './components/RisesFromAshesIntro'
import { CinematicPhoenixIntro } from './components/CinematicPhoenixIntro'
import {
  isRisesFromAshesCapable,
  isTouchPrimaryDevice,
} from './engine/risesFromAshes/checkEligibility'
import { HeroSection } from './components/HeroSection'
import { ScaleSection } from './components/ScaleSection'
import { MerchandiseSection } from './components/MerchandiseSection'
import { MainEventsSection } from './components/MainEventsSection'
import { CompetitionsSection } from './components/CompetitionsSection'
import { HistoricalArtistsSection } from './components/HistoricalArtistsSection'
import { GallerySection } from './components/GallerySection'
import {
  PhoenixRebirthSection,
  type PhoenixRebirthHandle,
} from './components/PhoenixRebirthSection'
import { FinalRegistrationCtaSection } from './components/FinalRegistrationCtaSection'
import { FooterSection } from './components/FooterSection'
import { RegistrationModal } from './components/RegistrationModal'
import { MobileRegisterBar } from './components/MobileRegisterBar'
import { MyPlanDrawer } from './components/MyPlanDrawer'
import { MokshaGuide } from './components/MokshaGuide'
import { useMyPlan } from './config/myPlan'
import { AudioControl } from './components/AudioControl'
import { CinematicLoader } from './components/CinematicLoader'
import { SectionDivider } from './components/ui/SectionPrimitives'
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
import type { EngineLoadState, PhoenixAssetConfig, SceneId } from './engine/types'
import {
  computeRebirthScrollConfig,
  createScrollTriggerSnapConfig,
  markProgrammaticScroll,
  resolveScrollDeviceTier,
} from './config/scrollCalibration'
import { setLenis } from './utils/smoothScroll'
import { useRouter } from './router/RouterContext'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })

// Three.js and the WebGL engine stay off the critical path: the editorial shell
// paints first, then the cosmos stage streams in behind the CinematicLoader.
const CosmosStage = lazy(() =>
  import('./components/CosmosStage').then((module) => ({ default: module.CosmosStage }))
)

// Lazy-loaded secondary pages keep the initial homepage bundle lean.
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

class StageErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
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
  const [activeScene, setActiveScene] = useState<SceneId>('hero')
  const [activeSection, setActiveSection] = useState<string>('hero')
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
  // Skip blocking loader when landing directly on a nested route so deep links open immediately.
  const [loaderDismissed, setLoaderDismissed] = useState(
    () => autostartMode || (typeof window !== 'undefined' && window.location.pathname !== '/')
  )
  const [ashesIntroActive, setAshesIntroActive] = useState(false)
  const [introZoneActive, setIntroZoneActive] = useState(false)
  const [portalRevealPhase, setPortalRevealPhase] = useState<'idle' | 'peak' | 'fading'>('idle')
  const [ashesCapable] = useState<boolean>(() => isRisesFromAshesCapable())
  const [touchIntroDevice] = useState<boolean>(() => isTouchPrimaryDevice())
  const [engineLoadState, setEngineLoadState] = useState<EngineLoadState>({
    progress: 4,
    stage: 'Awakening the cosmos',
    phase: 'void',
    ready: false,
    error: null,
  })

  const engineRef = useRef<PhoenixEngine | null>(null)
  const lenisRef = useRef<Lenis | null>(null)
  const navChromeRef = useRef<HTMLDivElement | null>(null)
  const rebirthRef = useRef<PhoenixRebirthHandle | null>(null)
  const [registerOpen, setRegisterOpen] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  const overlayStateRef = useRef({ nav: false, modal: false })
  const questReturnScrollRef = useRef(0)
  const questActiveRef = useRef(false)
  const questHistoryPushedRef = useRef(false)
  const introZoneRef = useRef(false)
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
    if (ashesIntroActive) {
      lenisRef.current?.stop()
      document.body.style.overflow = 'hidden'
    } else {
      const overlayLocked = overlayStateRef.current.nav || overlayStateRef.current.modal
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

  const handleReplayAssembly = useCallback(() => {
    engineRef.current?.triggerParticleAssemblyReplay()
    soundEngine.playIgnitionSurge(0.85, true)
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

  const syncScrollLock = useCallback((source: 'nav' | 'modal', open: boolean) => {
    overlayStateRef.current[source] = open
    const locked = overlayStateRef.current.nav || overlayStateRef.current.modal
    if (locked) {
      lenisRef.current?.stop()
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
      lenisRef.current?.start()
    }
  }, [])

  const handleNavMenuChange = useCallback(
    (open: boolean) => syncScrollLock('nav', open),
    [syncScrollLock]
  )

  const handleModalChange = useCallback(
    (open: boolean) => syncScrollLock('modal', open),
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

  // Hero entrance choreography
  useEffect(() => {
    if (!isHome || ashesIntroActive || !combinedLoadState.ready) return undefined
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) return undefined

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.hero-stagger',
        { y: 16, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.78,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      )
    })
    return () => ctx.revert()
  }, [isHome, ashesIntroActive, combinedLoadState.ready])

  // Lenis + ScrollTrigger setup for homepage
  useEffect(() => {
    if (!isHome) {
      engineRef.current?.setScene('footer')
      return undefined
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const deviceTier = resolveScrollDeviceTier(window.innerWidth)

    const lenis = new Lenis({
      duration: prefersReducedMotion ? 0 : deviceTier === 'desktop' ? 1.04 : 0.86,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: !prefersReducedMotion && deviceTier !== 'mobile',
      wheelMultiplier: deviceTier === 'desktop' ? 0.92 : 0.96,
      syncTouch: false,
      touchMultiplier: 1.0,
    })
    lenisRef.current = lenis
    setLenis(lenis)

    lenis.on('scroll', ScrollTrigger.update)

    const handleScrollTriggerRefresh = () => {
      lenis.resize()
    }
    ScrollTrigger.addEventListener('refresh', handleScrollTriggerRefresh)

    const rafTick = (time: number) => {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(rafTick)
    gsap.ticker.lagSmoothing(0)

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: document.body,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          engineRef.current?.setScrollState({ globalProgress: self.progress })
        },
      })

      // Bidirectional Phoenix -> Golden Feather particle transition across Hero exit & Bridge 0
      ScrollTrigger.create({
        id: 'hero-to-feather',
        trigger: '#hero',
        endTrigger: '#feather-bridge-0',
        start: 'top top',
        end: 'bottom 25%',
        scrub: true,
        invalidateOnRefresh: true,
        onEnter: (self) => {
          engineRef.current?.setScrollState({ heroExitProgress: self.progress })
        },
        onLeave: () => {
          engineRef.current?.setScrollState({ heroExitProgress: 1 })
        },
        onEnterBack: (self) => {
          engineRef.current?.setScrollState({ heroExitProgress: self.progress })
        },
        onLeaveBack: () => {
          engineRef.current?.setScrollState({ heroExitProgress: 0 })
        },
        onUpdate: (self) => {
          engineRef.current?.setScrollState({ heroExitProgress: self.progress })
        },
        onRefresh: (self) => {
          engineRef.current?.setScrollState({ heroExitProgress: self.progress })
        },
      })

      const sections = gsap.utils.toArray<HTMLElement>('[data-scene]')
      sections.forEach((el, idx) => {
        const sceneName = el.dataset.scene as SceneId | undefined
        if (!sceneName) return
        const activate = () => {
          engineRef.current?.setScene(sceneName)
          startTransition(() => {
            setActiveScene((prev) => (prev === sceneName ? prev : sceneName))
            if (el.id) setActiveSection(el.id)
          })
        }
        ScrollTrigger.create({
          trigger: el,
          start: 'top 56%',
          end: 'bottom 44%',
          onEnter: activate,
          onEnterBack: activate,
          onLeaveBack: () => {
            if (idx > 0) {
              const prevEl = sections[idx - 1]
              const prevScene = prevEl?.dataset.scene as SceneId | undefined
              if (prevScene) {
                engineRef.current?.setScene(prevScene)
                startTransition(() => {
                  setActiveScene((prev) => (prev === prevScene ? prev : prevScene))
                  if (prevEl.id) setActiveSection(prevEl.id)
                })
              }
            }
          },
        })
      })

      // Climax Sequence: The Phoenix Returns (bidirectional Feather <-> Phoenix)
      const rebirthInitialCfg = computeRebirthScrollConfig(window.innerWidth)
      ScrollTrigger.create({
        id: 'phoenix-rebirth-climax',
        trigger: '#rebirth',
        start: 'top 74%',
        end: 'bottom 48%',
        scrub: prefersReducedMotion ? true : rebirthInitialCfg.scrub,
        invalidateOnRefresh: true,
        snap: prefersReducedMotion
          ? undefined
          : createScrollTriggerSnapConfig(
              () => computeRebirthScrollConfig(window.innerWidth).snapPoints,
              rebirthInitialCfg.snap
            ),
        onEnter: () => {
          engineRef.current?.setScrollState({ inRebirthZone: true })
        },
        onLeave: () => {
          engineRef.current?.setScrollState({ rebirthProgress: 1, inRebirthZone: false })
          rebirthRef.current?.setProgress(1)
        },
        onEnterBack: (self) => {
          engineRef.current?.setScrollState({
            rebirthProgress: self.progress,
            inRebirthZone: true,
          })
          rebirthRef.current?.setProgress(self.progress)
        },
        onLeaveBack: () => {
          engineRef.current?.setScrollState({ rebirthProgress: 0, inRebirthZone: false })
          rebirthRef.current?.setProgress(0)
        },
        onUpdate: (self) => {
          engineRef.current?.setScrollState({
            rebirthProgress: self.progress,
            inRebirthZone: self.isActive,
          })
          rebirthRef.current?.setProgress(self.progress)
        },
        onRefresh: (self) => {
          engineRef.current?.setScrollState({
            rebirthProgress: self.progress,
            inRebirthZone: self.isActive,
          })
          rebirthRef.current?.setProgress(self.progress)
        },
      })

      // Secondary Golden Feather chapter bridge (between Events and Competitions)
      const featherBridges = gsap.utils.toArray<HTMLElement>('[data-feather-bridge]')
      featherBridges.forEach((bridgeEl) => {
        const bridgeIdx = Number(bridgeEl.dataset.featherBridge || '0')
        if (bridgeIdx === 0) return
        const syncBridge = (p: number) => {
          bridgeEl.dataset.featherProgress = p.toFixed(3)
          const phase =
            p <= 0.005 || p >= 0.995
              ? 'idle'
              : p < 0.22
                ? 'arrival'
                : p < 0.46
                  ? 'rotation'
                  : p < 0.64
                    ? 'passage'
                    : p < 0.88
                      ? 'disintegration'
                      : 'reveal'
          if (bridgeEl.dataset.featherPhase !== phase) {
            bridgeEl.dataset.featherPhase = phase
          }
          engineRef.current?.setScrollState({
            featherProgress: p,
            featherBridgeIndex: bridgeIdx,
          })
        }
        ScrollTrigger.create({
          trigger: bridgeEl,
          start: 'top 74%',
          end: 'bottom 26%',
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => syncBridge(self.isActive ? self.progress : 0),
          onLeave: () => syncBridge(0),
          onLeaveBack: () => syncBridge(0),
          onRefresh: (self) => syncBridge(self.isActive ? self.progress : 0),
        })
      })
    })

    let resizeTimer = 0
    let lastWidth = window.innerWidth
    const scheduleRefresh = () => {
      const nextWidth = window.innerWidth
      if (Math.abs(nextWidth - lastWidth) < 2) return
      lastWidth = nextWidth
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        ScrollTrigger.sort()
        ScrollTrigger.refresh()
        lenis.resize()
      }, 180)
    }
    const scheduleOrientationRefresh = () => {
      lastWidth = window.innerWidth
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        ScrollTrigger.sort()
        ScrollTrigger.refresh()
        lenis.resize()
      }, 240)
    }
    window.addEventListener('resize', scheduleRefresh, { passive: true })
    window.addEventListener('orientationchange', scheduleOrientationRefresh, { passive: true })

    return () => {
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', scheduleRefresh)
      window.removeEventListener('orientationchange', scheduleOrientationRefresh)
      ScrollTrigger.removeEventListener('refresh', handleScrollTriggerRefresh)
      ctx.revert()
      gsap.ticker.remove(rafTick)
      lenis.destroy()
      lenisRef.current = null
      setLenis(null)
      document.body.style.overflow = ''
    }
  }, [isHome])

  useEffect(() => {
    if (!fontsReady || !isHome) return undefined
    const id = window.requestAnimationFrame(() => {
      ScrollTrigger.sort()
      ScrollTrigger.refresh()
      lenisRef.current?.resize()
    })
    return () => window.cancelAnimationFrame(id)
  }, [fontsReady, isHome])

  useEffect(() => {
    if (!engineLoadState.ready || !isHome) return undefined
    const id = window.requestAnimationFrame(() => {
      const introTrigger = ScrollTrigger.getById('phoenix-cinematic-intro')
      if (!introTrigger) return
      const progress = introTrigger.progress
      engineRef.current?.setScrollState({
        introProgress: progress,
        inIntroZone: progress < 0.995,
      })
    })
    return () => window.cancelAnimationFrame(id)
  }, [engineLoadState.ready, reloadNonce, isHome])

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    overlayStateRef.current.nav = false
    overlayStateRef.current.modal = false
    document.body.style.overflow = ''
    lenisRef.current?.start()

    markProgrammaticScroll(1400)
    soundEngine.playUiCue('chapter')
    setActiveSection(id)

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (lenisRef.current && !prefersReducedMotion) {
      lenisRef.current.scrollTo(el, { offset: -76, duration: 1.15, force: true })
    } else {
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' })
    }
  }, [])

  const handleIntroProgress = useCallback((progress: number, inZone: boolean) => {
    engineRef.current?.setScrollState({ introProgress: progress, inIntroZone: inZone })
  }, [])

  // Hide chrome only while the pinned opening on '/' owns the viewport
  useEffect(() => {
    if (ashesIntroActive || !isHome) {
      if (introZoneRef.current) {
        introZoneRef.current = false
        setIntroZoneActive(false)
      }
      return undefined
    }
    const sync = () => {
      const hero = document.getElementById('hero')
      const intro = document.getElementById('phoenix-intro')
      if (!hero || !intro) {
        if (introZoneRef.current) {
          introZoneRef.current = false
          setIntroZoneActive(false)
        }
        return
      }
      const hide = window.scrollY < hero.offsetTop - 8
      if (introZoneRef.current !== hide) {
        introZoneRef.current = hide
        setIntroZoneActive(hide)
      }
    }
    sync()
    const timer = window.setTimeout(sync, 900)
    window.addEventListener('scroll', sync, { passive: true })
    window.addEventListener('resize', sync, { passive: true })
    ScrollTrigger.addEventListener('refresh', sync)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
      ScrollTrigger.removeEventListener('refresh', sync)
    }
  }, [ashesIntroActive, reloadNonce, fontsReady, isHome])

  const handleSkipIntro = useCallback(() => {
    markProgrammaticScroll(1500)
    soundEngine.playUiCue('chapter')
    const hero = document.getElementById('hero')
    if (!hero) return
    if (lenisRef.current) {
      lenisRef.current.scrollTo(hero, { duration: 1.05, force: true })
    } else {
      hero.scrollIntoView({ behavior: 'smooth' })
    }
  }, [])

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

  const handleQuestExit = useCallback((fromPortal = false) => {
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
        ScrollTrigger.sort()
        ScrollTrigger.refresh()
        lenisRef.current?.resize()
        lenisRef.current?.start()
        if (lenisRef.current) {
          lenisRef.current.scrollTo(returnY, { immediate: true, force: true })
        } else {
          window.scrollTo(0, returnY)
        }
      })
    })

    if (questHistoryPushedRef.current) {
      questHistoryPushedRef.current = false
      window.history.back()
    }
  }, [])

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

      {!autostartMode && isHome && (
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
      <StageErrorBoundary>
        <Suspense fallback={null}>
          <CosmosStage
            assetConfig={assetConfig}
            activeScene={isHome ? activeScene : 'footer'}
            engineRef={engineRef}
            reloadNonce={reloadNonce}
            onLoadProgress={handleEngineLoadProgress}
          />
        </Suspense>
      </StageErrorBoundary>

      {/* FLY THE MOKSHA BIRD — Optional 3D interactive flight experience */}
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

      {!ashesIntroActive && (
        <div
          ref={navChromeRef}
          className={`transition-opacity duration-500 ${
            introZoneActive ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          <Navbar
            festival={festival}
            activeSection={activeSection}
            planCount={myPlan.count}
            onNavigate={scrollToSection}
            onMenuOpenChange={handleNavMenuChange}
            onRegisterClick={handleRegisterOpen}
            onOpenPlan={() => setPlanOpen(true)}
            onFlyBirdClick={handleQuestEnter}
            flyBirdAvailable={ashesCapable}
          />
        </div>
      )}

      {ashesIntroActive && !touchIntroDevice && <AudioControl />}

      <main
        id="main-content"
        aria-hidden={ashesIntroActive}
        className={
          ashesIntroActive
            ? 'relative z-10 opacity-0 invisible pointer-events-none'
            : 'relative z-10 opacity-100 visible transition-opacity duration-500'
        }
      >
        {isHome ? (
          <>
            <CinematicPhoenixIntro
              brandRoman={festival.edition.roman}
              tagline={festival.edition.tagline}
              onProgress={handleIntroProgress}
              onSkip={handleSkipIntro}
            />

            <HeroSection
              festival={festival}
              onExploreClick={() => scrollToSection('scale')}
              onRegisterClick={handleRegisterOpen}
              onFlyBirdClick={handleQuestEnter}
              flyBirdAvailable={ashesCapable}
            />

            {/* Golden Feather Bridge 0: Hero Phoenix -> Particle Fragmentation -> Golden Feather -> Scale */}
            <div
              id="feather-bridge-0"
              data-feather-bridge="0"
              data-feather-phase="idle"
              data-feather-progress="0"
              aria-hidden="true"
              className="relative h-36 sm:h-48 pointer-events-none"
            />

            {/* Exact 8-section homepage architecture */}
            <ScaleSection />
            <MerchandiseSection />
            <SectionDivider subtle />
            <MainEventsSection />

            {/* Golden Feather Bridge 1: Events -> Competitions */}
            <div
              id="feather-bridge-1"
              data-feather-bridge="1"
              data-feather-phase="idle"
              data-feather-progress="0"
              aria-hidden="true"
              className="relative h-28 sm:h-36 pointer-events-none"
            >
              <SectionDivider subtle />
            </div>

            <CompetitionsSection />
            <HistoricalArtistsSection />
            <GallerySection />

            <PhoenixRebirthSection ref={rebirthRef} onReplayAssembly={handleReplayAssembly} />

            <FinalRegistrationCtaSection onRegisterClick={handleRegisterOpen} />
            <FooterSection
              festival={festival}
              onNavigateSection={scrollToSection}
              onRegisterClick={handleRegisterOpen}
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
              onNavigateSection={scrollToSection}
              onRegisterClick={handleRegisterOpen}
            />
          </>
        )}
      </main>

      <MobileRegisterBar
        visible={!ashesIntroActive && !introZoneActive}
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
        onNavigate={scrollToSection}
        onOpenChange={handleModalChange}
      />

      <MokshaGuide suppressed={introZoneActive || ashesIntroActive} />
    </div>
  )
}

export default App
