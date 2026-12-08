import * as THREE from 'three'
import type { SceneId, ViewportTier } from './types'

/**
 * Total disturbance slots shared with the cosmic nebula GPU fragment shader:
 *  - Slots 0..9  : Visitor cursor / touch trail disturbance nodes
 *  - Slots 10..11: Independent Phoenix flight-wake disturbance nodes
 */
export const COSMIC_DISTURBANCE_SLOTS = 12
const CURSOR_SLOTS = 10

interface DisturbanceNode {
  /** Aspect-corrected sky plane coordinates (matches `p = (uv - 0.5) * vec2(aspect, 1.0)`) */
  x: number
  y: number
  /** Smoothed tangential drift velocity in plane space */
  vx: number
  vy: number
  /** Current decayed strength 0..1 */
  strength: number
  /** Organic expanding radius as disturbance disperses */
  radius: number
  /** Curl vorticity handedness (-1..1) for non-circular fluid eddies */
  curlSign: number
  /** 0 = cursor disturbance, 1 = Phoenix flight wake */
  isPhoenixWake: number
}

export interface CosmicDistortionOutput {
  /** Normalized cursor coordinates (-1..1) */
  cursorNdcX: number
  cursorNdcY: number
  /** World-space cursor point projected onto the mid-nebula particle plane (z = -2.0) */
  cursorWorld: THREE.Vector3
  /** Smoothed world-space cursor velocity for particle deflection & swirl */
  cursorWorldVel: THREE.Vector3
  /** 0..1 active distortion intensity */
  energy: number
  /** Section-weighted overall nebula disturbance amplitude */
  sectionIntensity: number
  /** Peak strength across all 12 slots (enables GPU early-out when idle) */
  maxDistortStrength: number
}

const _raycaster = new THREE.Raycaster()
const _ndcVec = new THREE.Vector2()
const _particlePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 2.0)
const _planeHit = new THREE.Vector3()
const _phoenixNdc = new THREE.Vector3()

/**
 * Interactive Cosmic Nebula — Cursor-Induced Space Distortion Controller.
 *
 * Manages a bounded, zero-allocation GPU disturbance field representing the visitor's
 * pointer/touch wake PLUS an independent subtle wake carved by the soaring 3D Phoenix.
 * Produces organic fluid-like stretching, curl-vortex swirling, and gradual dissipation
 * across the nebula shader and reactive star/dust/energy particle layers.
 */
export class CosmicPointerDistortion {
  private viewportTier: ViewportTier
  private prefersReducedMotion: boolean
  private aspect = 16 / 9

  private nodes: DisturbanceNode[] = []
  private cursorSlotIdx = 0
  private phoenixSlotToggle = 0

  // Raw & smoothed pointer state (normalized UV 0..1 and NDC -1..1)
  private rawNdcX = 0
  private rawNdcY = 0
  private smoothNdcX = 0
  private smoothNdcY = 0
  private prevPlaneX = 0
  private prevPlaneY = 0
  private prevWorldPos = new THREE.Vector3()
  private hasPrevWorld = false
  private pointerInside = false
  private touchActive = false
  private lastInputMs = 0
  private spawnDistAccum = 0
  private phoenixWakeAccum = 0
  private prevPhoenixPlaneX = 0
  private prevPhoenixPlaneY = 0
  private hasPrevPhoenix = false
  private curlFlip = 1

  private smoothEnergy = 0
  private sectionIntensity = 1.0

  // Pre-allocated GPU uniform arrays (zero per-frame heap allocations)
  public readonly uniformTrailPos: THREE.Vector4[] = []
  public readonly uniformTrailVel: THREE.Vector4[] = []

  public readonly output: CosmicDistortionOutput = {
    cursorNdcX: 0,
    cursorNdcY: 0,
    cursorWorld: new THREE.Vector3(0, 0, -2.0),
    cursorWorldVel: new THREE.Vector3(0, 0, 0),
    energy: 0,
    sectionIntensity: 1.0,
    maxDistortStrength: 0,
  }

