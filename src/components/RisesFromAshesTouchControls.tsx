import { useCallback, useEffect, useRef, useState } from 'react'
import {
  JOYSTICK_DEFAULTS,
  clampJoystickOrigin,
  computeJoystickOutput,
} from '../engine/risesFromAshes/touchControlsLogic'

export interface RisesFromAshesTouchControlsProps {
  /** Whether flight controls should currently accept input (FREE_FLIGHT..TUNNEL_MANUAL) */
  controlsActive: boolean
  /** Fades out & releases held inputs smoothly when tunnel autopilot takes over */
  fadedOut: boolean
  /** True when the Phoenix is paused */
  paused: boolean
  /** True only when near an undiscovered crystal (shows Discover button) */
  showDiscover: boolean
  /** True when a crystal reveal is active (shows tap-to-resume button on touch) */
  showDismissReveal: boolean
  onJoystickChange: (thrust: number, brake: number, turn: number) => void
  onAscendChange: (pressed: boolean) => void
  onDescendChange: (pressed: boolean) => void
  onDiscoverPress: () => void
  onReleaseAll: () => void
}

const RING_RADIUS = JOYSTICK_DEFAULTS.ringRadiusPx
const KNOB_RADIUS = JOYSTICK_DEFAULTS.knobRadiusPx

