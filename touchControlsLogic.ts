/**
 * Pure, framework-agnostic math and helpers for the Rises From The Ashes
 * mobile/tablet virtual joystick, multi-touch buttons, and swipe progression.
 */

export interface JoystickVectorOutput {
  /** 0..1 forward throttle (pushing thumb up) */
  thrust: number
  /** 0..1 brake strength (pulling thumb down) */
  brake: number
  /** -1 (turn right) .. +1 (turn left) */
  turn: number
  /** Clamped visual knob offset in CSS px relative to ring center */
  knobX: number
  knobY: number
  /** 0..1 normalized stick deflection outside dead zone */
  activeMagnitude: number
}

export interface JoystickOriginBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export const JOYSTICK_DEFAULTS = {
  ringRadiusPx: 62,
  knobRadiusPx: 26,
  deadZone: 0.1,
} as const

/**
 * Computes clamped visual knob position and smooth analog flight axes from
 * pointer displacement `(dx, dy)` relative to the joystick ring origin.
 *
 * - Push UP (`dy < 0`) -> `thrust` in `[0..1]`
 * - Pull DOWN (`dy > 0`) -> `brake` in `[0..1]`
 * - Push LEFT (`dx < 0`) -> positive `turn` (`+1` = left)
 * - Push RIGHT (`dx > 0`) -> negative `turn` (`-1` = right)
 * - Radial dead zone (~10%) smoothly rescaled to `[0..1]` so small pushes
 *   move slowly and full push reaches cruise speed with zero jump.
 * - Visual knob stays strictly inside the outer ring (`hypot(knobX, knobY) <= maxRadius`).
 */
export function computeJoystickOutput(
  dx: number,
  dy: number,
  maxRadius = JOYSTICK_DEFAULTS.ringRadiusPx,
  deadZone = JOYSTICK_DEFAULTS.deadZone
): JoystickVectorOutput {
  const safeRadius = Math.max(1, maxRadius)
  const safeDeadZone = Math.min(0.45, Math.max(0, deadZone))
  const rawDist = Math.hypot(dx, dy)

  if (rawDist <= 1e-6) {
    return {
      thrust: 0,
      brake: 0,
      turn: 0,
      knobX: 0,
      knobY: 0,
      activeMagnitude: 0,
    }
  }

  const clampedDist = Math.min(rawDist, safeRadius)
  const dirX = dx / rawDist
  const dirY = dy / rawDist

  const knobX = dirX * clampedDist
  const knobY = dirY * clampedDist

  const normMag = clampedDist / safeRadius
  if (normMag <= safeDeadZone) {
    return {
      thrust: 0,
      brake: 0,
      turn: 0,
      knobX,
      knobY,
      activeMagnitude: 0,
    }
  }

  // Smooth linear rescaling past dead zone with gentle low-end precision curve
  const scaledMag = Math.min(1, (normMag - safeDeadZone) / (1 - safeDeadZone))
  const smoothMag = scaledMag * (0.65 + 0.35 * scaledMag)

  // Upward stick (dirY < 0) = thrust forward; downward stick (dirY > 0) = brake
  const verticalAxis = -dirY * smoothMag
  const thrust = verticalAxis > 0 ? Math.min(1, verticalAxis) : 0
  const brake = verticalAxis < 0 ? Math.min(1, -verticalAxis) : 0

  // Left stick (dirX < 0) = +turn (counter-clockwise yaw); right stick (dirX > 0) = -turn
  const turn = Math.max(-1, Math.min(1, -dirX * smoothMag))

  return {
    thrust,
    brake,
    turn,
    knobX,
    knobY,
    activeMagnitude: scaledMag,
  }
}

/**
 * Clamps a dynamic touch-spawned joystick center so the ring never clips past
 * notches, safe areas, or the screen edges.
 */
export function clampJoystickOrigin(
  clientX: number,
  clientY: number,
  bounds: JoystickOriginBounds
): { x: number; y: number } {
  return {
    x: Math.max(bounds.minX, Math.min(bounds.maxX, clientX)),
    y: Math.max(bounds.minY, Math.min(bounds.maxY, clientY)),
  }
}

/**
 * Converts a vertical swipe displacement (`deltaY = currentY - prevY`) during the
 * opening narrative sequence into a bounded progress delta:
 * - Swiping UP (`deltaY < 0`) advances (`> 0`)
 * - Swiping DOWN (`deltaY > 0`) reverses (`< 0`)
 */
export function computeOpeningSwipeDelta(deltaY: number, viewportHeight: number): number {
  const safeH = Math.max(320, viewportHeight)
  const raw = (-deltaY / safeH) * 0.85
  return Math.max(-0.08, Math.min(0.08, raw))
}
