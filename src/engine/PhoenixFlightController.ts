import * as THREE from 'three'
import type { SceneId, ViewportTier } from './types'

/**
 * Central Phoenix flight speed configuration multiplier.
 * Applied exactly once to the final 3D flight velocity & positional integration
 * so horizontal, vertical, depth, cursor-chase, and acceleration-driven flight
 * travel at 75% of baseline speed with zero input delay or double-scaling.
 */
export const FLIGHT_SPEED_MULTIPLIER = 0.75

export type FlightState = 'IDLE' | 'FOLLOW' | 'ACCELERATE' | 'GLIDE' | 'RETURN'

export interface FlightRigBones {
  chest: THREE.Object3D | null
  neck1: THREE.Object3D | null
  neck2: THREE.Object3D | null
  head: THREE.Object3D | null
  wingArmL: THREE.Object3D | null
  wingArmR: THREE.Object3D | null
  primariesL: THREE.Object3D[]
  primariesR: THREE.Object3D[]
  tailRibbons: THREE.Object3D[]
  tailLeft: THREE.Object3D[]
  tailRight: THREE.Object3D[]
  chestRestQuat: THREE.Quaternion
  neck1RestQuat: THREE.Quaternion
  neck2RestQuat: THREE.Quaternion
  headRestQuat: THREE.Quaternion
}

export interface FlightFrameOutput {
  /** Active flight state machine phase */
  state: FlightState
  /** Normalized smoothed cursor vector (-1..1) for subtle sky/camera parallax */
  smoothPointerX: number
  smoothPointerY: number
  /** True 3D world-space flight displacement relative to composition home position */
  posOffset: THREE.Vector3
  /** Current 3D world-space flight velocity (world units / sec) */
  velocity: THREE.Vector3
  /** Current scalar flight speed (world units / sec) */
  speed: number
  /** Whole-body aerodynamic orientation offsets (radians) */
  bodyPitch: number
  bodyYaw: number
  bodyBankRoll: number
  /** 0..1 smoothed flight thrust / kinetic energy for wingbeat speed & fire wakes */
  flightThrust: number
  /** Additional timeScale boost applied to Fly clip during acceleration bursts (0..0.44) */
  wingBeatBoost: number
  /** Recommended hero animation clip ('Fly' during active thrust/hover, 'Glide' while coasting) */
  preferredClip: 'Fly' | 'Glide'
  /** 0..1 active visitor engagement level */
  engagement: number
}

interface SpringScalar {
  value: number
  velocity: number
}

function stepSpring(
  spring: SpringScalar,
  target: number,
  stiffness: number,
  damping: number,
  dt: number
): number {
  const clampedDt = Math.min(dt, 0.04)
  const force = (target - spring.value) * stiffness
  spring.velocity += (force - spring.velocity * damping) * clampedDt
  spring.value += spring.velocity * clampedDt
  return spring.value
}

// Module-scope scratch math objects (zero per-frame heap allocations)
const _raycaster = new THREE.Raycaster()
const _ndc = new THREE.Vector2()
const _flightPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
const _planeHit = new THREE.Vector3()
const _targetOffset = new THREE.Vector3()
const _toTarget = new THREE.Vector3()
const _desiredVel = new THREE.Vector3()
const _steerAccel = new THREE.Vector3()
const _axisX = new THREE.Vector3(1, 0, 0)
const _axisY = new THREE.Vector3(0, 1, 0)
const _axisZ = new THREE.Vector3(0, 0, 1)
const _qDeltaA = new THREE.Quaternion()
const _qDeltaB = new THREE.Quaternion()
const _qParentWorld = new THREE.Quaternion()
const _qModelWorld = new THREE.Quaternion()
const _qInv = new THREE.Quaternion()
const _localUpAxis = new THREE.Vector3()
const _localRightAxis = new THREE.Vector3()

/**
 * 3D Raycast-Driven Phoenix Flight Controller.
 *
 * Replaces static hover-only tracking with true 3D world-space flight toward the visitor's
 * cursor/touch across a composition-safe hero airspace:
 *   - Raycasts pointer/touch into 3D world space against a camera-aware flight plane
 *   - Drives spring-damped 3D flight velocity, steering curves, banking roll & Z-depth swoops
 *   - Manages a 5-state flight machine: IDLE | FOLLOW | ACCELERATE | GLIDE | RETURN
 *   - Coordinates dynamic Fly/Glide wingbeat transitions + roll-free Head -> Neck -> Chest ->
 *     Wing -> Tail skeletal follow-through (guaranteed zero head-spin or off-screen clipping)
 */
