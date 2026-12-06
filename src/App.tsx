import { Component, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { CosmosStage } from './components/CosmosStage'
import { Navbar } from './components/Navbar'
import { CinematicFlightStage } from './components/CinematicFlightStage'
import {
  SpatialFestivalCards,
  type SpatialCardsHandle,
} from './components/SpatialFestivalCards'
import { HeroSection } from './components/HeroSection'
import {
  UniverseManifestoSection,
  type UniverseManifestoHandle,
} from './components/UniverseManifestoSection'
import { CulturalArenasSection } from './components/CulturalArenasSection'
import { GuestsShowcaseSection } from './components/GuestsShowcaseSection'
import { PartnersTickerSection } from './components/PartnersTickerSection'
import { LegacyAndVoicesSection } from './components/LegacyAndVoicesSection'
import {
  PhoenixRebirthSection,
  type PhoenixRebirthHandle,
} from './components/PhoenixRebirthSection'
import { ChairmanMessageSection } from './components/ChairmanMessageSection'
import { ExcitedCtaSection } from './components/ExcitedCtaSection'
import { FooterSection } from './components/FooterSection'
import { AudioControl } from './components/AudioControl'
import { CinematicLoader } from './components/CinematicLoader'
import { ChapterRail, SectionDivider } from './components/ui/SectionPrimitives'
import { soundEngine } from './engine/SoundEngine'
import { DEFAULT_PHOENIX_CONFIG, loadPhoenixAssetConfig } from './config/phoenixConfig'
import {
  DEFAULT_FESTIVAL_DATA,
  loadFestivalConfig,
  type FestivalConfigData,
} from './config/festivalData'
import type { PhoenixEngine } from './engine/PhoenixEngine'
import type { ProjectedSpatialCard } from './engine/CinematicFlightTimeline'
import type { EngineLoadState, PhoenixAssetConfig, SceneId } from './engine/types'
import {
  computeRebirthScrollConfig,
  createScrollTriggerSnapConfig,
  markProgrammaticScroll,
  resolveScrollDeviceTier,
} from './config/scrollCalibration'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })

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
  const [isCompactJourney, setIsCompactJourney] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const [initialInIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    return !reduced && window.scrollY < 80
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
  const navChromeRef = useRef<HTMLDivElement | null>(null)
  const spatialCardsRef = useRef<SpatialCardsHandle | null>(null)
  const manifestoRef = useRef<UniverseManifestoHandle | null>(null)
  const rebirthRef = useRef<PhoenixRebirthHandle | null>(null)
  const overlayStateRef = useRef({ nav: false, modal: false })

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

  // Keep reduced-motion compact fallback synchronized
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncCompact = () => setIsCompactJourney(mq.matches)
    mq.addEventListener?.('change', syncCompact)
    return () => {
      mq.removeEventListener?.('change', syncCompact)
    }
  }, [])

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

  // Hero entrance choreography (respects prefers-reduced-motion)
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) return

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.hero-stagger',
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.95,
          stagger: 0.09,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      )
    })
    return () => ctx.revert()
  }, [])

  // Optional ?skipJourney=1 entry for direct Hero inspection (?autostart=1 dismisses loader into Chapter 1 Awakening)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const skipParam = new URLSearchParams(window.location.search).get('skipJourney') === '1'
    if (!skipParam) return undefined
    const id = window.requestAnimationFrame(() => {
      const heroEl = document.getElementById('hero')
      if (!heroEl) return
      markProgrammaticScroll(1200)
      engineRef.current?.setScrollState({
        journeyProgress: 1,
        inJourneyZone: false,
        introProgress: 1,
        inIntroZone: false,
      })
      spatialCardsRef.current?.updateFrame([], 1, false)
      if (navChromeRef.current) {
        navChromeRef.current.style.opacity = '1'
        navChromeRef.current.style.pointerEvents = 'auto'
      }
      heroEl.scrollIntoView({ behavior: 'instant' as ScrollBehavior })
      ScrollTrigger.update()
    })
    return () => window.cancelAnimationFrame(id)
  }, [])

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
          onEnter: () => setActiveScene(sceneName),
          onEnterBack: () => setActiveScene(sceneName),
        })
      })

      // 4. Scroll-Driven Edition (I -> X) & Calendar Odometer (imperative DOM update)
      ScrollTrigger.create({
        trigger: '#odometer-trigger',
        start: 'top 86%',
        end: 'bottom 32%',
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
            bridgeEl.dataset.featherPhase = phase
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

      // 8. Editorial Section Reveals (subtle, purposeful motion, bidirectional-safe, respects reduced-motion)
      if (!prefersReducedMotion) {
        const revealEls = gsap.utils.toArray<HTMLElement>('[data-reveal]')
        revealEls.forEach((el) => {
          gsap.fromTo(
            el,
            { y: 22, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.85,
              ease: 'power3.out',
              clearProps: 'transform',
              scrollTrigger: {
                trigger: el,
                start: 'top 86%',
                toggleActions: 'play none none reverse',
              },
            }
          )
        })
      }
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

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    markProgrammaticScroll(1400)
    soundEngine.playUiCue('chapter')
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (lenisRef.current && !prefersReducedMotion) {
      lenisRef.current.scrollTo(el, { offset: -20, duration: 1.15 })
    } else {
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' })
    }
  }, [])

  const scrollToY = useCallback((targetY: number) => {
    markProgrammaticScroll(1050)
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (lenisRef.current && !prefersReducedMotion) {
      lenisRef.current.scrollTo(targetY, { duration: 0.78 })
    } else {
      window.scrollTo({ top: targetY, behavior: prefersReducedMotion ? 'auto' : 'smooth' })
    }
  }, [])

  const handleJourneyProgress = useCallback((progress: number, inZone: boolean) => {
    engineRef.current?.setScrollState({
      journeyProgress: progress,
      inJourneyZone: inZone,
      introProgress: 1,
      inIntroZone: false,
    })

    if (!inZone) {
      spatialCardsRef.current?.updateFrame([], progress, false)
    }

    // Keep main Navbar & ChapterRail strictly hidden during the pinned 3D journey to prevent colliding chrome;
    // reveal them cleanly as soon as the visitor exits into the festival website (#hero).
    const navWrap = navChromeRef.current
    if (navWrap) {
      const revealAlpha = !inZone ? 1 : 0
      navWrap.style.opacity = String(revealAlpha)
      navWrap.style.pointerEvents = revealAlpha > 0.5 ? 'auto' : 'none'
    }
  }, [])

  const handleSpatialCardsUpdate = useCallback(
    (cards: readonly ProjectedSpatialCard[], progress: number, inZone: boolean) => {
      spatialCardsRef.current?.updateFrame(cards, progress, inZone)
    },
    []
  )

  const handleRelicReveal = useCallback(
    (cardId: string, ratio: number, stroke?: { u: number; v: number; radius: number; cleared?: boolean }) => {
      engineRef.current?.setRelicReveal(cardId, ratio, stroke)
    },
    []
  )

  const handleSkipJourney = useCallback(() => {
    const heroEl = document.getElementById('hero')
    if (!heroEl) return
    markProgrammaticScroll(1350)
    engineRef.current?.setScrollState({
      journeyProgress: 1,
      inJourneyZone: false,
      introProgress: 1,
      inIntroZone: false,
    })
    spatialCardsRef.current?.updateFrame([], 1, false)
    if (navChromeRef.current) {
      navChromeRef.current.style.opacity = '1'
      navChromeRef.current.style.pointerEvents = 'auto'
    }
    if (lenisRef.current) {
      lenisRef.current.scrollTo(heroEl, { offset: 0, immediate: true })
    } else {
      heroEl.scrollIntoView({ behavior: 'auto' })
    }
    ScrollTrigger.update()
  }, [])

  return (
    <div className="relative min-h-[100svh] bg-[#080604] text-[#FFF0D6]">
      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-[3px] focus:bg-[#15100C] focus:border focus:border-[#A98743] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:tracking-[0.14em] focus:uppercase focus:text-[#FFF0D6]"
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
        />
      )}

      {/* Persistent 3D Universe + Upgraded Multi-Viewport Phoenix Stage */}
      <StageErrorBoundary>
        <CosmosStage
          assetConfig={assetConfig}
          activeScene={activeScene}
          engineRef={engineRef}
          reloadNonce={reloadNonce}
          onLoadProgress={handleEngineLoadProgress}
          onSpatialCardsUpdate={handleSpatialCardsUpdate}
        />
      </StageErrorBoundary>

      {/* Camera-Synchronized 3D World-Space Ashbound Ember Relics (Desktop/Tablet only) */}
      {!isCompactJourney && (
        <SpatialFestivalCards
          ref={spatialCardsRef}
          onNavigate={scrollToSection}
          onRelicReveal={handleRelicReveal}
          mode="spatial-3d"
        />
      )}

      {/* Fixed Editorial Navigation Chrome & Chapter Rail (emerges seamlessly after Chapter 7 Final Expanse) */}
      <div
        ref={navChromeRef}
        className="transition-opacity duration-200"
        style={{
          opacity: initialInIntro ? 0 : 1,
          pointerEvents: initialInIntro ? 'none' : 'auto',
        }}
      >
        <Navbar
          festival={festival}
          activeScene={activeScene}
          onNavigate={scrollToSection}
          onMenuOpenChange={handleNavMenuChange}
        />

        {/* Desktop Right-Edge Editorial Chapter Progress Rail */}
        <ChapterRail activeScene={activeScene} onNavigate={scrollToSection} />
      </div>

      {/* Unobtrusive Cinematic Web Audio Soundscape Toggle */}
      <AudioControl />

      {/* Master 7-Chapter 3D Flight Journey + Complete Functional Festival Website */}
      <main id="main-content" className="relative z-10">
        <CinematicFlightStage
          onProgress={handleJourneyProgress}
          onSkip={handleSkipJourney}
          onNavigate={scrollToSection}
          onJumpToY={scrollToY}
          onRelicReveal={handleRelicReveal}
        />

        <HeroSection
          festival={festival}
          onExploreClick={() => scrollToSection('universe')}
          onRegisterClick={() => scrollToSection('excited')}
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

        <CulturalArenasSection onRegisterClick={() => scrollToSection('excited')} />

        <SectionDivider subtle />

        <GuestsShowcaseSection onModalOpenChange={handleModalChange} onScrollToY={scrollToY} />

        <SectionDivider subtle />

        <PartnersTickerSection festival={festival} />

        <SectionDivider subtle />

        <LegacyAndVoicesSection />

        {/* Golden Feather Bridge 2: Performer Showcase & Legacy -> Festival Finale (The Phoenix Returns) */}
        <div
          id="feather-bridge-2"
          data-feather-bridge="2"
          data-feather-phase="idle"
          data-feather-progress="0"
          aria-hidden="true"
          className="relative h-24 sm:h-32 pointer-events-none"
        />

        <PhoenixRebirthSection ref={rebirthRef} onReplayAssembly={handleReplayAssembly} />

        <ChairmanMessageSection festival={festival} />

        <ExcitedCtaSection festival={festival} onModalOpenChange={handleModalChange} />

        <FooterSection festival={festival} onNavigate={scrollToSection} />
      </main>
    </div>
  )
}

export default App