export function RisesFromAshesTouchControls({
  controlsActive,
  fadedOut,
  paused,
  showDiscover,
  showDismissReveal,
  onJoystickChange,
  onAscendChange,
  onDescendChange,
  onDiscoverPress,
  onReleaseAll,
}: RisesFromAshesTouchControlsProps) {
  const joyZoneRef = useRef<HTMLDivElement | null>(null)
  const joyPointerIdRef = useRef<number | null>(null)
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null)

  const ascendPointerIdRef = useRef<number | null>(null)
  const descendPointerIdRef = useRef<number | null>(null)

  const [joyActive, setJoyActive] = useState(false)
  const [joyOrigin, setJoyOrigin] = useState<{ x: number; y: number } | null>(null)
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [ascendPressed, setAscendPressed] = useState(false)
  const [descendPressed, setDescendPressed] = useState(false)
  const [discoverPressed, setDiscoverPressed] = useState(false)

  const inputAllowed = controlsActive && !fadedOut && !paused

  const resetExternalInputs = useCallback(() => {
    joyPointerIdRef.current = null
    joyOriginRef.current = null
    ascendPointerIdRef.current = null
    descendPointerIdRef.current = null

    onJoystickChange(0, 0, 0)
    onAscendChange(false)
    onDescendChange(false)
    onReleaseAll()
  }, [onJoystickChange, onAscendChange, onDescendChange, onReleaseAll])

  const releaseAllControls = useCallback(() => {
    resetExternalInputs()
    setJoyActive(false)
    setJoyOrigin(null)
    setKnobOffset({ x: 0, y: 0 })
    setAscendPressed(false)
    setDescendPressed(false)
    setDiscoverPressed(false)
  }, [resetExternalInputs])

  // Immediately release all held engine inputs & pointer refs on autopilot fade-out, pause, or phase exit
  useEffect(() => {
    if (!inputAllowed) {
      resetExternalInputs()
    }
  }, [inputAllowed, resetExternalInputs])

  // Release all held controls on app switch, incoming call, blur, orientation change, or unmount,
  // and track active joystick/button pointerIds at window level so dragging outside the zone never drops or sticks.
  useEffect(() => {
    const onInterrupt = () => {
      releaseAllControls()
    }
    const onVisibility = () => {
      if (document.hidden) {
        releaseAllControls()
      }
    }
    const onWindowPointerMove = (e: PointerEvent) => {
      if (joyPointerIdRef.current !== e.pointerId || !joyOriginRef.current) return
      if (!inputAllowed) {
        releaseAllControls()
        return
      }
      const dx = e.clientX - joyOriginRef.current.x
      const dy = e.clientY - joyOriginRef.current.y
      const out = computeJoystickOutput(dx, dy, RING_RADIUS, JOYSTICK_DEFAULTS.deadZone)
      setKnobOffset({ x: out.knobX, y: out.knobY })
      onJoystickChange(out.thrust, out.brake, out.turn)
    }
    const onWindowPointerEnd = (e: PointerEvent) => {
      if (joyPointerIdRef.current === e.pointerId) {
        joyPointerIdRef.current = null
        joyOriginRef.current = null
        setJoyActive(false)
        setJoyOrigin(null)
        setKnobOffset({ x: 0, y: 0 })
        onJoystickChange(0, 0, 0)
      }
      if (ascendPointerIdRef.current === e.pointerId) {
        ascendPointerIdRef.current = null
        setAscendPressed(false)
        onAscendChange(false)
      }
      if (descendPointerIdRef.current === e.pointerId) {
        descendPointerIdRef.current = null
        setDescendPressed(false)
        onDescendChange(false)
      }
    }

    window.addEventListener('pointermove', onWindowPointerMove)
    window.addEventListener('pointerup', onWindowPointerEnd)
    window.addEventListener('pointercancel', onWindowPointerEnd)
    window.addEventListener('blur', onInterrupt)
    window.addEventListener('pagehide', onInterrupt)
    window.addEventListener('orientationchange', onInterrupt)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove)
      window.removeEventListener('pointerup', onWindowPointerEnd)
      window.removeEventListener('pointercancel', onWindowPointerEnd)
      window.removeEventListener('blur', onInterrupt)
      window.removeEventListener('pagehide', onInterrupt)
      window.removeEventListener('orientationchange', onInterrupt)
      document.removeEventListener('visibilitychange', onVisibility)
      resetExternalInputs()
    }
  }, [inputAllowed, onAscendChange, onDescendChange, onJoystickChange, releaseAllControls, resetExternalInputs])

  const renderedJoyActive = inputAllowed && joyActive && joyOrigin !== null
  const renderedAscendPressed = inputAllowed && ascendPressed
  const renderedDescendPressed = inputAllowed && descendPressed
  const renderedDiscoverPressed = !paused && !fadedOut && discoverPressed

  // ============================================================================
  // LEFT THUMB — DYNAMIC FLOATING ANALOG JOYSTICK
  // ============================================================================
  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!inputAllowed) return
    if (joyPointerIdRef.current !== null) return
    if (e.pointerType === 'mouse' && e.button !== 0) return

    e.preventDefault()
    e.stopPropagation()

    const zone = joyZoneRef.current
    if (!zone) return

    try {
      zone.setPointerCapture(e.pointerId)
    } catch {
      // Synthetic pointer events in automated browsers may not support capture
    }

    const rect = zone.getBoundingClientRect()
    const pad = RING_RADIUS + 8
    const clamped = clampJoystickOrigin(e.clientX - rect.left, e.clientY - rect.top, {
      minX: Math.min(pad, rect.width * 0.5),
      maxX: Math.max(pad, rect.width - pad),
      minY: Math.min(pad, rect.height * 0.5),
      maxY: Math.max(pad, rect.height - pad),
    })

    joyPointerIdRef.current = e.pointerId
    joyOriginRef.current = { x: rect.left + clamped.x, y: rect.top + clamped.y }
    setJoyActive(true)
    setJoyOrigin(clamped)
    setKnobOffset({ x: 0, y: 0 })
    onJoystickChange(0, 0, 0)
  }

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId || !joyOriginRef.current) return
    if (!inputAllowed) {
      releaseAllControls()
      return
    }
    e.preventDefault()

    const dx = e.clientX - joyOriginRef.current.x
    const dy = e.clientY - joyOriginRef.current.y
    const out = computeJoystickOutput(dx, dy, RING_RADIUS, JOYSTICK_DEFAULTS.deadZone)

    setKnobOffset({ x: out.knobX, y: out.knobY })
    onJoystickChange(out.thrust, out.brake, out.turn)
  }

  const releaseJoystickPointer = (pointerId: number) => {
    if (joyPointerIdRef.current !== pointerId) return
    joyPointerIdRef.current = null
    joyOriginRef.current = null
    setJoyActive(false)
    setJoyOrigin(null)
    setKnobOffset({ x: 0, y: 0 })
    onJoystickChange(0, 0, 0)
  }

  const handleJoyPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    releaseJoystickPointer(e.pointerId)
  }

  // ============================================================================
  // RIGHT THUMB — INDEPENDENT MULTI-TOUCH ASCEND / DESCEND / DISCOVER BUTTONS
  // ============================================================================
  const handleAscendDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!inputAllowed) return
    if (ascendPointerIdRef.current !== null) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Ignore synthetic event capture limitations
    }
    ascendPointerIdRef.current = e.pointerId
    setAscendPressed(true)
    onAscendChange(true)
  }

  const releaseAscend = (pointerId: number) => {
    if (ascendPointerIdRef.current !== pointerId) return
    ascendPointerIdRef.current = null
    setAscendPressed(false)
    onAscendChange(false)
  }

  const handleDescendDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!inputAllowed) return
    if (descendPointerIdRef.current !== null) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Ignore synthetic event capture limitations
    }
    descendPointerIdRef.current = e.pointerId
    setDescendPressed(true)
    onDescendChange(true)
  }

  const releaseDescend = (pointerId: number) => {
    if (descendPointerIdRef.current !== pointerId) return
    descendPointerIdRef.current = null
    setDescendPressed(false)
    onDescendChange(false)
  }

  const handleDiscoverDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (paused || fadedOut) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    setDiscoverPressed(true)
    onDiscoverPress()
  }

  const handleDiscoverEnd = () => {
    setDiscoverPressed(false)
  }

  const containerVisibilityClass = fadedOut
    ? 'opacity-0 pointer-events-none transition-opacity duration-500 ease-out'
    : 'opacity-100 transition-opacity duration-300 ease-out'

  return (
    <div
      data-testid="touch-flight-controls"
      data-faded-out={fadedOut ? 'true' : 'false'}
      data-joystick-active={renderedJoyActive ? 'true' : 'false'}
      data-ascend-pressed={renderedAscendPressed ? 'true' : 'false'}
      data-descend-pressed={renderedDescendPressed ? 'true' : 'false'}
      className={`fixed inset-0 z-30 select-none ${containerVisibilityClass}`}
      style={{
        touchAction: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        pointerEvents: 'none',
      }}
    >
      {/* LOWER-LEFT TOUCH ZONE — Floating Analog Joystick spawns wherever thumb touches */}
      <div
        ref={joyZoneRef}
        data-testid="touch-joystick-zone"
        aria-label="Flight movement joystick area"
        onPointerDown={handleJoyPointerDown}
        onPointerMove={handleJoyPointerMove}
        onPointerUp={handleJoyPointerEnd}
        onPointerCancel={handleJoyPointerEnd}
        onLostPointerCapture={handleJoyPointerEnd}
        onContextMenu={(e) => e.preventDefault()}
        className="fixed left-0 bottom-0"
        style={{
          width: 'min(46vw, 280px)',
          height: 'min(48vh, 270px)',
          paddingLeft: 'max(14px, env(safe-area-inset-left))',
          paddingBottom: 'max(18px, env(safe-area-inset-bottom))',
          pointerEvents: inputAllowed ? 'auto' : 'none',
          touchAction: 'none',
        }}
      >
        {/* Subtle resting ring hint when thumb is not down (low opacity so it never obscures the phoenix) */}
        {!renderedJoyActive && (
          <div
            aria-hidden="true"
            className="absolute flex items-center justify-center rounded-full border border-[#e6cc93]/30 bg-[#0c0906]/40 backdrop-blur-[2px] transition-opacity duration-200"
            style={{
              width: RING_RADIUS * 2,
              height: RING_RADIUS * 2,
              left: 'max(22px, calc(env(safe-area-inset-left) + 16px))',
              bottom: 'max(28px, calc(env(safe-area-inset-bottom) + 22px))',
              opacity: 0.62,
            }}
          >
            {/* Subtle directional cross ticks */}
            <span className="absolute top-2.5 h-2 w-px bg-[#e6cc93]/45" />
            <span className="absolute bottom-2.5 h-2 w-px bg-[#e6cc93]/30" />
            <span className="absolute left-2.5 h-px w-2 bg-[#e6cc93]/35" />
            <span className="absolute right-2.5 h-px w-2 bg-[#e6cc93]/35" />
            <div
              data-testid="touch-joystick-knob-idle"
              className="rounded-full border border-[#e6cc93]/55 bg-[#1b140d]/80 transition-transform duration-150 ease-out"
              style={{
                width: KNOB_RADIUS * 2,
                height: KNOB_RADIUS * 2,
                transform: 'translate3d(0px, 0px, 0px)',
              }}
            />
          </div>
        )}

        {/* Active floating joystick ring positioned exactly where the thumb first touched */}
        {renderedJoyActive && joyOrigin && (
          <div
            data-testid="touch-joystick-ring"
            aria-hidden="true"
            className="absolute flex items-center justify-center rounded-full border border-[#e6cc93]/70 bg-[#0d0906]/60 shadow-[0_0_24px_rgba(242,163,58,0.2)]"
            style={{
              width: RING_RADIUS * 2,
              height: RING_RADIUS * 2,
              left: joyOrigin.x - RING_RADIUS,
              top: joyOrigin.y - RING_RADIUS,
            }}
          >
            <span className="absolute top-2 h-2.5 w-px bg-[#ffd484]/75" />
            <span className="absolute bottom-2 h-2 w-px bg-[#e6cc93]/40" />
            <span className="absolute left-2 h-px w-2 bg-[#e6cc93]/50" />
            <span className="absolute right-2 h-px w-2 bg-[#e6cc93]/50" />

            <div
              data-testid="touch-joystick-knob"
              className="rounded-full border border-[#ffd484] bg-gradient-to-b from-[#e6cc93]/85 to-[#b67a2a]/80 shadow-[0_0_18px_rgba(242,163,58,0.45)]"
              style={{
                width: KNOB_RADIUS * 2,
                height: KNOB_RADIUS * 2,
                transform: `translate3d(${knobOffset.x.toFixed(1)}px, ${knobOffset.y.toFixed(1)}px, 0px)`,
              }}
            />
          </div>
        )}
      </div>

      {/* LOWER-RIGHT ACTION CLUSTER — Independent Ascend, Descend & Context-Only Discover */}
      <div
        className="fixed right-0 bottom-0 flex flex-col items-end gap-3"
        style={{
          paddingRight: 'max(18px, calc(env(safe-area-inset-right) + 14px))',
          paddingBottom: 'max(26px, calc(env(safe-area-inset-bottom) + 20px))',
          pointerEvents: 'none',
        }}
      >
        {/* Context-only Discover button: visible strictly near an undiscovered crystal */}
        {showDiscover && inputAllowed && (
          <button
            type="button"
            data-testid="touch-discover-btn"
            aria-label="Discover crystal"
            onPointerDown={handleDiscoverDown}
            onPointerUp={handleDiscoverEnd}
            onPointerCancel={handleDiscoverEnd}
            onContextMenu={(e) => e.preventDefault()}
            style={{ touchAction: 'none', pointerEvents: 'auto' }}
            className={`min-h-[58px] min-w-[132px] px-5 rounded-full border text-xs font-semibold uppercase tracking-[0.22em] transition-transform duration-100 ${
              renderedDiscoverPressed
                ? 'scale-95 border-[#FFF0D6] bg-[#e6cc93]/90 text-[#0c0806] shadow-[0_0_28px_rgba(255,212,132,0.65)]'
                : 'border-[#ffd484]/85 bg-[#1a1109]/82 text-[#FFF0D6] shadow-[0_0_24px_rgba(242,163,58,0.35)]'
            }`}
          >
            Discover
          </button>
        )}

        {/* Tap to resume early while inspecting a discovered 3D crystal */}
        {showDismissReveal && !paused && !fadedOut && (
          <button
            type="button"
            data-testid="touch-resume-reveal-btn"
            aria-label="Resume flight"
            onPointerDown={handleDiscoverDown}
            onPointerUp={handleDiscoverEnd}
            onPointerCancel={handleDiscoverEnd}
            onContextMenu={(e) => e.preventDefault()}
            style={{ touchAction: 'none', pointerEvents: 'auto' }}
            className={`min-h-[56px] min-w-[140px] px-5 rounded-full border text-xs font-semibold uppercase tracking-[0.2em] transition-transform duration-100 ${
              renderedDiscoverPressed
                ? 'scale-95 border-[#FFF0D6] bg-[#e6cc93]/85 text-[#0c0806]'
                : 'border-[#e6cc93]/75 bg-[#0e0a07]/82 text-[#FFF0D6]'
            }`}
          >
            Resume Flight
          </button>
        )}

        {/* Hold-to-Ascend & Hold-to-Descend buttons (>= 56px each, multi-touch independent) */}
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            data-testid="touch-ascend-btn"
            aria-label="Ascend"
            aria-pressed={renderedAscendPressed}
            onPointerDown={handleAscendDown}
            onPointerUp={(e) => releaseAscend(e.pointerId)}
            onPointerCancel={(e) => releaseAscend(e.pointerId)}
            onLostPointerCapture={(e) => releaseAscend(e.pointerId)}
            onContextMenu={(e) => e.preventDefault()}
            style={{ touchAction: 'none', pointerEvents: inputAllowed ? 'auto' : 'none' }}
            className={`flex h-[62px] w-[62px] flex-col items-center justify-center rounded-full border backdrop-blur-[2px] transition-transform duration-100 ${
              renderedAscendPressed
                ? 'scale-95 border-[#ffd484] bg-[#e6cc93]/35 text-[#FFF0D6] shadow-[0_0_20px_rgba(242,163,58,0.45)]'
                : 'border-[#e6cc93]/55 bg-[#0d0906]/68 text-[#e6cc93]'
            }`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 5L5 14H19L12 5Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
                fill={renderedAscendPressed ? 'rgba(255,212,132,0.55)' : 'rgba(230,204,147,0.18)'}
              />
            </svg>
            <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.16em]">Up</span>
          </button>

          <button
            type="button"
            data-testid="touch-descend-btn"
            aria-label="Descend"
            aria-pressed={renderedDescendPressed}
            onPointerDown={handleDescendDown}
            onPointerUp={(e) => releaseDescend(e.pointerId)}
            onPointerCancel={(e) => releaseDescend(e.pointerId)}
            onLostPointerCapture={(e) => releaseDescend(e.pointerId)}
            onContextMenu={(e) => e.preventDefault()}
            style={{ touchAction: 'none', pointerEvents: inputAllowed ? 'auto' : 'none' }}
            className={`flex h-[62px] w-[62px] flex-col items-center justify-center rounded-full border backdrop-blur-[2px] transition-transform duration-100 ${
              renderedDescendPressed
                ? 'scale-95 border-[#ffd484] bg-[#e6cc93]/35 text-[#FFF0D6] shadow-[0_0_20px_rgba(242,163,58,0.45)]'
                : 'border-[#e6cc93]/55 bg-[#0d0906]/68 text-[#e6cc93]'
            }`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 19L19 10H5L12 19Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
                fill={renderedDescendPressed ? 'rgba(255,212,132,0.55)' : 'rgba(230,204,147,0.18)'}
              />
            </svg>
            <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.16em]">Down</span>
          </button>
        </div>
      </div>
    </div>
  )
}