  constructor(viewportTier: ViewportTier, prefersReducedMotion: boolean) {
    this.viewportTier = viewportTier
    this.prefersReducedMotion = prefersReducedMotion
    this.aspect = window.innerWidth / Math.max(window.innerHeight, 1)

    for (let i = 0; i < COSMIC_DISTURBANCE_SLOTS; i++) {
      this.nodes.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        strength: 0,
        radius: 0.16,
        curlSign: i % 2 === 0 ? 1 : -1,
        isPhoenixWake: i >= CURSOR_SLOTS ? 1 : 0,
      })
      this.uniformTrailPos.push(new THREE.Vector4(0, 0, 0, 0.16))
      this.uniformTrailVel.push(new THREE.Vector4(0, 0, 1, i >= CURSOR_SLOTS ? 1 : 0))
    }

    this.bindEvents()
  }

  public setViewport(width: number, height: number, tier: ViewportTier): void {
    this.aspect = width / Math.max(height, 1)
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
    this.pointerInside = true
    this.recordClientCoords(e.clientX, e.clientY)
  }

  private handlePointerLeave = (): void => {
    this.pointerInside = false
  }

  private handleTouchMove = (e: TouchEvent): void => {
    if (e.touches.length === 0) return
    this.touchActive = true
    this.recordClientCoords(e.touches[0].clientX, e.touches[0].clientY)
  }

  private handleTouchEnd = (): void => {
    this.touchActive = false
  }

  private spawnCursorNode(px: number, py: number, vx: number, vy: number, speed: number): void {
    const node = this.nodes[this.cursorSlotIdx]
    this.cursorSlotIdx = (this.cursorSlotIdx + 1) % CURSOR_SLOTS
    this.curlFlip = -this.curlFlip

    const tierScale =
      this.viewportTier === 'desktop' ? 1.0 : this.viewportTier === 'tablet' ? 0.85 : 0.72
    const speedNorm = THREE.MathUtils.clamp(speed / 1.9, 0.18, 1.0)

    node.x = px
    node.y = py
    node.vx = THREE.MathUtils.clamp(vx, -2.8, 2.8)
    node.vy = THREE.MathUtils.clamp(vy, -2.8, 2.8)
    node.strength = THREE.MathUtils.clamp((0.36 + speedNorm * 0.64) * tierScale, 0, 1)
    node.radius = 0.13 + speedNorm * 0.08
    node.curlSign = this.curlFlip * (0.7 + speedNorm * 0.55)
    node.isPhoenixWake = 0
  }

  private spawnPhoenixWakeNode(px: number, py: number, vx: number, vy: number, speed: number): void {
    const idx = CURSOR_SLOTS + (this.phoenixSlotToggle % (COSMIC_DISTURBANCE_SLOTS - CURSOR_SLOTS))
    this.phoenixSlotToggle++
    const node = this.nodes[idx]
    const speedNorm = THREE.MathUtils.clamp(speed / 1.4, 0.15, 1.0)

    node.x = px
    node.y = py
    node.vx = THREE.MathUtils.clamp(vx, -2.2, 2.2)
    node.vy = THREE.MathUtils.clamp(vy, -2.2, 2.2)
    node.strength = THREE.MathUtils.clamp(0.28 + speedNorm * 0.48, 0, 0.78)
    node.radius = 0.18 + speedNorm * 0.08
    node.curlSign = this.phoenixSlotToggle % 2 === 0 ? 0.85 : -0.85
    node.isPhoenixWake = 1
  }

  /**
   * Advances fluid disturbance decay, advection, and expansion every frame, and updates
   * all GPU shader uniform buffers + world-space particle interaction vectors.
   */
  public update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    sceneId: SceneId,
    phoenixWorldPos?: THREE.Vector3,
    phoenixSpeed = 0
  ): CosmicDistortionOutput {
    const safeDt = Math.max(0.001, Math.min(dt, 0.05))
    const now = performance.now()
    const idleSec = (now - this.lastInputMs) * 0.001

    // Section-aware intensity: vivid in Hero & Phoenix climax, calm & readable over dense text sections
    const targetSectionIntensity = this.prefersReducedMotion
      ? 0.15
      : sceneId === 'hero' || sceneId === 'rebirth' || sceneId === 'excited'
        ? 1.0
        : sceneId === 'guests' || sceneId === 'arenas'
          ? 0.58
          : 0.44

    this.sectionIntensity = THREE.MathUtils.lerp(
      this.sectionIntensity,
      targetSectionIntensity,
      1.0 - Math.exp(-safeDt * 3.5)
    )

    const isActiveInput =
      (this.pointerInside && idleSec < 1.8) ||
      (this.touchActive && idleSec < 1.2)

    // Smoothly interpolate pointer coordinates so fast flicks become silky fluid curves
    const followRate = 1.0 - Math.exp(-safeDt * 15.0)
    this.smoothNdcX = THREE.MathUtils.lerp(this.smoothNdcX, this.rawNdcX, followRate)
    this.smoothNdcY = THREE.MathUtils.lerp(this.smoothNdcY, this.rawNdcY, followRate)

    // Aspect-corrected sky plane coords: matches `p = (uv - 0.5) * vec2(aspect, 1.0)` in cosmosShaders.ts
    const planeX = this.smoothNdcX * this.aspect * 0.5
    const planeY = this.smoothNdcY * 0.5

    const dx = planeX - this.prevPlaneX
    const dy = planeY - this.prevPlaneY
    const stepDist = Math.hypot(dx, dy)
    const vx = dx / safeDt
    const vy = dy / safeDt
    const speed = stepDist / safeDt

    if (isActiveInput && !this.prefersReducedMotion) {
      this.spawnDistAccum += stepDist
      // Spawn smoothly spaced organic wake knots along the actual cursor path
      const minStep = this.viewportTier === 'mobile' ? 0.055 : 0.036
      if (this.spawnDistAccum >= minStep && speed > 0.03) {
        this.spawnDistAccum = 0
        this.spawnCursorNode(planeX, planeY, vx, vy, speed)
      }
    } else {
      this.spawnDistAccum = 0
    }

    this.prevPlaneX = planeX
    this.prevPlaneY = planeY

    // Independent Phoenix environmental disturbance: flying Phoenix gently parts nebula clouds along its path
    if (phoenixWorldPos && !this.prefersReducedMotion) {
      _phoenixNdc.copy(phoenixWorldPos).project(camera)
      const phX = _phoenixNdc.x * this.aspect * 0.5
      const phY = _phoenixNdc.y * 0.5
      if (this.hasPrevPhoenix) {
        const pdx = phX - this.prevPhoenixPlaneX
        const pdy = phY - this.prevPhoenixPlaneY
        const pDist = Math.hypot(pdx, pdy)
        this.phoenixWakeAccum += pDist
        if (this.phoenixWakeAccum > 0.05 && phoenixSpeed > 0.12) {
          this.phoenixWakeAccum = 0
          this.spawnPhoenixWakeNode(phX, phY, pdx / safeDt, pdy / safeDt, phoenixSpeed)
        }
      }
      this.prevPhoenixPlaneX = phX
      this.prevPhoenixPlaneY = phY
      this.hasPrevPhoenix = true
    }

    // Evolve existing disturbances: gently advect forward, expand radius, decay strength organically
    let peakCursorStrength = 0
    let peakAnyStrength = 0
    for (let i = 0; i < COSMIC_DISTURBANCE_SLOTS; i++) {
      const n = this.nodes[i]
      if (n.strength > 0.002) {
        // Fluid advection momentum slows down while eddy expands and dissolves
        n.x += n.vx * safeDt * 0.18
        n.y += n.vy * safeDt * 0.18
        const velDrag = Math.exp(-safeDt * 1.9)
        n.vx *= velDrag
        n.vy *= velDrag

        const decayRate = n.isPhoenixWake > 0.5 ? 1.15 : 0.92
        n.strength *= Math.exp(-safeDt * decayRate)
        n.radius = Math.min(0.62, n.radius + safeDt * (0.11 + n.strength * 0.06))

        if (n.strength < 0.004) {
          n.strength = 0
        }
      }
      if (n.strength > peakAnyStrength) {
        peakAnyStrength = n.strength
      }
      if (n.strength > peakCursorStrength && n.isPhoenixWake < 0.5) {
        peakCursorStrength = n.strength
      }

      // Pack into pre-allocated GPU Vector4 uniform slots
      this.uniformTrailPos[i].set(n.x, n.y, n.strength, n.radius)
      this.uniformTrailVel[i].set(n.vx, n.vy, n.curlSign, n.isPhoenixWake)
    }

    const rawEnergy = isActiveInput
      ? Math.max(peakCursorStrength, THREE.MathUtils.clamp(speed * 0.45, 0, 1))
      : peakCursorStrength * 0.85

    const energyRate = rawEnergy > this.smoothEnergy ? 7.0 : 2.0
    this.smoothEnergy = THREE.MathUtils.lerp(
      this.smoothEnergy,
      rawEnergy * this.sectionIntensity,
      1.0 - Math.exp(-safeDt * energyRate)
    )

    // Project cursor onto the mid-nebula particle plane (z = -2.0) for 3D particle deflection & brightening
    _ndcVec.set(this.smoothNdcX, this.smoothNdcY)
    _raycaster.setFromCamera(_ndcVec, camera)
    if (_raycaster.ray.intersectPlane(_particlePlane, _planeHit)) {
      if (this.hasPrevWorld) {
        const wvx = THREE.MathUtils.clamp((_planeHit.x - this.prevWorldPos.x) / safeDt, -14, 14)
        const wvy = THREE.MathUtils.clamp((_planeHit.y - this.prevWorldPos.y) / safeDt, -14, 14)
        const vLerp = 1.0 - Math.exp(-safeDt * 8.0)
        this.output.cursorWorldVel.set(
          THREE.MathUtils.lerp(this.output.cursorWorldVel.x, isActiveInput ? wvx : 0, vLerp),
          THREE.MathUtils.lerp(this.output.cursorWorldVel.y, isActiveInput ? wvy : 0, vLerp),
          0
        )
      }
      this.prevWorldPos.copy(_planeHit)
      this.hasPrevWorld = true
      this.output.cursorWorld.copy(_planeHit)
    }

    this.output.cursorNdcX = this.smoothNdcX
    this.output.cursorNdcY = this.smoothNdcY
    this.output.energy = this.smoothEnergy
    this.output.sectionIntensity = this.sectionIntensity
    this.output.maxDistortStrength = peakAnyStrength * this.sectionIntensity

    return this.output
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
