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
import { RevealGuestsSection } from './components/RevealGuestsSection'
import {
  isRisesFromAshesCapable,
  isTouchPrimaryDevice,
} from './engine/risesFromAshes/checkEligibility'
import { HeroSection } from './components/HeroSection'
import {
  UniverseManifestoSection,
  type UniverseManifestoHandle,
} from './components/UniverseManifestoSection'
import { CulturalArenasSection } from './components/CulturalArenasSection'
import { PartnersTickerSection } from './components/PartnersTickerSection'
import {
  PhoenixRebirthSection,
  type PhoenixRebirthHandle,
} from './components/PhoenixRebirthSection'
import { ChairmanMessageSection } from './components/ChairmanMessageSection'
import { ExcitedCtaSection } from './components/ExcitedCtaSection'
import { FooterSection } from './components/FooterSection'
import { RegistrationModal } from './components/RegistrationModal'
import { ScheduleSection } from './components/ScheduleSection'
import { LegacyTimelineSection } from './components/LegacyTimelineSection'
import { MyPlanDrawer } from './components/MyPlanDrawer'
import { MokshaGuide } from './components/MokshaGuide'
import { useMyPlan } from './config/myPlan'
import { AudioControl } from './components/AudioControl'
import { CinematicLoader } from './components/CinematicLoader'
import { SectionDivider } from './components/ui/SectionPrimitives'
import { soundEngine } from './engine/SoundEngine'
import { DEFAULT_PHOENIX_CONFIG, loadPhoenixAssetConfig } from './config/phoenixConfig'
import {
  DEFAULT_FESTIVAL_DATA,
  loadFestivalConfig,
  type FestivalConfigData,
} from './config/festivalData'
import type { PhoenixEngine } from './engine/PhoenixEngine'
import type { EngineLoadState, PhoenixAssetConfig, SceneId } from './engine/types'
import {
  computeRebirthScrollConfig,
  createScrollTriggerSnapConfig,
  markProgrammaticScroll,
  resolveScrollDeviceTier,
} from './config/scrollCalibration'
import { setLenis } from './utils/smoothScroll'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })

// Three.js and the WebGL engine stay off the critical path: the editorial shell
// paints first, then the cosmos stage streams in behind the CinematicLoader.
const CosmosStage = lazy(() =>
  import('./components/CosmosStage').then((module) => ({ default: module.CosmosStage }))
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
  const [loaderDismissed, setLoaderDismissed] = useState(() => autostartMode)
  // The open world is no longer the mandatory opening: it is the optional
  // "REVEAL THE GUESTS" side quest, so it stays unmounted until the visitor asks for it.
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
  const manifestoRef = useRef<UniverseManifestoHandle | null>(null)
  const rebirthRef = useRef<PhoenixRebirthHandle | null>(null)
  const [registerOpen, setRegisterOpen] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  const overlayStateRef = useRef({ nav: false, modal: false })
  const questReturnScrollRef = useRef(0)
  const questActiveRef = useRef(false)
  const questHistoryPushedRef = useRef(false)
  const introZoneRef = useRef(false)
  const myPlan = useMyPlan()

  // Non-blocking runtime config hydration + real typography readiness tracking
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

  // Keep page scroll & Lenis cleanly locked while the interactive Rises From The Ashes intro is active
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

  // Optional dev/QA inspection mode via ?loaderTest=slow|fast|error|reduced (never active for normal visitors)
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

  // Synchronize optional procedural Web Audio loading ambience & milestone cues (strictly muted until enabled)
  useEffect(() => {
    soundEngine.syncLoadingProgress(combinedLoadState.progress / 100, !combinedLoadState.ready)
  }, [combinedLoadState.progress, combinedLoadState.ready])

  // Pause / resume Lenis and body scroll cleanly when navigation drawer or modal opens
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

  // Track quest activity for the history/popstate bridge without re-binding listeners.
  useEffect(() => {
    questActiveRef.current = ashesIntroActive
  }, [ashesIntroActive])

  // Hero entrance choreography (runs when website Hero becomes visible; respects prefers-reduced-motion)
  useEffect(() => {
    if (ashesIntroActive || !combinedLoadState.ready) return undefined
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
  }, [ashesIntroActive, combinedLoadState.ready])

  // Ensure #hero sits cleanly at top when intro is bypassed or completed
  useEffect(() => {
    if (ashesIntroActive || typeof window === 'undefined') return undefined
    const id = window.requestAnimationFrame(() => {
      ScrollTrigger.sort()
      ScrollTrigger.refresh()
      lenisRef.current?.resize()
    })
    return () => window.cancelAnimationFrame(id)
  }, [ashesIntroActive])

  // Lenis Smooth Scroll + Zero-Re-Render GSAP ScrollTrigger Choreography
  useEffect(() => {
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
      // 1. Global scroll progress -> 3D PhoenixEngine cosmos parallax (zero React re-renders)
      ScrollTrigger.create({
        trigger: document.body,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          engineRef.current?.setScrollState({ globalProgress: self.progress })
        },
      })

      // 2. Hero exit scroll scrub -> organic fire burn-out as visitor scrolls into The Decade
      ScrollTrigger.create({
        trigger: '#hero',
        start: 'top top',
        end: 'bottom 25%',
        scrub: true,
        onUpdate: (self) => {
          engineRef.current?.setScrollState({ heroExitProgress: self.progress })
        },
      })

      // 3. Section scene transitions (~10 discrete updates across the full journey)
      const sections = gsap.utils.toArray<HTMLElement>('[data-scene]')
      sections.forEach((el) => {
        const sceneName = el.dataset.scene as SceneId | undefined
        if (!sceneName) return
        ScrollTrigger.create({
          trigger: el,
          start: 'top 56%',
          end: 'bottom 44%',
          onEnter: () => {
            engineRef.current?.setScene(sceneName)
            startTransition(() => {
              setActiveScene((prev) => (prev === sceneName ? prev : sceneName))
              if (el.id) setActiveSection(el.id)
            })
          },
          onEnterBack: () => {
            engineRef.current?.setScene(sceneName)
            startTransition(() => {
              setActiveScene((prev) => (prev === sceneName ? prev : sceneName))
              if (el.id) setActiveSection(el.id)
            })
          },
        })
      })

      // 4. Scroll-Driven Edition (I -> X) & Calendar Odometer (settles cleanly before center viewport)
      ScrollTrigger.create({
        trigger: '#odometer-trigger',
        start: 'top 90%',
        end: 'top 44%',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          manifestoRef.current?.setOdometerProgress(self.progress)
        },
      })

      // 5. Scroll-Illuminated Manifesto Prose (imperative DOM update)
      ScrollTrigger.create({
        trigger: '#manifesto-trigger',
        start: 'top 80%',
        end: 'bottom 34%',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          manifestoRef.current?.setManifestoProgress(self.progress)
        },
      })

      // 6. Climax Sequence: The Phoenix Returns (responsive scrub + gentle 3-phase directional snap)
      const rebirthInitialCfg = computeRebirthScrollConfig(window.innerWidth)
      ScrollTrigger.create({
        id: 'phoenix-rebirth-climax',
        trigger: '#rebirth',
        start: 'top 72%',
        end: 'bottom 52%',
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
        onEnterBack: () => {
          engineRef.current?.setScrollState({ inRebirthZone: true })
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
      })

      // 7. THE GOLDEN FEATHER — 3D Section Transitions at the 3 major chapter boundaries
      const featherBridges = gsap.utils.toArray<HTMLElement>('[data-feather-bridge]')
      featherBridges.forEach((bridgeEl) => {
        const bridgeIdx = Number(bridgeEl.dataset.featherBridge || '0')
        ScrollTrigger.create({
          trigger: bridgeEl,
          start: 'top 72%',
          end: 'bottom 28%',
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const p = self.isActive ? self.progress : 0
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
          },
          onLeave: () => {
            bridgeEl.dataset.featherProgress = '0'
            bridgeEl.dataset.featherPhase = 'idle'
            engineRef.current?.setScrollState({ featherProgress: 0 })
          },
          onLeaveBack: () => {
            bridgeEl.dataset.featherProgress = '0'
            bridgeEl.dataset.featherPhase = 'idle'
            engineRef.current?.setScrollState({ featherProgress: 0 })
          },
        })
      })

      // Section blocks remain immediately crisp without blanket fade-in animations
    })

    // Debounced ScrollTrigger + Lenis refresh on viewport resize & orientation change
    let resizeTimer = 0
    let lastWidth = window.innerWidth
    const scheduleRefresh = () => {
      const nextWidth = window.innerWidth
      // Ignore height-only mobile browser chrome collapse while preserving real resizes & rotations
      if (resolveScrollDeviceTier(nextWidth) === 'mobile' && Math.abs(nextWidth - lastWidth) < 2) {
        return
      }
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
  }, [])

  // Refresh ScrollTrigger & Lenis measurements once custom fonts finish rendering
  useEffect(() => {
    if (!fontsReady) return undefined
    const id = window.requestAnimationFrame(() => {
      ScrollTrigger.sort()
      ScrollTrigger.refresh()
      lenisRef.current?.resize()
    })
    return () => window.cancelAnimationFrame(id)
  }, [fontsReady])

  // The engine can finish loading after the intro has already measured its scroll
  // position. Re-apply the live intro progress so the visitor always lands in the void.
  useEffect(() => {
    if (!engineLoadState.ready) return undefined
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
  }, [engineLoadState.ready, reloadNonce])

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    // Synchronously release any active overlay scroll-lock (e.g. Index drawer or modal)
    // before calling Lenis.scrollTo, otherwise Lenis ignores scrollTo while stopped.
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

  // Hide the navigation while the pinned opening owns the viewport, then restore it the
  // moment the hero reaches the top. Derived from scroll geometry, so a fast jump or a
  // ScrollTrigger refresh can never leave the chrome stuck in the wrong state.
  useEffect(() => {
    if (ashesIntroActive) return undefined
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
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
    }
  }, [ashesIntroActive, reloadNonce, fontsReady])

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
    if (questActiveRef.current) return
    questActiveRef.current = true
    questReturnScrollRef.current = window.scrollY || window.pageYOffset || 0
    lenisRef.current?.stop()
    document.body.style.overflow = 'hidden'
    setAshesIntroActive(true)

    if (typeof window !== 'undefined') {
      window.history.pushState({ mokshaQuest: true }, '')
      questHistoryPushedRef.current = true
    }
  }, [])

  const handleQuestExit = useCallback((fromPortal = false) => {
    if (fromPortal) {
      // Hold full golden portal veil while swapping behind it to Hero Cosmic Sky + Phoenix, then dissolve smoothly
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
    // The world mounts as a full-screen overlay and the homepage is hidden while it is
    // open, so the document is short at this instant. Wait for the layout to be restored
    // (two frames) before restoring the scroll position, otherwise the browser clamps the
    // jump to the current document height and the visitor lands at the top of the page.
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

    // Leaving through the in-game return should also drop the history entry we pushed,
    // so the browser back button never re-opens a finished quest.
    if (questHistoryPushedRef.current) {
      questHistoryPushedRef.current = false
      window.history.back()
    }
  }, [])

  // Browser back inside the side quest returns to the homepage instead of leaving the site.
  useEffect(() => {
    const onPopState = () => {
      if (!questActiveRef.current) return
      questHistoryPushedRef.current = false
      handleQuestExit(false)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [handleQuestExit])

  return (
    <div className="relative min-h-[100svh] bg-[#080604] text-[#FFF0D6]">
      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 moksha-btn-secondary px-4 py-2.5 text-xs font-semibold tracking-[0.12em] uppercase"
      >
        Skip to content
      </a>

      {/* THE AWAKENING — Mythical Cinematic Loading Experience (real asset readiness) */}
      {!autostartMode && (
        <CinematicLoader
          key={reloadNonce}
          loadState={combinedLoadState}
          onRetry={handleRetryLoad}
          onDismissFallback={handleDismissLoader}
          forceReducedMotion={loaderTestMode === 'reduced'}
          isOpenworld={ashesIntroActive}
        />
      )}

      {/* Persistent 3D Universe + Upgraded Multi-Viewport Phoenix Stage */}
      <StageErrorBoundary>
        <Suspense fallback={null}>
          <CosmosStage
            assetConfig={assetConfig}
            activeScene={activeScene}
            engineRef={engineRef}
            reloadNonce={reloadNonce}
            onLoadProgress={handleEngineLoadProgress}
          />
        </Suspense>
      </StageErrorBoundary>

      {/* REVEAL THE GUESTS — Optional 3D side quest (the open world stays unmounted until entered) */}
      {ashesIntroActive && (
        <RisesFromAshesIntro
          engineRef={engineRef}
          active={ashesIntroActive}
          onComplete={handleQuestExit}
        />
      )}

      {/* Persistent Portal Exit Veil dissolving directly into Hero Cosmic Sky & Phoenix */}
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

      {/* Fixed Global Sticky Navigation (mounted strictly when website is active so only one Sound control exists) */}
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
          />
        </div>
      )}

      {/* Single Sound Control for the 3D side quest (Website uses Navbar Sound control) */}
      {ashesIntroActive && !touchIntroDevice && <AudioControl />}

      {/* Complete Functional Festival Website (concealed while the side quest runs) */}
      <main
        id="main-content"
        aria-hidden={ashesIntroActive}
        className={
          ashesIntroActive
            ? 'relative z-10 opacity-0 invisible pointer-events-none'
            : 'relative z-10 opacity-100 visible transition-opacity duration-500'
        }
      >

        {/* BIRTH OF THE PHOENIX — scroll-driven creation sequence that hands off into the hero */}
        <CinematicPhoenixIntro
          brandRoman={festival.edition.roman}
          tagline={festival.edition.tagline}
          onProgress={handleIntroProgress}
          onSkip={handleSkipIntro}
        />

        <HeroSection
          festival={festival}
          onExploreClick={() => scrollToSection('arenas')}
          onRegisterClick={handleRegisterOpen}
        />

        {/* Golden Feather Bridge 0: Phoenix Cinematic Journey / Hero -> Main Website Discovery */}
        <div
          id="feather-bridge-0"
          data-feather-bridge="0"
          data-feather-phase="idle"
          data-feather-progress="0"
          aria-hidden="true"
          className="relative h-24 sm:h-32 pointer-events-none"
        />

        <UniverseManifestoSection ref={manifestoRef} festival={festival} />

        {/* REVEAL THE GUESTS — the optional side quest entry, secondary to the Phoenix */}
        <RevealGuestsSection
          questAvailable={ashesCapable}
          onEnter={handleQuestEnter}
          onOpenArchive={() => scrollToSection('legacy')}
        />

        {/* Golden Feather Bridge 1: About / Decade Section -> Major Festival Discovery (Arenas) */}
        <div
          id="feather-bridge-1"
          data-feather-bridge="1"
          data-feather-phase="idle"
          data-feather-progress="0"
          aria-hidden="true"
          className="relative h-24 sm:h-32 pointer-events-none"
        >
          <SectionDivider subtle />
        </div>

        <CulturalArenasSection
          onRegisterClick={handleRegisterOpen}
          isSaved={myPlan.isSaved}
          onTogglePlan={myPlan.toggleItem}
        />

        <SectionDivider subtle />

        <ScheduleSection
          festival={festival}
          isSaved={myPlan.isSaved}
          onTogglePlan={myPlan.toggleItem}
        />

        <SectionDivider subtle />

        <LegacyTimelineSection />

        <SectionDivider subtle />

        <ChairmanMessageSection festival={festival} />

        <SectionDivider subtle />

        <PartnersTickerSection festival={festival} />

        <SectionDivider subtle />

        <PhoenixRebirthSection ref={rebirthRef} onReplayAssembly={handleReplayAssembly} />

        <ExcitedCtaSection
          festival={festival}
          onModalOpenChange={handleModalChange}
          onRegisterClick={handleRegisterOpen}
        />

        <FooterSection festival={festival} onNavigate={scrollToSection} />
      </main>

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