export class PhoenixFlightController {
  private viewportTier: ViewportTier
  private prefersReducedMotion: boolean

  // Raw pointer/touch state (NDC -1..1)
  private rawNdcX = 0
  private rawNdcY = 0
  private pointerActive = false
  private touchActive = false
  private lastInputMs = 0

  // Smooth engagement & pointer parallax
  private engagement = 0
  private smoothPointerX = 0
  private smoothPointerY = 0

  // True 3D flight kinematics (relative to hero home position)
  private posOffset = new THREE.Vector3()
  private velocity = new THREE.Vector3()
  private effectiveVelocity = new THREE.Vector3()
  private acceleration = new THREE.Vector3()
  private flightState: FlightState = 'IDLE'
  private preferredClip: 'Fly' | 'Glide' = 'Fly'
  private clipHoldTimer = 0
  private smoothThrust = 0

  // Whole-body aerodynamic steering springs
  private bodyYaw: SpringScalar = { value: 0, velocity: 0 }
  private bodyPitch: SpringScalar = { value: 0, velocity: 0 }
  private bodyBankRoll: SpringScalar = { value: 0, velocity: 0 }

  // Staggered biological gaze chain (Head leads turn -> Neck2 -> Neck1 -> Chest)
  private headYaw: SpringScalar = { value: 0, velocity: 0 }
  private headPitch: SpringScalar = { value: 0, velocity: 0 }
  private neck2Yaw: SpringScalar = { value: 0, velocity: 0 }
  private neck2Pitch: SpringScalar = { value: 0, velocity: 0 }
  private neck1Yaw: SpringScalar = { value: 0, velocity: 0 }
  private neck1Pitch: SpringScalar = { value: 0, velocity: 0 }
  private chestYaw: SpringScalar = { value: 0, velocity: 0 }
  private chestPitch: SpringScalar = { value: 0, velocity: 0 }

  // Wing aerodynamic trim & tail rudder stabilizers
  private wingBankTrim: SpringScalar = { value: 0, velocity: 0 }
  private wingFlareTrim: SpringScalar = { value: 0, velocity: 0 }
  private tailRudder: SpringScalar = { value: 0, velocity: 0 }
  private tailPitch: SpringScalar = { value: 0, velocity: 0 }

  private readonly output: FlightFrameOutput = {
    state: 'IDLE',
    smoothPointerX: 0,
    smoothPointerY: 0,
    posOffset: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    speed: 0,
    bodyPitch: 0,
    bodyYaw: 0,
    bodyBankRoll: 0,
    flightThrust: 0,
    wingBeatBoost: 0,
    preferredClip: 'Fly',
    engagement: 0,
  }

  constructor(viewportTier: ViewportTier, prefersReducedMotion: boolean) {
    this.viewportTier = viewportTier
    this.prefersReducedMotion = prefersReducedMotion
    this.bindEvents()
  }

  public setViewportTier(tier: ViewportTier): void {
    this.viewportTier = tier
  }

  public setReducedMotion(reduced: boolean): void {
    this.prefersReducedMotion = reduced
  }

