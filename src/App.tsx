import { Component, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { CosmosStage } from './components/CosmosStage'
import { Navbar } from './components/Navbar'
import { CinematicPhoenixIntro } from './components/CinematicPhoenixIntro'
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
import type { EngineLoadState, PhoenixAssetConfig, SceneId } from './engine/types'

gsap.registerPlugin(ScrollTrigger)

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
          className="fixed inset-0 z-0 pointer-events-none bg-[#070912]"
          style={{
            background:
              'radial-gradient(circle at 50% 34%, rgba(66, 20, 33, 0.36), #070912 68%)',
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
  const [loaderDismissed, setLoaderDismissed] = useState(false)
  const [engineLoadState, setEngineLoadState] = useState<EngineLoadState>({
    progress: 4,
    stage: 'Awakening the cosmos',
    ready: false,
    error: null,
  })

  const engineRef = useRef<PhoenixEngine | null>(null)
  const lenisRef = useRef<Lenis | null>(null)
  const navChromeRef = useRef<HTMLDivElement | null>(null)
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

  const handleEngineLoadProgress = useCallback((state: EngineLoadState) => {
    setEngineLoadState(state)
  }, [])

  const handleRetryLoad = useCallback(() => {
    setLoaderDismissed(false)
    setEngineLoadState({
      progress: 6,
      stage: 'Re-awakening the cosmos',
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

  const combinedLoadState: EngineLoadState = {
    progress: loaderDismissed
      ? 100
      : Math.min(100, Math.round(engineLoadState.progress * 0.94 + (fontsReady ? 6 : 0))),
    stage:
      engineLoadState.ready && !fontsReady ? 'Illuminating typography' : engineLoadState.stage,
    ready: loaderDismissed || (engineLoadState.ready && fontsReady),
    error: engineLoadState.error,
    usedFallback: engineLoadState.usedFallback,
  }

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

  // Lenis Smooth Scroll + Zero-Re-Render GSAP ScrollTrigger Choreography
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const lenis = new Lenis({
      duration: prefersReducedMotion ? 0 : 1.12,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: !prefersReducedMotion,
      syncTouch: false,
      touchMultiplier: 1.2,
    })
    lenisRef.current = lenis

    lenis.on('scroll', ScrollTrigger.update)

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
        onUpdate: (self) => {
          manifestoRef.current?.setManifestoProgress(self.progress)
        },
      })

      // 6. Climax Sequence: The Phoenix Returns (unified engine state + DOM progress bar)
      ScrollTrigger.create({
        trigger: '#rebirth',
        start: 'top 72%',
        end: 'bottom 52%',
        scrub: true,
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

      // 7. Editorial Section Reveals (subtle, purposeful motion, bidirectional-safe, respects reduced-motion)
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

    // Debounced ScrollTrigger refresh on resize & device orientation change
    let resizeTimer = 0
    const scheduleRefresh = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        ScrollTrigger.refresh()
      }, 180)
    }
    window.addEventListener('resize', scheduleRefresh, { passive: true })
    window.addEventListener('orientationchange', scheduleRefresh, { passive: true })

    return () => {
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', scheduleRefresh)
      window.removeEventListener('orientationchange', scheduleRefresh)
      ctx.revert()
      gsap.ticker.remove(rafTick)
      lenis.destroy()
      lenisRef.current = null
      document.body.style.overflow = ''
    }
  }, [])

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    soundEngine.playUiCue('chapter')
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (lenisRef.current && !prefersReducedMotion) {
      lenisRef.current.scrollTo(el, { offset: -20, duration: 1.15 })
    } else {
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' })
    }
  }, [])

  const scrollToY = useCallback((targetY: number) => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (lenisRef.current && !prefersReducedMotion) {
      lenisRef.current.scrollTo(targetY, { duration: 0.78 })
    } else {
      window.scrollTo({ top: targetY, behavior: prefersReducedMotion ? 'auto' : 'smooth' })
    }
  }, [])

  const handleIntroProgress = useCallback((progress: number, inZone: boolean) => {
    engineRef.current?.setScrollState({
      introProgress: progress,
      inIntroZone: inZone,
    })

    // Smoothly reveal the main navigation bar & chapter rail as Scene 6 parts the flames into Hero
    const navWrap = navChromeRef.current
    if (navWrap) {
      const revealAlpha = !inZone
        ? 1
        : Math.max(0, Math.min(1, (progress - 0.89) / 0.09))
      navWrap.style.opacity = revealAlpha.toFixed(3)
      navWrap.style.pointerEvents = revealAlpha > 0.35 ? 'auto' : 'none'
    }
  }, [])

  const handleSkipIntro = useCallback(() => {
    const heroEl = document.getElementById('hero')
    if (!heroEl) return
    engineRef.current?.setScrollState({ introProgress: 1, inIntroZone: false })
    if (navChromeRef.current) {
      navChromeRef.current.style.opacity = '1'
      navChromeRef.current.style.pointerEvents = 'auto'
    }
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (lenisRef.current && !prefersReducedMotion) {
      lenisRef.current.scrollTo(heroEl, { offset: 0, duration: 1.05 })
    } else {
      heroEl.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' })
    }
  }, [])

  return (
    <div className="relative min-h-[100svh] bg-[#070912] text-[#F5EBDD]">
      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-[#10142A] focus:border focus:border-[#FFB84A]/70 focus:px-4 focus:py-2 focus:text-xs focus:tracking-[0.2em] focus:uppercase focus:text-[#F5EBDD]"
      >
        Skip to content
      </a>

      {/* Dedicated Cinematic Loading Screen (tracks real GLB, shader & font readiness) */}
      <CinematicLoader
        loadState={combinedLoadState}
        onRetry={handleRetryLoad}
        onDismissFallback={handleDismissLoader}
      />

      {/* Persistent 3D Universe + Upgraded Multi-Viewport Phoenix Stage */}
      <StageErrorBoundary>
        <CosmosStage
          assetConfig={assetConfig}
          activeScene={activeScene}
          engineRef={engineRef}
          reloadNonce={reloadNonce}
          onLoadProgress={handleEngineLoadProgress}
        />
      </StageErrorBoundary>

      {/* Fixed Editorial Navigation Chrome & Chapter Rail (emerges seamlessly at Scene 6 Hero reveal) */}
      <div ref={navChromeRef} className="transition-opacity duration-200">
        <Navbar
          festival={festival}
          activeScene={activeScene}
          onNavigate={scrollToSection}
          onMenuOpenChange={handleNavMenuChange}
        />

        {/* Desktop Right-Edge Editorial Chapter Progress Rail */}
        <ChapterRail activeScene={activeScene} onNavigate={scrollToSection} />
      </div>

      {/* Unobtrusive Cinematic Web Audio Soundscape Toggle (always accessible, including during Intro) */}
      <AudioControl />

      {/* Scroll-Controlled Opening Cinematic + Cohesive 9-Chapter Editorial Scroll Journey */}
      <main id="main-content" className="relative z-10">
        <CinematicPhoenixIntro
          onProgress={handleIntroProgress}
          onSkip={handleSkipIntro}
        />

        <HeroSection
          festival={festival}
          onExploreClick={() => scrollToSection('universe')}
          onRegisterClick={() => scrollToSection('excited')}
        />

        <UniverseManifestoSection ref={manifestoRef} festival={festival} />

        <SectionDivider subtle />

        <CulturalArenasSection />

        <SectionDivider subtle />

        <GuestsShowcaseSection onModalOpenChange={handleModalChange} onScrollToY={scrollToY} />

        <SectionDivider subtle />

        <PartnersTickerSection festival={festival} />

        <SectionDivider subtle />

        <LegacyAndVoicesSection />

        <PhoenixRebirthSection ref={rebirthRef} onReplayAssembly={handleReplayAssembly} />

        <ChairmanMessageSection festival={festival} />

        <ExcitedCtaSection festival={festival} onModalOpenChange={handleModalChange} />

        <FooterSection festival={festival} onNavigate={scrollToSection} />
      </main>
    </div>
  )
}

export default App
