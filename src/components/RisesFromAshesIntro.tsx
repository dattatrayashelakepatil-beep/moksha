import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { PhoenixEngine } from '../engine/PhoenixEngine'
import type { RisesFromAshesSnapshot } from '../engine/risesFromAshes/RisesFromAshesWorld'
import {
  ASHES_SESSION_STORAGE_KEY,
  CRYSTAL_LANDMARKS,
  type RisesFromAshesState,
} from '../engine/risesFromAshes/risesFromAshesLogic'
import { soundEngine } from '../engine/SoundEngine'
import { RollingBrandLogo } from './Navbar'

interface RisesFromAshesIntroProps {
  engineRef: MutableRefObject<PhoenixEngine | null>
  active: boolean
  onComplete: () => void
}

const INITIAL_SNAPSHOT: RisesFromAshesSnapshot = {
  state: 'INTRO_DARKNESS',
  scrollProgress: 0,
  discoveredIds: [],
  discoveredCount: 0,
  totalCrystals: CRYSTAL_LANDMARKS.length,
  nearbyCrystalId: null,
  activeReveal: null,
  tunnelUnlocked: false,
  tunnelProgress: 0,
  autopilotActive: false,
  portalLightVeil: 0,
  phoenixPosition: [0, 8.4, 5.5],
  phoenixSpeed: 0,
}

function getOpeningStageCopy(state: RisesFromAshesState): {
  eyebrow: string
  title: string
  hint: string
} | null {
  switch (state) {
    case 'INTRO_DARKNESS':
      return {
        eyebrow: 'MOKSHA X · PRELUDE',
        title: 'RISES FROM THE ASHES',
        hint: 'Scroll to awaken the embers',
      }
    case 'RUINED_CITY':
      return {
        eyebrow: 'I · THE SILENT RUINS',
        title: 'FROM BROKEN STONE',
        hint: 'Continue scrolling',
      }
    case 'ASH_ASCENSION':
      return {
        eyebrow: 'II · ASH ASCENSION',
        title: 'THE EMBERS STIR',
        hint: 'Continue scrolling',
      }
    case 'PHOENIX_FORMATION':
      return {
        eyebrow: 'III · CONVERGENCE',
        title: 'REBORN IN FLAME',
        hint: 'Continue scrolling',
      }
    case 'PHOENIX_RISE':
      return {
        eyebrow: 'IV · ASCENSION',
        title: 'TAKE FLIGHT',
        hint: 'Scroll to take control of the Phoenix',
      }
    default:
      return null
  }
}