  private bindEvents(): void {
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true })
    window.addEventListener('pointerleave', this.handlePointerLeave, { passive: true })
    window.addEventListener('blur', this.handlePointerLeave, { passive: true })
    window.addEventListener('touchstart', this.handleTouchMove, { passive: true })
    window.addEventListener('touchmove', this.handleTouchMove, { passive: true })
    window.addEventListener('touchend', this.handleTouchEnd, { passive: true })
    window.addEventListener('touchcancel', this.handleTouchEnd, { passive: true })
  }

  private recordClientCoords(clientX: number, clientY: number): void {
    const w = Math.max(window.innerWidth, 1)
    const h = Math.max(window.innerHeight, 1)
    this.rawNdcX = THREE.MathUtils.clamp((clientX / w) * 2 - 1, -1, 1)
    this.rawNdcY = THREE.MathUtils.clamp(1 - (clientY / h) * 2, -1, 1)
    this.lastInputMs = performance.now()
  }

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return
    this.pointerActive = true
    this.recordClientCoords(e.clientX, e.clientY)
  }

  private handlePointerLeave = (): void => {
    this.pointerActive = false
  }

  private handleTouchMove = (e: TouchEvent): void => {
    if (e.touches.length === 0) return
    this.touchActive = true
    this.recordClientCoords(e.touches[0].clientX, e.touches[0].clientY)
  }

  private handleTouchEnd = (): void => {
    this.touchActive = false
  }

  public update(
    dt: number,
    elapsed: number,
    camera: THREE.PerspectiveCamera,
    sceneId: SceneId,
    heroExitProgress: number,
    homePos: readonly [number, number, number],
    isPhoenixVisible: boolean,
    journeySecondaryWeight = 0
  ): FlightFrameOutput {
    const safeDt = Math.max(0.001, Math.min(dt, 0.05))
    const now = performance.now()
    const idleSec = (now - this.lastInputMs) * 0.001
    this.clipHoldTimer = Math.max(0, this.clipHoldTimer - safeDt)

    // Priority system: during the scroll-driven 3D flight journey, scroll owns the primary
    // spline trajectory while cursor provides bounded secondary gaze & subtle hover sway.
    // Outside the journey (Hero section), full 3D raycast cursor flight remains 100% intact.
    const inJourney = journeySecondaryWeight > 0.001
    const inHeroFlightZone =
      !inJourney && isPhoenixVisible && sceneId === 'hero' && heroExitProgress < 0.28
    const inputFresh =
      (this.pointerActive && idleSec < 2.85) ||
      (this.touchActive && idleSec < 1.85) ||
      (!this.touchActive && idleSec < 1.35 && this.lastInputMs > 0)

    const activeChase = inHeroFlightZone && inputFresh && !this.prefersReducedMotion

    const sceneWeight = !isPhoenixVisible
      ? 0.0
      : inJourney
        ? Math.min(0.45, journeySecondaryWeight * 2.1)
        : inHeroFlightZone
          ? 1.0
          : sceneId === 'rebirth' || sceneId === 'excited'
            ? 0.72
            : 0.3

    const targetEngagement = inputFresh ? sceneWeight : 0.0
    const engageRate = targetEngagement > this.engagement ? 4.2 : 1.5
    this.engagement = THREE.MathUtils.lerp(
      this.engagement,
      targetEngagement,
      1.0 - Math.exp(-safeDt * engageRate)
    )

    // Smoothed NDC pointer for subtle sky/camera parallax
    const ptrDamp = 1.0 - Math.exp(-safeDt * 6.5)
    this.smoothPointerX = THREE.MathUtils.lerp(
      this.smoothPointerX,
      this.rawNdcX * this.engagement,
      ptrDamp
    )
    this.smoothPointerY = THREE.MathUtils.lerp(
      this.smoothPointerY,
      this.rawNdcY * this.engagement,
      ptrDamp
    )

    // Compute exact visible frustum bounds at the Phoenix's home Z depth so wings NEVER clip off-screen
    const camDist = Math.max(2.2, camera.position.z - homePos[2])
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))
    const visibleHalfH = camDist * tanHalfV
    const visibleHalfW = visibleHalfH * camera.aspect

    // 1. Raycast pointer into 3D world space & clamp inside composition-safe airspace
    _targetOffset.set(0, 0, 0)
    let lookVecX = 0
    let lookVecY = 0

    if (activeChase) {
      _flightPlane.setComponents(0, 0, 1, -homePos[2])
      _ndc.set(this.rawNdcX, this.rawNdcY)
      _raycaster.setFromCamera(_ndc, camera)

      if (_raycaster.ray.intersectPlane(_flightPlane, _planeHit)) {
        let clampedWorldX: number
        let clampedWorldY: number
        let depthZ: number

        if (this.viewportTier === 'desktop') {
          // Generous left-to-center-upper cosmic sky corridor; leaves right-side hero headline & CTAs unobstructed
          const minWorldX = Math.max(-visibleHalfW + 0.96, homePos[0] - 1.15)
          const maxWorldX = Math.min(visibleHalfW * 0.28, 0.85)
          const minWorldY = Math.max(-visibleHalfH + 0.72, -0.84)
          const maxWorldY = Math.min(visibleHalfH - 0.66, 1.12)

          // Soft asymptotic mapping near right text edge so approaching right side feels natural, not abrupt
          const rawX = _planeHit.x
          clampedWorldX = THREE.MathUtils.clamp(rawX, minWorldX, maxWorldX)
          clampedWorldY = THREE.MathUtils.clamp(_planeHit.y, minWorldY, maxWorldY)

          // Organic 3D depth swoop: sweeps closer toward viewer when gliding centrally, deeper on wide edge arcs
          const centerProximity = 1.0 - Math.min(1, Math.abs(this.rawNdcX) * 0.85)
          depthZ = (centerProximity * 0.34 - 0.14) + this.rawNdcY * 0.14
        } else if (this.viewportTier === 'tablet') {
          const boundX = Math.min(visibleHalfW * 0.44, 1.35)
          clampedWorldX = THREE.MathUtils.clamp(_planeHit.x, -boundX, boundX)
          clampedWorldY = THREE.MathUtils.clamp(
            _planeHit.y,
            Math.max(homePos[1] - 0.38, 0.36),
            Math.min(visibleHalfH - 0.56, homePos[1] + 0.56)
          )
          depthZ = (0.18 - Math.abs(this.rawNdcX) * 0.28)
        } else {
          // Mobile: safe upper-sky sanctuary strictly above bottom hero copy
          const boundX = Math.min(visibleHalfW * 0.42, 0.95)
          clampedWorldX = THREE.MathUtils.clamp(_planeHit.x, -boundX, boundX)
          clampedWorldY = THREE.MathUtils.clamp(
            _planeHit.y,
            Math.max(homePos[1] - 0.32, 0.52),
            Math.min(visibleHalfH - 0.48, homePos[1] + 0.46)
          )
          depthZ = 0.14 - Math.abs(this.rawNdcX) * 0.2
        }

        _targetOffset.set(
          clampedWorldX - homePos[0],
          clampedWorldY - homePos[1],
          THREE.MathUtils.clamp(depthZ, -0.44, 0.38)
        )

        // Gaze direction vector toward actual 3D cursor world point relative to Phoenix's live position
        const liveX = homePos[0] + this.posOffset.x
        const liveY = homePos[1] + this.posOffset.y
        lookVecX = THREE.MathUtils.clamp((_planeHit.x - liveX) * 0.55, -1, 1)
        lookVecY = THREE.MathUtils.clamp((_planeHit.y - liveY) * 0.65, -1, 1)
      }
    } else if (!this.prefersReducedMotion && isPhoenixVisible && this.engagement > 0.02) {
      // Outside Hero (Rebirth / Excited): subtle respectful hover sway without abandoning choreographed staging
      const subtleScale = this.viewportTier === 'desktop' ? 0.16 : 0.08
      _targetOffset.set(
        Math.tanh(this.rawNdcX) * subtleScale * this.engagement,
        Math.tanh(this.rawNdcY) * subtleScale * 0.65 * this.engagement,
        0
      )
      lookVecX = Math.tanh(this.rawNdcX * 1.1) * this.engagement
      lookVecY = Math.tanh(this.rawNdcY * 1.05) * this.engagement
    }

    // 2. Physically Inspired Spring-Damped 3D Flight Steering
    _toTarget.subVectors(_targetOffset, this.posOffset)
    const distToTarget = _toTarget.length()
    const distToHome = this.posOffset.length()

    const maxSpeed =
      this.viewportTier === 'desktop' ? 3.45 : this.viewportTier === 'tablet' ? 2.35 : 1.8
    const maxAccel =
      this.viewportTier === 'desktop' ? 8.2 : this.viewportTier === 'tablet' ? 6.2 : 5.0
    const arriveRadius = this.viewportTier === 'desktop' ? 0.95 : 0.7

    if (distToTarget > 0.002) {
      // Smooth arrival envelope: accelerates crisply across long spans, glides softly to a cushion near cursor
      const speedFactor = Math.min(1, distToTarget / arriveRadius)
      const desiredSpeed = maxSpeed * Math.pow(speedFactor, 0.78) * (activeChase ? 1.0 : 0.62)
      _desiredVel.copy(_toTarget).multiplyScalar(desiredSpeed / distToTarget)
    } else {
      _desiredVel.set(0, 0, 0)
    }

    const steeringResponse = activeChase ? 4.4 : 2.85
    _steerAccel.subVectors(_desiredVel, this.velocity).multiplyScalar(steeringResponse)
    const steerMag = _steerAccel.length()
    if (steerMag > maxAccel) {
      _steerAccel.multiplyScalar(maxAccel / steerMag)
    }

    this.acceleration.copy(_steerAccel)
    this.velocity.addScaledVector(this.acceleration, safeDt)

    // Subtle aerodynamic air drag for organic inertia
    const airDrag = Math.exp(-safeDt * (activeChase ? 0.65 : 1.4))
    this.velocity.multiplyScalar(airDrag)

    const rawSpeed = this.velocity.length()
    if (rawSpeed > maxSpeed) {
      this.velocity.multiplyScalar(maxSpeed / rawSpeed)
    }

    // Apply FLIGHT_SPEED_MULTIPLIER (0.75x) ONCE to the final movement vector
    this.effectiveVelocity.copy(this.velocity).multiplyScalar(FLIGHT_SPEED_MULTIPLIER)
    const effectiveSpeed = this.effectiveVelocity.length()
    this.posOffset.addScaledVector(this.effectiveVelocity, safeDt)

    // 3. Explicit 5-State Flight Machine (IDLE | FOLLOW | ACCELERATE | GLIDE | RETURN)
    const accelMag = this.acceleration.length()
    const effectiveMaxSpeed = maxSpeed * FLIGHT_SPEED_MULTIPLIER
    if (!activeChase) {
      if (distToHome > 0.085 || effectiveSpeed > 0.1) {
        this.flightState = 'RETURN'
      } else {
        this.flightState = 'IDLE'
      }
    } else if (distToTarget > 0.76 || (distToTarget > 0.36 && accelMag > 2.35)) {
      this.flightState = 'ACCELERATE'
    } else if (effectiveSpeed > 0.32 && distToTarget < 0.68 && accelMag < 2.2) {
      this.flightState = 'GLIDE'
    } else if (distToTarget > 0.14 || effectiveSpeed > 0.12) {
      this.flightState = 'FOLLOW'
    } else {
      this.flightState = 'IDLE'
    }

    // Dynamic Fly / Glide animation preference with debounce cooldown so clips never thrash
    const wantsGlide = this.flightState === 'GLIDE'
    const wantsFly =
      this.flightState === 'ACCELERATE' ||
      this.flightState === 'FOLLOW' ||
      this.flightState === 'IDLE' ||
      (this.flightState === 'RETURN' && effectiveSpeed < 0.64)

    if (this.clipHoldTimer <= 0) {
      if (wantsGlide && this.preferredClip !== 'Glide') {
        this.preferredClip = 'Glide'
        this.clipHoldTimer = 0.72
      } else if (wantsFly && this.preferredClip !== 'Fly') {
        this.preferredClip = 'Fly'
        this.clipHoldTimer = 0.65
      }
    }

    // Smooth flight thrust (0..1) driving wingbeat cadence boost & fire wake extension
    const rawThrust = THREE.MathUtils.clamp(
      (effectiveSpeed / Math.max(effectiveMaxSpeed, 0.4)) * 0.72 +
        (this.flightState === 'ACCELERATE' ? 0.38 : 0.0) +
        THREE.MathUtils.clamp(accelMag / maxAccel, 0, 1) * 0.26,
      0,
      1
    )
    const thrustRate = rawThrust > this.smoothThrust ? 5.8 : 2.2
    this.smoothThrust = THREE.MathUtils.lerp(
      this.smoothThrust,
      this.prefersReducedMotion ? 0 : rawThrust,
      1.0 - Math.exp(-safeDt * thrustRate)
    )

    // 4. Whole-Body Aerodynamic Steering Orientation (Natural Curves, Banking Roll & Pitch)
    const tierMul =
      this.viewportTier === 'desktop' ? 1.0 : this.viewportTier === 'tablet' ? 0.78 : 0.62
    const motionMul = this.prefersReducedMotion ? 0.2 : 1.0
    const amp = tierMul * motionMul

    // Combine velocity heading + gentle target anticipation (strictly clamped so face stays visible!)
    const velYawDrive = THREE.MathUtils.clamp(this.velocity.x * 0.21, -0.34, 0.34)
    const velPitchDrive = THREE.MathUtils.clamp(-this.velocity.y * 0.15, -0.2, 0.2)
    const aimYawDrive = lookVecX * 0.2 * amp
    const aimPitchDrive = -lookVecY * 0.09 * amp

    const targetBodyYaw = THREE.MathUtils.clamp((velYawDrive + aimYawDrive) * motionMul, -0.44, 0.44)
    const targetBodyPitch = THREE.MathUtils.clamp(
      (velPitchDrive + aimPitchDrive) * motionMul,
      -0.23,
      0.23
    )

    // Real aerodynamic banking roll: tilts inward into horizontal curves & lateral velocity!
    const targetBankRoll = THREE.MathUtils.clamp(
      (-this.velocity.x * 0.15 - this.acceleration.x * 0.032 - lookVecX * 0.06) * amp,
      -0.31,
      0.31
    )

    const bYaw = stepSpring(this.bodyYaw, targetBodyYaw, 11.5, 5.9, safeDt)
    const bPitch = stepSpring(this.bodyPitch, targetBodyPitch, 11.0, 5.8, safeDt)
    const bBank = stepSpring(this.bodyBankRoll, targetBankRoll, 13.5, 6.2, safeDt)

    // 5. Staggered Biological Gaze Chain (Head leads flight curve -> Neck2 -> Neck1 -> Chest)
    const idleWeight = (1.0 - Math.max(this.engagement * 0.78, this.smoothThrust)) * motionMul
    const idleGlanceYaw =
      (Math.sin(elapsed * 0.58) * 0.048 + Math.sin(elapsed * 1.37 + 1.2) * 0.022) * idleWeight
    const idleGlancePitch =
      (Math.sin(elapsed * 0.92 + 0.7) * 0.028 + Math.cos(elapsed * 0.43) * 0.016) * idleWeight

    // Head anticipates where the Phoenix is flying AND looks straight toward cursor
    const headAimX = THREE.MathUtils.clamp(lookVecX * 0.72 + this.velocity.x * 0.18, -1, 1)
    const headAimY = THREE.MathUtils.clamp(lookVecY * 0.72 + this.velocity.y * 0.16, -1, 1)

    const hYaw = stepSpring(
      this.headYaw,
      THREE.MathUtils.clamp(headAimX * 0.25 * amp + idleGlanceYaw * 0.6, -0.28, 0.28),
      28,
      8.4,
      safeDt
    )
    const hPitch = stepSpring(
      this.headPitch,
      THREE.MathUtils.clamp(-headAimY * 0.15 * amp + idleGlancePitch * 0.65, -0.18, 0.18),
      26,
      8.2,
      safeDt
    )

    const n2Yaw = stepSpring(
      this.neck2Yaw,
      THREE.MathUtils.clamp(headAimX * 0.16 * amp + hYaw * 0.26 + idleGlanceYaw * 0.35, -0.21, 0.21),
      16,
      6.9,
      safeDt
    )
    const n2Pitch = stepSpring(
      this.neck2Pitch,
      THREE.MathUtils.clamp(-headAimY * 0.1 * amp + hPitch * 0.22 + idleGlancePitch * 0.35, -0.14, 0.14),
      15,
      6.7,
      safeDt
    )

    stepSpring(this.neck1Yaw, THREE.MathUtils.clamp(n2Yaw * 0.64, -0.14, 0.14), 11, 6.1, safeDt)
    stepSpring(this.neck1Pitch, THREE.MathUtils.clamp(n2Pitch * 0.6, -0.095, 0.095), 10, 5.9, safeDt)

    stepSpring(this.chestYaw, THREE.MathUtils.clamp(headAimX * 0.07 * amp, -0.085, 0.085), 8, 5.5, safeDt)
    stepSpring(this.chestPitch, THREE.MathUtils.clamp(-headAimY * 0.05 * amp, -0.065, 0.065), 8, 5.5, safeDt)

    // 6. Wing Asymmetric Banking & Flare + Tail Rudder Lag Behind Turns
    stepSpring(
      this.wingBankTrim,
      THREE.MathUtils.clamp((-this.velocity.x * 0.052 - lookVecX * 0.035) * amp, -0.13, 0.13),
      15.5,
      6.9,
      safeDt
    )
    stepSpring(
      this.wingFlareTrim,
      THREE.MathUtils.clamp((this.smoothThrust * 0.09 + Math.max(0, this.velocity.y) * 0.035) * amp, -0.04, 0.13),
      14.0,
      6.6,
      safeDt
    )
    stepSpring(
      this.tailRudder,
      THREE.MathUtils.clamp((-this.velocity.x * 0.11 - lookVecX * 0.08) * amp, -0.24, 0.24),
      12.5,
      5.8,
      safeDt
    )
    stepSpring(
      this.tailPitch,
      THREE.MathUtils.clamp((this.velocity.y * 0.08 + lookVecY * 0.05) * amp, -0.16, 0.16),
      12.5,
      6.0,
      safeDt
    )

    // Populate zero-GC output struct using the single-scaled effective 3D flight velocity
    this.output.state = this.flightState
    this.output.smoothPointerX = this.smoothPointerX
    this.output.smoothPointerY = this.smoothPointerY
    this.output.posOffset.copy(this.posOffset)
    this.output.velocity.copy(this.effectiveVelocity)
    this.output.speed = effectiveSpeed
    this.output.bodyPitch = bPitch
    this.output.bodyYaw = bYaw
    this.output.bodyBankRoll = bBank
    this.output.flightThrust = this.smoothThrust
    this.output.wingBeatBoost =
      this.preferredClip === 'Fly' ? this.smoothThrust * 0.42 : 0.0
    this.output.preferredClip = this.preferredClip
    this.output.engagement = this.engagement

    return this.output
  }

  /**
   * Layers roll-free, mathematically clamped additive quaternion offsets onto the live
   * animated Phoenix skeleton AFTER `AnimationMixer.update(dt)`.
   * Guarantees zero Euler drift and zero head-spin glitches during rapid flight maneuvers.
   */
  public applyToSkeleton(bones: FlightRigBones, modelRoot: THREE.Object3D): void {
    modelRoot.updateMatrixWorld(true)
    modelRoot.getWorldQuaternion(_qModelWorld)

    const applySafeYawPitch = (
      bone: THREE.Object3D,
      restQ: THREE.Quaternion,
      yawAmt: number,
      pitchAmt: number,
      maxAngleFromRest: number
    ) => {
      if (Math.abs(yawAmt) < 1e-4 && Math.abs(pitchAmt) < 1e-4) return

      if (bone.parent) {
        bone.parent.getWorldQuaternion(_qParentWorld)
        _qInv.copy(_qParentWorld).invert().multiply(_qModelWorld)
        _localUpAxis.copy(_axisY).applyQuaternion(_qInv).normalize()
        _localRightAxis.copy(_axisX).applyQuaternion(_qInv).normalize()
      } else {
        _localUpAxis.copy(_axisY)
        _localRightAxis.copy(_axisX)
      }

      _qDeltaA.setFromAxisAngle(_localUpAxis, yawAmt)
      _qDeltaB.setFromAxisAngle(_localRightAxis, pitchAmt)
      bone.quaternion.premultiply(_qDeltaA).premultiply(_qDeltaB).normalize()

      // Hard biological invariant: bone can NEVER over-rotate or spin
      const angle = bone.quaternion.angleTo(restQ)
      if (angle > maxAngleFromRest) {
        const pullBack = (angle - maxAngleFromRest) / Math.max(angle, 1e-4)
        bone.quaternion.slerp(restQ, Math.min(0.85, pullBack)).normalize()
      }
    }

    if (bones.chest) {
      applySafeYawPitch(bones.chest, bones.chestRestQuat, this.chestYaw.value, this.chestPitch.value, 0.36)
      bones.chest.updateMatrixWorld(false)
    }
    if (bones.neck1) {
      applySafeYawPitch(bones.neck1, bones.neck1RestQuat, this.neck1Yaw.value, this.neck1Pitch.value, 0.46)
      bones.neck1.updateMatrixWorld(false)
    }
    if (bones.neck2) {
      applySafeYawPitch(bones.neck2, bones.neck2RestQuat, this.neck2Yaw.value, this.neck2Pitch.value, 0.54)
      bones.neck2.updateMatrixWorld(false)
    }
    if (bones.head) {
      applySafeYawPitch(bones.head, bones.headRestQuat, this.headYaw.value, this.headPitch.value, 0.6)
    }

    // Wing asymmetric banking trim & thrust flare
    const wBank = this.wingBankTrim.value
    const wFlare = this.wingFlareTrim.value
    if (bones.wingArmL && (Math.abs(wBank) > 1e-4 || Math.abs(wFlare) > 1e-4)) {
      _qDeltaA.setFromAxisAngle(_axisZ, wFlare + wBank)
      _qDeltaB.setFromAxisAngle(_axisX, wBank * 0.45)
      bones.wingArmL.quaternion.multiply(_qDeltaA).multiply(_qDeltaB).normalize()
    }
    if (bones.wingArmR && (Math.abs(wBank) > 1e-4 || Math.abs(wFlare) > 1e-4)) {
      _qDeltaA.setFromAxisAngle(_axisZ, -wFlare + wBank)
      _qDeltaB.setFromAxisAngle(_axisX, -wBank * 0.45)
      bones.wingArmR.quaternion.multiply(_qDeltaA).multiply(_qDeltaB).normalize()
    }

    if (Math.abs(wBank) > 0.002 || Math.abs(wFlare) > 0.002) {
      for (let i = 0; i < bones.primariesL.length; i++) {
        const tipWeight = 0.45 + i * 0.14
        _qDeltaA.setFromAxisAngle(_axisZ, (wBank * 0.7 + wFlare * 0.5) * tipWeight)
        bones.primariesL[i].quaternion.multiply(_qDeltaA).normalize()
      }
      for (let i = 0; i < bones.primariesR.length; i++) {
        const tipWeight = 0.45 + i * 0.14
        _qDeltaA.setFromAxisAngle(_axisZ, (wBank * 0.7 - wFlare * 0.5) * tipWeight)
        bones.primariesR[i].quaternion.multiply(_qDeltaA).normalize()
      }
    }

    // Flowing aerodynamic tail rudder & pitch balancing behind curved flight turns
    const tRud = this.tailRudder.value
    const tPit = this.tailPitch.value
    if (Math.abs(tRud) > 0.001 || Math.abs(tPit) > 0.001) {
      for (let i = 0; i < bones.tailRibbons.length; i++) {
        const segWeight = 0.42 + i * 0.3
        _qDeltaA.setFromAxisAngle(_axisY, tRud * segWeight)
        _qDeltaB.setFromAxisAngle(_axisX, tPit * segWeight)
        bones.tailRibbons[i].quaternion.multiply(_qDeltaA).multiply(_qDeltaB).normalize()
      }
      for (let i = 0; i < bones.tailLeft.length; i++) {
        const segWeight = 0.35 + i * 0.24
        _qDeltaA.setFromAxisAngle(_axisY, tRud * segWeight * 0.85)
        _qDeltaB.setFromAxisAngle(_axisX, tPit * segWeight * 0.8)
        bones.tailLeft[i].quaternion.multiply(_qDeltaA).multiply(_qDeltaB).normalize()
      }
      for (let i = 0; i < bones.tailRight.length; i++) {
        const segWeight = 0.35 + i * 0.24
        _qDeltaA.setFromAxisAngle(_axisY, tRud * segWeight * 0.85)
        _qDeltaB.setFromAxisAngle(_axisX, tPit * segWeight * 0.8)
        bones.tailRight[i].quaternion.multiply(_qDeltaA).multiply(_qDeltaB).normalize()
      }
    }
  }

  public dispose(): void {
    window.removeEventListener('pointermove', this.handlePointerMove)
    window.removeEventListener('pointerleave', this.handlePointerLeave)
    window.removeEventListener('blur', this.handlePointerLeave)
    window.removeEventListener('touchstart', this.handleTouchMove)
    window.removeEventListener('touchmove', this.handleTouchMove)
    window.removeEventListener('touchend', this.handleTouchEnd)
    window.removeEventListener('touchcancel', this.handleTouchEnd)
  }
}