export function RisesFromAshesIntro({
  engineRef,
  active,
  onComplete,
}: RisesFromAshesIntroProps) {
  const [snapshot, setSnapshot] = useState<RisesFromAshesSnapshot>(INITIAL_SNAPSHOT)
  const scrollProgressRef = useRef(0)
  const completedRef = useRef(false)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  const finishIntro = useCallback((isSkip: boolean) => {
    if (completedRef.current) return
    completedRef.current = true
    try {
      window.sessionStorage.setItem(ASHES_SESSION_STORAGE_KEY, '1')
    } catch {
      // Ignore storage failures in restricted contexts
    }
    if (isSkip) {
      soundEngine.playUiCue('chapter')
    } else {
      soundEngine.playFinalGoldenResolution()
    }
    engineRef.current?.stopRisesFromAshesIntro()
    onCompleteRef.current()
  }, [engineRef])

  // Attach RisesFromAshesWorld to live PhoenixEngine instance once mounted
  useEffect(() => {
    if (!active) return undefined

    completedRef.current = false
    scrollProgressRef.current = 0

    let attachedEngine: PhoenixEngine | null = null
    let pollId = 0

    const attach = () => {
      const eng = engineRef.current
      if (!eng) {
        pollId = window.requestAnimationFrame(attach)
        return
      }
      attachedEngine = eng
      eng.startRisesFromAshesIntro({
        onSnapshot: (next) => {
          setSnapshot(next)
        },
        onCrystalDiscovered: () => {
          soundEngine.playCrystalRevealComplete()
        },
        onAllDiscovered: () => {
          soundEngine.playFormationCompleteResonance()
        },
        onPortalComplete: () => {
          finishIntro(false)
        },
      })
    }

    attach()

    return () => {
      window.cancelAnimationFrame(pollId)
      if (attachedEngine) {
        attachedEngine.stopRisesFromAshesIntro()
      }
      delete document.body.dataset.ashesState
      delete document.body.dataset.ashesDiscovered
    }
  }, [active, engineRef, finishIntro])

  // Expose lightweight data attributes on body for deterministic inspection
  useEffect(() => {
    if (!active) return
    document.body.dataset.ashesState = snapshot.state
    document.body.dataset.ashesDiscovered = String(snapshot.discoveredCount)
  }, [active, snapshot.state, snapshot.discoveredCount])

  // Opening scroll wheel & keyboard progression through states 1..5 into FREE_FLIGHT
  useEffect(() => {
    if (!active) return undefined

    const isOpening =
      snapshot.state === 'INTRO_DARKNESS' ||
      snapshot.state === 'RUINED_CITY' ||
      snapshot.state === 'ASH_ASCENSION' ||
      snapshot.state === 'PHOENIX_FORMATION' ||
      snapshot.state === 'PHOENIX_RISE'

    if (!isOpening) return undefined

    const applyDelta = (delta: number) => {
      const next = Math.max(0, Math.min(1, scrollProgressRef.current + delta))
      scrollProgressRef.current = next
      engineRef.current?.setRisesFromAshesScroll(next)
      if (next >= 0.995) {
        engineRef.current?.enterRisesFromAshesFlight()
      }
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const step = Math.sign(e.deltaY) * Math.min(0.085, Math.max(0.018, Math.abs(e.deltaY) * 0.00055))
      applyDelta(step)
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'PageDown' || e.code === 'Space') {
        e.preventDefault()
        applyDelta(e.code === 'PageDown' ? 0.16 : 0.095)
      } else if (e.code === 'ArrowUp' || e.code === 'PageUp') {
        e.preventDefault()
        applyDelta(e.code === 'PageUp' ? -0.16 : -0.095)
      }
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [active, engineRef, snapshot.state])

  if (!active) return null

  const openingCopy = getOpeningStageCopy(snapshot.state)
  const isFlightHudVisible =
    snapshot.state === 'FREE_FLIGHT' ||
    snapshot.state === 'CRYSTAL_NEARBY' ||
    snapshot.state === 'CRYSTAL_REVEAL' ||
    snapshot.state === 'ALL_DISCOVERED' ||
    snapshot.state === 'TUNNEL_APPROACH' ||
    snapshot.state === 'TUNNEL_MANUAL'

  const isTunnelPhase =
    snapshot.state === 'TUNNEL_MANUAL' ||
    snapshot.state === 'TUNNEL_AUTOPILOT' ||
    snapshot.state === 'PORTAL_TRANSITION'

  const formattedCount = String(snapshot.discoveredCount).padStart(2, '0')
  const formattedTotal = String(snapshot.totalCrystals).padStart(2, '0')

  return (
    <div
      data-testid="rises-from-ashes-hud"
      data-ashes-state={snapshot.state}
      className="fixed inset-0 z-30 pointer-events-none select-none text-[#FFF0D6]"
    >
      {/* Top Editorial Chrome: Rolling Brand Logo (left) + Discovery Counter & Skip Intro (right) */}
      <header className="fixed top-0 left-0 right-0 flex items-center justify-between px-6 sm:px-10 pt-5 sm:pt-6">
        <div className="pointer-events-auto">
          <RollingBrandLogo />
        </div>

        <div className="flex items-center gap-4 sm:gap-6 pointer-events-auto">
          {!openingCopy && (
            <div
              data-testid="ashes-discovery-counter"
              className="flex items-center gap-2.5 border border-[#A98743]/40 bg-[#0d0907]/85 px-3.5 py-1.5"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#e6cc93]" />
              <span className="font-mono text-[11px] tracking-[0.22em] text-[#e6cc93]">
                {formattedCount} / {formattedTotal} DISCOVERED
              </span>
            </div>
          )}

          <button
            type="button"
            data-testid="skip-ashes-intro"
            onClick={() => finishIntro(true)}
            className="cursor-pointer border border-[#e6cc93]/35 bg-[#0d0907]/80 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#e6cc93] transition-colors hover:border-[#e6cc93]/80 hover:bg-[#1a120c] hover:text-[#FFF5DF]"
          >
            Skip Intro
          </button>
        </div>
      </header>

      {/* Opening Scroll Narrative Whisper (States 1-5) */}
      {openingCopy && (
        <div className="fixed inset-x-0 bottom-14 sm:bottom-16 flex flex-col items-center text-center px-6">
          <p className="text-[11px] uppercase tracking-[0.34em] text-[#e6cc93]/80 mb-2.5">
            {openingCopy.eyebrow}
          </p>
          <h1
            className="font-serif text-3xl sm:text-5xl tracking-[0.16em] uppercase text-[#FFF0D6] drop-shadow-[0_2px_18px_rgba(0,0,0,0.92)]"
            style={{ fontFamily: "'Cinzel', serif" }}
          >
            {openingCopy.title}
          </h1>
          <p className="mt-3 text-xs tracking-[0.24em] uppercase text-[#e6cc93]/75">
            {openingCopy.hint}
          </p>

          {/* Hairline Scroll Progress Track */}
          <div className="mt-5 w-48 sm:w-64 h-[2px] bg-[#e6cc93]/20 overflow-hidden">
            <div
              className="h-full bg-[#e6cc93] transition-[width] duration-150 ease-out"
              style={{ width: `${Math.round(snapshot.scrollProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Context-Only Crystal Discovery Prompt (strictly visible inside discoverRadius of undiscovered crystal) */}
      {snapshot.state === 'CRYSTAL_NEARBY' && snapshot.nearbyCrystalId && (
        <div
          data-testid="crystal-interact-prompt"
          className="fixed inset-x-0 bottom-24 flex justify-center px-6"
        >
          <div className="border border-[#e6cc93]/65 bg-[#0d0907]/90 px-6 py-2.5 text-center shadow-[0_8px_32px_rgba(0,0,0,0.75)]">
            <span className="text-xs font-semibold uppercase tracking-[0.28em] text-[#FFF0D6]">
              Press{' '}
              <kbd className="mx-1 inline-block border border-[#e6cc93]/80 px-2 py-0.5 text-[#e6cc93] font-mono">
                E
              </kbd>{' '}
              to discover
            </span>
          </div>
        </div>
      )}

      {/* Celebrity Identity & Theme Reveal Card (never shown before E discovery) */}
      {snapshot.activeReveal && (
        <div
          data-testid="crystal-reveal-card"
          className="fixed inset-x-0 top-24 sm:top-28 flex justify-center px-6"
        >
          <div className="max-w-lg w-full border border-[#e6cc93]/55 bg-[#0b0806]/92 px-8 py-6 text-center shadow-[0_18px_50px_rgba(0,0,0,0.85)]">
            <p className="font-mono text-[10px] uppercase tracking-[0.34em] text-[#e6cc93]/80">
              RELIC 0{snapshot.activeReveal.index} · AWAKENED
            </p>
            <h2
              className="mt-2 text-2xl sm:text-3xl tracking-[0.16em] uppercase text-[#FFF2D8]"
              style={{ fontFamily: "'Cinzel', serif" }}
            >
              {snapshot.activeReveal.celebrityName}
            </h2>
            <div className="mx-auto my-3 h-px w-16 bg-[#e6cc93]/55" />
            <p className="text-xs sm:text-sm uppercase tracking-[0.32em] text-[#f2b35e]">
              {snapshot.activeReveal.theme}
            </p>
          </div>
        </div>
      )}

      {/* Tunnel Unlocked Guidance Banner (when all 6 crystals discovered) */}
      {(snapshot.state === 'ALL_DISCOVERED' || snapshot.state === 'TUNNEL_APPROACH') &&
        !snapshot.activeReveal && (
          <div
            data-testid="tunnel-unlocked-banner"
            className="fixed inset-x-0 top-24 flex justify-center px-6"
          >
            <div className="border border-[#f2b35e]/55 bg-[#0d0907]/88 px-6 py-3 text-center">
              <p className="text-[11px] uppercase tracking-[0.3em] text-[#f2b35e]">
                THE GOLDEN PASSAGE IS OPEN
              </p>
              <p className="mt-1 text-xs tracking-[0.16em] text-[#FFF0D6]/85">
                Fly north toward the illuminated beacon
              </p>
            </div>
          </div>
        )}

      {/* Tunnel Flight & Autopilot Progress Hairline */}
      {isTunnelPhase && (
        <div className="fixed inset-x-0 bottom-14 flex flex-col items-center px-6">
          <p className="text-[11px] uppercase tracking-[0.32em] text-[#f2b35e]/90 mb-2">
            {snapshot.state === 'PORTAL_TRANSITION'
              ? 'CROSSING THE THRESHOLD'
              : snapshot.autopilotActive
                ? 'GUIDED BY THE FLAME'
                : 'THE GOLDEN PASSAGE'}
          </p>
          <div className="w-52 h-[2px] bg-[#e6cc93]/20 overflow-hidden">
            <div
              className="h-full bg-[#ffd382] transition-[width] duration-100"
              style={{ width: `${Math.round(snapshot.tunnelProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Bottom-Right Flight Controls Legend (keeps bottom-left clear for AudioControl) */}
      {isFlightHudVisible && (
        <aside
          aria-label="Flight controls"
          className="fixed right-6 lg:right-10 bottom-6 border border-[#e6cc93]/28 bg-[#0b0806]/84 px-4 py-3 text-[11px] tracking-[0.16em] text-[#e6cc93]/85"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 uppercase">
            <span>
              <strong className="font-mono text-[#FFF0D6]">W / S</strong> Thrust
            </span>
            <span>
              <strong className="font-mono text-[#FFF0D6]">A / D</strong> Steer
            </span>
            <span>
              <strong className="font-mono text-[#FFF0D6]">Space / Shift</strong> Altitude
            </span>
            <span>
              <strong className="font-mono text-[#FFF0D6]">E</strong> Discover
            </span>
          </div>
        </aside>
      )}

      {/* Golden Portal Light Veil Transition Overlay */}
      {snapshot.portalLightVeil > 0.005 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: snapshot.portalLightVeil,
            background:
              'radial-gradient(circle at 50% 50%, rgba(255, 244, 214, 1) 0%, rgba(246, 189, 98, 0.96) 55%, rgba(28, 16, 8, 0.92) 100%)',
          }}
        />
      )}
    </div>
  )
}
