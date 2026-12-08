import * as THREE from 'three'
import type { ViewportTier } from './performanceBudget'
import { DEMO_DATA, type CrystalGeometryVariation } from '../config/demoLineupData'
import {
  CANONICAL_COMPOSITIONS,
  PHOENIX_3D_BOUNDS,
  computeProjectionInvariantCameraFrame,
  getComposition,
} from './sceneCompositions'

export type FlightChapterId =
  | 'particles'
  | 'formation'
  | 'awakening'
  | 'universe'
  | 'passage'
  | 'light'
  | 'reveal'

export type FlightPhase =
  | 'particles'
  | 'formation'
  | 'takeoff'
  | 'powered'
  | 'glide'
  | 'bank'
  | 'tunnel'
  | 'finalLight'
  | 'expanse'

export interface FlightChapterMeta {
  id: FlightChapterId
  index: number
  roman: string
  label: string
  subtitle: string
  start: number
  end: number
}

export const FLIGHT_CHAPTERS: readonly FlightChapterMeta[] = [
  {
    id: 'particles',
    index: 0,
    roman: 'I',
    label: 'Particle Universe',
    subtitle: '',
    start: 0.0,
    end: 0.12,
  },
  {
    id: 'formation',
    index: 1,
    roman: 'II',
    label: 'Phoenix Formation',
    subtitle: '',
    start: 0.12,
    end: 0.3,
  },
  {
    id: 'awakening',
    index: 2,
    roman: 'III',
    label: 'The Awakening',
    subtitle: '',
    start: 0.3,
    end: 0.4,
  },
  {
    id: 'universe',
    index: 3,
    roman: 'IV',
    label: 'Lineup Relics',
    subtitle: 'Sweep crystals to reveal artists',
    start: 0.4,
    end: 0.62,
  },
  {
    id: 'passage',
    index: 4,
    roman: 'V',
    label: 'The Amber Passage',
    subtitle: '',
    start: 0.62,
    end: 0.78,
  },
  {
    id: 'light',
    index: 5,
    roman: 'VI',
    label: 'The Golden Opening',
    subtitle: '',
    start: 0.78,
    end: 0.935,
  },
  {
    id: 'reveal',
    index: 6,
    roman: 'VII',
    label: 'Moksha X',
    subtitle: '',
    start: 0.935,
    end: 1.0,
  },
]

export interface RealmWeights {
  formation: number
  awakening: number
  emberCorridor: number
  verticalAscension: number
  spatialPassage: number
  descent: number
  finalExpanse: number
}

export interface FlightSample {
  progress: number
  chapter: FlightChapterMeta
  flightPhase: FlightPhase
  phoenixPos: [number, number, number]
  phoenixQuat: [number, number, number, number]
  phoenixScale: number
  forwardTangent: [number, number, number]
  turnCurvature: number
  climbSlope: number
  bankAngle: number
  speedNorm: number
  /** 0..1 progression toward the distant golden opening (Phases 1–3: 0.78..0.935) */
  finalLightProgress: number
  /** 0..1 outward tunnel stretch toward frame periphery (Phase 3: 0.875..0.935) */
  tunnelExitStretch: number
  /** 1..0 graceful tunnel opacity fade behind the warm atmospheric light peak (0.916..0.942) */
  tunnelExitFade: number
  /** 0..0.88 controlled warm champagne-white atmospheric bloom veil peaking briefly at 0.935 (Phase 4) */
  exitLightVeil: number
  /** 0..1 seamless atmosphere transition from Orange/Obsidian tunnel into final Hero sky (Phases 4–5) */
  heroEnvironmentBlend: number
  /** True once the Phoenix has emerged through the portal into continuous Hero banking sweep (p >= 0.935) */
  portalCrossed: boolean
  /** Forward motion stretch multiplier for foreground tunnel speed streaks */
  tunnelSpeedFactor: number
  cameraPos: [number, number, number]
  cameraLookAt: [number, number, number]
  cameraFov: number
  cameraRoll: number
  wingClip: 'Glide' | 'Call' | 'Fly'
  wingSpeedScale: number
  cursorSecondaryWeight: number
  emberIntensity: number
  universeBrightness: number
  solarIntensity: number
  realmWeights: RealmWeights
}

export type SpatialCardKind = 'performer'

export interface SpatialFestivalCard {
  id: string
  kind: SpatialCardKind
  crystalCode: string
  /** Master timeline progress [0..1] when this crystal reaches ideal reading proximity */
  focusT: number
  /** Left or right flank of the Phoenix flight corridor */
  side: 'left' | 'right'
  /** Unique geometric variation index (0..5) matching DEMO_DATA.crystals */
  crystalVariant: number
  /** Geometry & geodesic cage variation recipe */
  variation: CrystalGeometryVariation
  /** World-space anchor coordinates computed directly off the flight spline */
  worldPos: [number, number, number]
  /** Interactive tactile Amber Awakening reveal enabled on all crystals */
  hasAshReveal: boolean
  category: string
  title: string
  scheduleLabel: string
  details: string
  isDemoPrototype: boolean
}

export interface ProjectedSpatialCard {
  id: string
  visible: boolean
  interactive: boolean
  /** Mount/run live dust/awakening canvas only for nearby active crystals */
  ashActive: boolean
  /** Exact projected screen center normalized [0..1] */
  screenX: number
  screenY: number
  /** Exact projected pixel center relative to viewport */
  pxX: number
  pxY: number
  /** Exact projected pixel height of the 3D crystal prism body */
  pixelHeight: number
  /** Exact projected pixel width of the 3D crystal prism body */
  pixelWidth: number
  scale: number
  opacity: number
  distance: number
  zIndex: number
  tiltDeg: number
}

// ============================================================================
// MASTER 3D FLIGHT SPLINE (Takeoff -> Orange/Gold Tunnel -> Golden Opening)
// Phoenix stays poised at [0, 0.14, 0] during Particle Formation (0.00..0.30),
// launches naturally along this 196-unit tunnel trajectory through p = 0.935,
// and emerges continuously in Hero space across Phases 5–6 (0.935..1.00).
// ============================================================================

export const PORTAL_THRESHOLD_T = 0.935

const PHOENIX_WAYPOINTS: ReadonlyArray<readonly [number, number, number]> = [
  // 0 (splineT = 0.00): Poised Awakening origin (0.00..0.30)
  [0.0, 0.14, 0.0],
  // 1-2: Takeoff acceleration into Phoenix Corridor
  [0.18, 0.52, -7.5],
  [0.65, 1.15, -18.5],
  // 3-8: Sweeping 3D S-curve weaving gracefully between the 6 floating amber glass crystals
  [-1.65, 1.75, -33.0],
  [1.7, 2.45, -48.5],
  [-1.8, 1.85, -64.5],
  [1.75, 2.75, -80.5],
  [-1.6, 2.15, -96.5],
  [1.45, 2.95, -112.5],
  // 9-11: Elevated passage curving smoothly toward the golden opening
  [-1.1, 4.6, -128.5],
  [1.15, 6.4, -144.5],
  [0.25, 6.0, -160.5],
  // 12-13: Straightening forward approach into the Golden Opening (Phases 1–3)
  [0.0, 5.4, -178.0],
  [0.0, 5.2, -196.0],
]

const CAMERA_WAYPOINTS: ReadonlyArray<readonly [number, number, number]> = [
  // 0: Takeoff camera follow base (during formation 0..0.30 camera dollies from z=9.6 -> 6.3)
  [0.0, 0.15, 6.3],
  [-0.3, 0.38, -0.8],
  [-0.65, 0.92, -11.4],
  // 3-8: Corridor crystal framing follow path
  [-0.82, 1.4, -25.8],
  [0.85, 2.02, -41.4],
  [-0.92, 1.5, -57.4],
  [0.88, 2.32, -73.4],
  [-0.8, 1.8, -89.4],
  [0.72, 2.52, -105.4],
  // 9-11: Passage elevation
  [-0.55, 4.0, -121.4],
  [0.55, 5.7, -137.4],
  [0.12, 5.6, -153.4],
  // 12-13: Synchronized camera & Phoenix approach into the Golden Opening
  [0.0, 5.2, -170.8],
  [0.0, 5.1, -188.6],
]

const PHOENIX_SPLINE = new THREE.CatmullRomCurve3(
  PHOENIX_WAYPOINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  false,
  'centripetal',
  0.5
)

const CAMERA_SPLINE = new THREE.CatmullRomCurve3(
  CAMERA_WAYPOINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  false,
  'centripetal',
  0.5
)

export function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0
  if (Math.abs(denom) < 1e-6) return x >= edge1 ? 1 : 0
  const t = clamp01((x - edge0) / denom)
  return t * t * (3 - 2 * t)
}

function bandWeight(t: number, start: number, peakIn: number, peakOut: number, end: number): number {
  return smoothstep(start, peakIn, t) * (1 - smoothstep(peakOut, end, t))
}

/**
 * Maps master timeline progress [0..1] onto the 3D tunnel flight spline [0..1].
 * Holds poised during Particle Formation (0.00..0.30), reaches the tunnel opening
 * cleanly at PORTAL_THRESHOLD_T (0.935), and remains 1.0 during continuous Hero emergence.
 */
export function mapJourneyToSplineT(progress: number): number {
  const p = clamp01(progress)
  if (p <= 0.3) return 0
  if (p >= PORTAL_THRESHOLD_T) return 1
  const u = (p - 0.3) / (PORTAL_THRESHOLD_T - 0.3)
  const easeIn = smoothstep(0.0, 0.18, u)
  return clamp01(THREE.MathUtils.lerp(u * u * 2.2, u, easeIn))
}

export function getFlightChapterAt(progress: number): FlightChapterMeta {
  const p = clamp01(progress)
  for (let i = FLIGHT_CHAPTERS.length - 1; i >= 0; i--) {
    if (p >= FLIGHT_CHAPTERS[i].start) {
      return FLIGHT_CHAPTERS[i]
    }
  }
  return FLIGHT_CHAPTERS[0]
}

export function getRealmWeightsAt(progress: number): RealmWeights {
  const p = clamp01(progress)
  return {
    formation: 1 - smoothstep(0.28, 0.36, p),
    awakening: bandWeight(p, 0.26, 0.33, 0.39, 0.45),
    emberCorridor: bandWeight(p, 0.35, 0.43, 0.78, 0.88),
    verticalAscension: bandWeight(p, 0.56, 0.64, 0.74, 0.82),
    spatialPassage: bandWeight(p, 0.62, 0.72, 0.86, 0.942),
    descent: bandWeight(p, 0.78, 0.84, 0.9, 0.942),
    finalExpanse: smoothstep(0.86, 0.96, p),
  }
}

// ============================================================================
// 6 UNIQUE WORLD-SPACE TRANSPARENT AMBER GLASS CRYSTALS DRIVEN BY DEMO_DATA
// ============================================================================

function buildSpatialAnchor(
  focusT: number,
  side: 'left' | 'right',
  lateralDist: number,
  yOffset: number,
  zAhead: number
): [number, number, number] {
  const splineT = mapJourneyToSplineT(focusT)
  const pt = PHOENIX_SPLINE.getPoint(splineT, new THREE.Vector3())
  const tan = PHOENIX_SPLINE.getTangent(splineT, new THREE.Vector3()).normalize()
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tan).normalize()
  const screenRightSign = right.x >= 0 ? 1 : -1
  const dir = side === 'right' ? screenRightSign : -screenRightSign
  const world = pt
    .clone()
    .addScaledVector(tan, zAhead)
    .addScaledVector(right, dir * lateralDist)
  world.y += yOffset
  return [
    Number(world.x.toFixed(3)),
    Number(world.y.toFixed(3)),
    Number(world.z.toFixed(3)),
  ]
}

function createSpatialFestivalCards(): SpatialFestivalCard[] {
  return DEMO_DATA.crystals.map((item, idx) => ({
    id: item.id,
    kind: 'performer' as const,
    crystalCode: item.crystalCode,
    focusT: item.focusT,
    side: item.side,
    crystalVariant: idx,
    variation: item.variation,
    worldPos: buildSpatialAnchor(
      item.focusT,
      item.side,
      item.lateralDist,
      item.yOffset,
      item.zAhead
    ),
    hasAshReveal: true,
    category: item.category,
    title: item.artist,
    scheduleLabel: item.schedule,
    details: item.description,
    isDemoPrototype: DEMO_DATA.isPrototypeLineup,
  }))
}

export const SPATIAL_FESTIVAL_CARDS: readonly SpatialFestivalCard[] = createSpatialFestivalCards()

// Reusable math scratch objects (zero per-frame heap allocations)
const _pPos = new THREE.Vector3()
const _cPos = new THREE.Vector3()
const _lookTarget = new THREE.Vector3()
const _tangent = new THREE.Vector3()
const _tangentPrev = new THREE.Vector3()
const _tangentNext = new THREE.Vector3()
const _worldUp = new THREE.Vector3(0, 1, 0)
const _altUp = new THREE.Vector3(0, 0, -1)
const _right = new THREE.Vector3()
const _trueUp = new THREE.Vector3()
const _basis = new THREE.Matrix4()
const _flightQuat = new THREE.Quaternion()
const _bankQuat = new THREE.Quaternion()
const _awakenQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.05, 0.36, -0.06, 'XYZ'))
const _finalQuat = new THREE.Quaternion()
const _emergeStartQuat = new THREE.Quaternion()
const _heroQuat = new THREE.Quaternion()
const _rollQuat = new THREE.Quaternion()
const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ')

/**
 * Computes responsive world-space placement for a floating crystal.
 * On narrow portrait screens (aspect < 0.78), gently brings crystals slightly closer to the
 * flight corridor center so every 3D crystal.glb remains cleanly framed without edge clipping
 * while leaving the central Phoenix flight path unobstructed.
 */
export function resolveResponsiveCrystalPos(
  card: SpatialFestivalCard,
  aspect: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  const portraitBlend = aspect < 0.86 ? smoothstep(0.86, 0.45, aspect) : 0
  if (portraitBlend <= 0.001) {
    return out.set(card.worldPos[0], card.worldPos[1], card.worldPos[2])
  }
  const splineT = mapJourneyToSplineT(card.focusT)
  const centerPt = PHOENIX_SPLINE.getPoint(splineT, _pPos)
  const dx = card.worldPos[0] - centerPt.x
  const dy = card.worldPos[1] - centerPt.y
  const dz = card.worldPos[2] - centerPt.z
  // Pull lateral flank inward by up to 44% on narrow 320-430px portrait phones so full crystal fits cleanly
  const xFactor = THREE.MathUtils.lerp(1.0, 0.56, portraitBlend)
  const yLift = THREE.MathUtils.lerp(0.0, 0.14, portraitBlend)
  return out.set(
    centerPt.x + dx * xFactor,
    centerPt.y + dy + yLift,
    centerPt.z + dz
  )
}

/**
 * Pure, deterministic master timeline evaluator (100% reversible forward & backward).
 *
 * Across Phases 1–6 (0.78 -> 1.00):
 *  - Phase 1 (0.78–0.86): Approach toward controlled golden-white opening
 *  - Phase 2 (0.82–0.90): Warm orange/gold illumination on Phoenix preserving feather detail
 *  - Phase 3 (0.88–0.935): Camera & Phoenix enter the light together; tunnel stretches outward
 *  - Phase 4 (0.90–0.96, peak 0.935): Controlled warm champagne-white atmospheric bloom veil
 *  - Phase 5 (0.935–0.985): Phoenix genuinely emerges forward out of the light along a natural banking sweep
 *  - Phase 6 (0.96–1.00): Smooth Glide deceleration & camera pull-back into EXACT Hero composition (0.000 delta!)
 */
export function sampleFlightTimeline(
  progress: number,
  viewportTier: ViewportTier = 'desktop',
  aspect?: number
): FlightSample {
  const p = clamp01(progress)
  const chapter = getFlightChapterAt(p)
  const realmWeights = getRealmWeightsAt(p)
  const effectiveAspect =
    typeof aspect === 'number' && Number.isFinite(aspect) && aspect > 0
      ? aspect
      : viewportTier === 'mobile'
        ? 0.48
        : viewportTier === 'tablet'
          ? 0.78
          : PHOENIX_3D_BOUNDS.referenceAspect

  const safeAspect = Math.max(0.32, Math.min(3.5, effectiveAspect))
  const isPortrait = safeAspect < 0.85
  const portraitTight = safeAspect < 1.25 ? smoothstep(1.25, 0.44, safeAspect) : 0
  const refHero = CANONICAL_COMPOSITIONS.hero
  const hero = getComposition('hero', viewportTier, safeAspect)

  // Synchronized 6-phase transition curves
  const finalLightProgress = smoothstep(0.78, PORTAL_THRESHOLD_T, p)
  const tunnelExitStretch = smoothstep(0.875, PORTAL_THRESHOLD_T, p)
  const tunnelExitFade = 1 - smoothstep(0.916, 0.942, p)
  // Brief, intentional warm champagne-white atmospheric transition veil peaking smoothly at 0.935
  const exitLightVeil =
    smoothstep(0.892, 0.935, p) * (1 - smoothstep(0.938, 0.978, p)) * 0.86
  const heroEnvironmentBlend = smoothstep(0.922, 0.974, p)
  const portalCrossed = p >= PORTAL_THRESHOLD_T
  const tunnelSpeedFactor = 1.0 + smoothstep(0.74, PORTAL_THRESHOLD_T, p) * 1.45

  // =========================================================================
  // PHASES 5 & 6 (p >= 0.935): CONTINUOUS EMERGENCE & BANKING SWEEP INTO HERO
  // Zero teleportation: at p = 1.00 every spatial value equals hero exactly!
  // =========================================================================
  if (portalCrossed) {
    const eT = clamp01((p - PORTAL_THRESHOLD_T) / (1.0 - PORTAL_THRESHOLD_T))
    // Smooth aerodynamic deceleration from emergent flight into poised Hero glide
    const s = 1 - Math.pow(1 - eT, 2.25)
    const invS = 1 - s

    // Canonical emergence trajectory relative to canonical refHero.phoenixPos (identical across all viewports)
    const startX = 0.0
    const startY = refHero.phoenixPos[1] + 0.22
    const startZ = refHero.phoenixPos[2] - 2.35

    const ctrlX = refHero.phoenixPos[0] * 0.5
    const ctrlY = refHero.phoenixPos[1] + 0.34
    const ctrlZ = refHero.phoenixPos[2] - 0.65

    const px = invS * invS * startX + 2 * invS * s * ctrlX + s * s * refHero.phoenixPos[0]
    const py = invS * invS * startY + 2 * invS * s * ctrlY + s * s * refHero.phoenixPos[1]
    const pz = invS * invS * startZ + 2 * invS * s * ctrlZ + s * s * refHero.phoenixPos[2]

    // Analytic Bezier derivative for smooth forward flight tangent
    const dtx = 2 * invS * (ctrlX - startX) + 2 * s * (refHero.phoenixPos[0] - ctrlX)
    const dty = 2 * invS * (ctrlY - startY) + 2 * s * (refHero.phoenixPos[1] - ctrlY)
    const dtz = 2 * invS * (ctrlZ - startZ) + 2 * s * (refHero.phoenixPos[2] - ctrlZ)
    _tangent.set(dtx, dty, dtz)
    if (_tangent.lengthSq() < 1e-6) {
      _tangent.set(0, 0, 1)
    } else {
      _tangent.normalize()
    }

    // Orientation slerps cleanly from emergent forward-banking pose into EXACT Hero rotation
    const emergeYaw = 0.2
    const emergeBank = -0.14
    _tmpEuler.set(-0.04, emergeYaw, emergeBank, 'XYZ')
    _emergeStartQuat.setFromEuler(_tmpEuler)

    _tmpEuler.set(refHero.phoenixRot[0], refHero.phoenixRot[1], refHero.phoenixRot[2], 'XYZ')
    _heroQuat.setFromEuler(_tmpEuler)

    const rotBlend = smoothstep(0.0, 0.96, s)
    _finalQuat.copy(_emergeStartQuat).slerp(_heroQuat, rotBlend)

    // Subtle mid-sweep aerodynamic wing bank that settles to exact 0.0 at p = 1.0
    const sweepBank = -Math.sin(s * Math.PI) * 0.12 * (1 - eT)
    if (Math.abs(sweepBank) > 1e-4) {
      _rollQuat.setFromAxisAngle(_altUp, sweepBank)
      _finalQuat.premultiply(_rollQuat).normalize()
    } else {
      _finalQuat.normalize()
    }

    // Canonical reference camera emerges smoothly behind/beside Phoenix and pulls back to EXACT refHero camera
    const camPull = smoothstep(0.0, 1.0, eT)
    const refCamX = THREE.MathUtils.lerp(startX * 0.35, refHero.cameraPos[0], camPull)
    const refCamY = THREE.MathUtils.lerp(refHero.cameraPos[1] + 0.12, refHero.cameraPos[1], camPull)
    const refCamZ = THREE.MathUtils.lerp(refHero.cameraPos[2] - 1.55, refHero.cameraPos[2], camPull)

    const refLookX = THREE.MathUtils.lerp(startX * 0.45, refHero.cameraLookAt[0], camPull)
    const refLookY = THREE.MathUtils.lerp(
      refHero.cameraLookAt[1] + (startY - refHero.phoenixPos[1]),
      refHero.cameraLookAt[1],
      camPull
    )
    const refLookZ = THREE.MathUtils.lerp(startZ * 0.35, refHero.cameraLookAt[2], camPull)

    const refFov = THREE.MathUtils.lerp(refHero.cameraFov + 7.2, refHero.cameraFov, camPull)
    const refScale = THREE.MathUtils.lerp(
      refHero.phoenixScale * 0.92,
      refHero.phoenixScale,
      camPull
    )

    // Apply exact 3D orthonormal camera-basis projection invariance (at eT = 1.0 matches hero 0.000 delta!)
    const framed = computeProjectionInvariantCameraFrame(
      [px, py, pz],
      [refCamX, refCamY, refCamZ],
      [refLookX, refLookY, refLookZ],
      refFov,
      refScale,
      safeAspect,
      refHero.minHalfWidth
    )

    const cameraRoll = -Math.sin(camPull * Math.PI) * 0.035 * (1 - portraitTight * 0.5)

    // Wings transition naturally from Fly -> controlled Glide during Phase 5–6
    const wingClip: 'Glide' | 'Call' | 'Fly' = eT < 0.22 ? 'Fly' : 'Glide'
    const wingSpeedScale = THREE.MathUtils.lerp(1.08, 0.92, camPull)
    const speedNorm = THREE.MathUtils.lerp(0.88, 0.34, camPull)

    return {
      progress: p,
      chapter,
      flightPhase: 'expanse',
      phoenixPos: [px, py, pz],
      phoenixQuat: [_finalQuat.x, _finalQuat.y, _finalQuat.z, _finalQuat.w],
      phoenixScale: framed.phoenixScale,
      forwardTangent: [_tangent.x, _tangent.y, _tangent.z],
      turnCurvature: -0.16 * Math.sin(s * Math.PI),
      climbSlope: _tangent.y,
      bankAngle: THREE.MathUtils.clamp(emergeBank * (1 - rotBlend) + sweepBank, -0.44, 0.44),
      speedNorm,
      finalLightProgress,
      tunnelExitStretch,
      tunnelExitFade,
      exitLightVeil,
      heroEnvironmentBlend,
      portalCrossed: true,
      tunnelSpeedFactor,
      cameraPos: framed.cameraPos,
      cameraLookAt: framed.cameraLookAt,
      cameraFov: framed.cameraFov,
      cameraRoll,
      wingClip,
      wingSpeedScale,
      cursorSecondaryWeight: viewportTier === 'mobile' ? 0 : 0.14,
      emberIntensity: THREE.MathUtils.lerp(1.05, hero.emberIntensity, camPull),
      universeBrightness: THREE.MathUtils.lerp(1.16, hero.universeBrightness, camPull),
      solarIntensity: THREE.MathUtils.lerp(0.92, hero.solarIntensity, camPull),
      realmWeights,
    }
  }

  // =========================================================================
  // CHAPTERS I–VI (p < 0.935): PARTICLE FORMATION -> ORANGE/GOLD TUNNEL -> APPROACH
  // =========================================================================
  const splineT = mapJourneyToSplineT(p)

  PHOENIX_SPLINE.getPoint(splineT, _pPos)
  CAMERA_SPLINE.getPoint(splineT, _cPos)
  PHOENIX_SPLINE.getTangent(splineT, _tangent).normalize()

  // Canonical reference camera dolly during Feather-to-Phoenix Formation (0.00..0.30)
  if (p < 0.31) {
    const dolly = smoothstep(0.0, 0.3, p)
    _cPos.set(
      Math.sin(dolly * Math.PI) * -0.14,
      THREE.MathUtils.lerp(0.22, 0.15, dolly),
      THREE.MathUtils.lerp(9.6, 6.35, dolly)
    )
  }

  // Signed curvature & climb slope along flight path tangent
  const eps = 0.015
  PHOENIX_SPLINE.getTangent(clamp01(splineT - eps), _tangentPrev).normalize()
  PHOENIX_SPLINE.getTangent(clamp01(splineT + eps), _tangentNext).normalize()
  const turnCurvature = splineT > 0.005 ? _tangentNext.x - _tangentPrev.x : 0
  const climbSlope = splineT > 0.005 ? _tangent.y : 0

  // Orthonormal flight frame for local +Z beak-forward Phoenix
  const upRef = Math.abs(_tangent.y) > 0.92 ? _altUp : _worldUp
  _right.crossVectors(upRef, _tangent).normalize()
  _trueUp.crossVectors(_tangent, _right).normalize()
  _basis.makeBasis(_right, _trueUp, _tangent)
  _flightQuat.setFromRotationMatrix(_basis)

  // Aerodynamic wing bank into horizontal turns
  const bankAngle = THREE.MathUtils.clamp(-turnCurvature * 1.38, -0.44, 0.44)
  _bankQuat.setFromAxisAngle(_tangent, bankAngle)
  _flightQuat.premultiply(_bankQuat).normalize()

  // Smooth transition from heroic 3/4 formation/awakening pose into forward spline flight (0.31..0.42)
  const turnBlend = smoothstep(0.31, 0.42, p)
  _finalQuat.copy(_awakenQuat).slerp(_flightQuat, turnBlend).normalize()

  // Natural flight phase & wingbeat choreography
  let flightPhase: FlightPhase = 'powered'
  let wingClip: 'Glide' | 'Call' | 'Fly' = 'Glide'
  let wingSpeedScale = 1.0
  let speedNorm = 0.56

  if (p < 0.12) {
    flightPhase = 'particles'
    wingClip = 'Glide'
    wingSpeedScale = 0.25
    speedNorm = 0.08
  } else if (p < 0.3) {
    flightPhase = 'formation'
    wingClip = 'Glide'
    wingSpeedScale = 0.35 + smoothstep(0.18, 0.3, p) * 0.4
    speedNorm = 0.18
  } else if (p < 0.385) {
    flightPhase = 'takeoff'
    wingClip = 'Call'
    wingSpeedScale = 1.0
    speedNorm = 0.55
  } else if (p >= 0.78) {
    flightPhase = 'finalLight'
    wingClip = 'Fly'
    wingSpeedScale = 1.15
    speedNorm = 0.96
  } else if (realmWeights.spatialPassage > 0.38) {
    flightPhase = 'tunnel'
    wingClip = 'Fly'
    wingSpeedScale = 1.08
    speedNorm = 0.86
  } else if (Math.abs(turnCurvature) > 0.16) {
    flightPhase = 'bank'
    wingClip = 'Fly'
    wingSpeedScale = 1.02
    speedNorm = 0.72
  } else {
    flightPhase = 'powered'
    wingClip = 'Fly'
    wingSpeedScale = 0.96
    speedNorm = 0.68
  }

  // Canonical reference Camera LookAt centered on formation core (0..0.32), then leading ahead down the tunnel
  const leadDistance = THREE.MathUtils.lerp(0.0, 3.4, smoothstep(0.32, 0.44, p))
  _lookTarget.copy(_pPos).addScaledVector(_tangent, leadDistance)
  _lookTarget.y += 0.12 + realmWeights.verticalAscension * 0.32

  // Canonical reference FOV and Phoenix scale at reference aspect (1.60)
  const tunnelFovBoost =
    realmWeights.emberCorridor * 2.2 +
    realmWeights.spatialPassage * 4.4 +
    finalLightProgress * 5.8
  const refFov = 43 + tunnelFovBoost
  const refScale = 0.92 * (1.0 - tunnelExitStretch * 0.05)

  // =========================================================================
  // PROJECTION-INVARIANT ASPECT-RATIO & 3D BOUNDING-BOX CAMERA FRAMING
  // Keeps the Phoenix's normalized screen coordinates (screenX, screenY) and
  // unclipped wingspan invariant across desktop, tablet, and mobile viewports.
  // =========================================================================
  const framed = computeProjectionInvariantCameraFrame(
    [_pPos.x, _pPos.y, _pPos.z],
    [_cPos.x, _cPos.y, _cPos.z],
    [_lookTarget.x, _lookTarget.y, _lookTarget.z],
    refFov,
    refScale,
    safeAspect
  )
  const phoenixScale = framed.phoenixScale
  const [camX, camY, camZ] = framed.cameraPos
  const [lookX, lookY, lookZ] = framed.cameraLookAt
  const cameraFov = framed.cameraFov

  const cameraRoll = THREE.MathUtils.clamp(
    -turnCurvature * (0.14 + realmWeights.spatialPassage * 0.18) * (isPortrait ? 0.55 : 1.0),
    -0.13,
    0.13
  )

  const cursorSecondaryWeight =
    viewportTier === 'mobile' ? 0.0 : p < 0.32 ? 0.06 : 0.12

  const emberIntensity =
    0.58 +
    realmWeights.awakening * 0.36 +
    realmWeights.emberCorridor * 0.26 +
    finalLightProgress * 0.36

  const universeBrightness =
    0.86 +
    realmWeights.awakening * 0.12 +
    realmWeights.spatialPassage * 0.14 +
    finalLightProgress * 0.24

  const solarIntensity =
    0.34 +
    realmWeights.awakening * 0.20 +
    realmWeights.spatialPassage * 0.24 +
    finalLightProgress * 0.50

  return {
    progress: p,
    chapter,
    flightPhase,
    phoenixPos: [_pPos.x, _pPos.y, _pPos.z],
    phoenixQuat: [_finalQuat.x, _finalQuat.y, _finalQuat.z, _finalQuat.w],
    phoenixScale,
    forwardTangent: [_tangent.x, _tangent.y, _tangent.z],
    turnCurvature,
    climbSlope,
    bankAngle,
    speedNorm,
    finalLightProgress,
    tunnelExitStretch,
    tunnelExitFade,
    exitLightVeil,
    heroEnvironmentBlend,
    portalCrossed: false,
    tunnelSpeedFactor,
    cameraPos: [camX, camY, camZ],
    cameraLookAt: [lookX, lookY, lookZ],
    cameraFov,
    cameraRoll,
    wingClip,
    wingSpeedScale,
    cursorSecondaryWeight,
    emberIntensity,
    universeBrightness,
    solarIntensity,
    realmWeights,
  }
}

export function getPhoenixSplinePoint(progress: number, target = new THREE.Vector3()): THREE.Vector3 {
  return PHOENIX_SPLINE.getPoint(mapJourneyToSplineT(progress), target)
}

export function getPhoenixSplineTangent(
  progress: number,
  target = new THREE.Vector3()
): THREE.Vector3 {
  return PHOENIX_SPLINE.getTangent(mapJourneyToSplineT(progress), target).normalize()
}

export function getCameraSplinePoint(progress: number, target = new THREE.Vector3()): THREE.Vector3 {
  return CAMERA_SPLINE.getPoint(mapJourneyToSplineT(progress), target)
}

/**
 * Generates an ordered sub-curve along the flight spline over timeline interval [tStart..tEnd]
 * so the 3-layer parallax Phoenix tunnel wraps seamlessly around the flight corridor.
 */
export function buildCorridorSubCurve(
  tStart: number,
  tEnd: number,
  segments = 64
): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = []
  const s0 = mapJourneyToSplineT(tStart)
  const s1 = mapJourneyToSplineT(tEnd)
  for (let i = 0; i <= segments; i++) {
    const s = THREE.MathUtils.lerp(s0, s1, i / segments)
    pts.push(PHOENIX_SPLINE.getPoint(clamp01(s), new THREE.Vector3()))
  }
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5)
}

const _projWorld = new THREE.Vector3()
const _projTop = new THREE.Vector3()
const _projBottom = new THREE.Vector3()
const _camSpace = new THREE.Vector3()

/**
 * Computes deterministic vertical bobbing offset for crystal `index` at elapsed `time` (seconds).
 * Shared between 3D WebGL `AshboundEmberRelics` and camera screen projection.
 */
export function computeCrystalFloatY(time: number, index: number): number {
  return Math.sin(time * 0.72 + index * 1.18) * 0.12
}

/**
 * Computes exact world-space crystal height for `card` at `index` and viewport `aspect`.
 * Shared between 3D WebGL `AshboundEmberRelics` and camera screen projection.
 */
export function computeCrystalWorldHeight(
  card: SpatialFestivalCard,
  index: number,
  aspect: number
): number {
  const baseScale = card.variation.worldHeight * 0.96
  const scaleVariant = baseScale * (0.94 + (index % 3) * 0.06)
  const portraitScale =
    aspect < 0.86 ? THREE.MathUtils.lerp(1.0, 0.82, smoothstep(0.86, 0.45, aspect)) : 1.0
  return scaleVariant * portraitScale
}

/**
 * Projects each 3D world-space transparent amber glass crystal through the live Three.js camera.
 */
export function projectSpatialCardsToViewport(
  camera: THREE.PerspectiveCamera,
  journeyProgress: number,
  viewportWidth: number,
  viewportHeight: number,
  inJourneyZone: boolean,
  out: ProjectedSpatialCard[],
  time = 0
): ProjectedSpatialCard[] {
  const count = SPATIAL_FESTIVAL_CARDS.length
  while (out.length < count) {
    out.push({
      id: '',
      visible: false,
      interactive: false,
      ashActive: false,
      screenX: 0.5,
      screenY: 0.5,
      pxX: 0,
      pxY: 0,
      pixelHeight: 320,
      pixelWidth: 168,
      scale: 0.5,
      opacity: 0,
      distance: 999,
      zIndex: 1,
      tiltDeg: 0,
    })
  }

  if (!inJourneyZone || journeyProgress >= PORTAL_THRESHOLD_T || viewportWidth < 1 || viewportHeight < 1) {
    for (let i = 0; i < count; i++) {
      const slot = out[i]
      slot.id = SPATIAL_FESTIVAL_CARDS[i].id
      slot.visible = false
      slot.interactive = false
      slot.ashActive = false
      slot.opacity = 0
    }
    return out
  }

  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))
  const aspect = viewportWidth / Math.max(viewportHeight, 1)
  const isCompactMobile = viewportWidth < 640
  let activeAshCount = 0
  const maxActiveAshCards = viewportWidth < 768 ? 1 : viewportWidth < 1024 ? 2 : 3

  for (let i = 0; i < count; i++) {
    const card = SPATIAL_FESTIVAL_CARDS[i]
    const slot = out[i]
    slot.id = card.id

    const deltaT = journeyProgress - card.focusT
    if (deltaT < -0.105 || deltaT > 0.085) {
      slot.visible = false
      slot.interactive = false
      slot.ashActive = false
      slot.opacity = 0
      slot.distance = 999
      continue
    }

    resolveResponsiveCrystalPos(card, aspect, _projWorld)
    _projWorld.y += computeCrystalFloatY(time, i)
    _camSpace.copy(_projWorld).applyMatrix4(camera.matrixWorldInverse)

    const distanceInFront = -_camSpace.z
    if (distanceInFront < 2.4 || distanceInFront > 36.0) {
      slot.visible = false
      slot.interactive = false
      slot.ashActive = false
      slot.opacity = 0
      slot.distance = Math.abs(distanceInFront)
      continue
    }

    const effectiveWorldH = computeCrystalWorldHeight(card, i, aspect)
    _projTop.set(_projWorld.x, _projWorld.y + effectiveWorldH * 0.5, _projWorld.z).project(camera)
    _projBottom.set(_projWorld.x, _projWorld.y - effectiveWorldH * 0.5, _projWorld.z).project(camera)

    _projWorld.project(camera)
    const ndcX = _projWorld.x
    const ndcY = _projWorld.y

    if (Math.abs(ndcX) > 1.32 || Math.abs(ndcY) > 1.28) {
      slot.visible = false
      slot.interactive = false
      slot.ashActive = false
      slot.opacity = 0
      slot.distance = distanceInFront
      continue
    }

    const farFade = 1 - smoothstep(16.5, 32.0, distanceInFront)
    const nearFade = smoothstep(2.5, 5.2, distanceInFront)
    const timeEnv =
      smoothstep(-0.1, -0.022, deltaT) * (1 - smoothstep(0.028, 0.082, deltaT))
    const opacity = clamp01(farFade * nearFade * timeEnv)

    const screenX = (ndcX + 1) * 0.5
    const screenY = (1 - ndcY) * 0.5

    // Exact projected pixel height from 3D crystal top-to-bottom bounds
    const exactProjH = Math.abs(_projTop.y - _projBottom.y) * 0.5 * viewportHeight
    const fallbackProjH =
      (effectiveWorldH / Math.max(2 * distanceInFront * tanHalfFov, 0.5)) * viewportHeight
    const projH = exactProjH > 12 ? exactProjH : fallbackProjH
    const projW = projH * (216 / 366)

    const maxAllowedW = isCompactMobile ? Math.min(220, viewportWidth * 0.68) : 254
    const maxAllowedH = isCompactMobile ? Math.min(340, viewportHeight * 0.54) : 430
    const clampedH = THREE.MathUtils.clamp(projH, isCompactMobile ? 168 : 152, maxAllowedH)
    const clampedW = THREE.MathUtils.clamp(projW, isCompactMobile ? 110 : 100, maxAllowedW)
    const maxScale = isCompactMobile ? Math.min(0.92, (viewportWidth * 0.72) / 216) : 1.15
    const scale = THREE.MathUtils.clamp(clampedH / 366, isCompactMobile ? 0.52 : 0.44, maxScale)

    const rawPxX = screenX * viewportWidth
    const halfOverlayW = (216 * scale) * 0.52
    const safePxX = isCompactMobile
      ? THREE.MathUtils.clamp(rawPxX, halfOverlayW + 10, Math.max(halfOverlayW + 10, viewportWidth - halfOverlayW - 10))
      : rawPxX
    const safePxY = isCompactMobile
      ? THREE.MathUtils.clamp(screenY * viewportHeight, 118, Math.max(118, viewportHeight - 134))
      : screenY * viewportHeight

    slot.visible = opacity > 0.02
    slot.interactive = opacity > 0.28
    slot.screenX = safePxX / viewportWidth
    slot.screenY = safePxY / viewportHeight
    slot.pxX = safePxX
    slot.pxY = safePxY
    slot.pixelHeight = clampedH
    slot.pixelWidth = clampedW
    slot.scale = scale
    slot.opacity = opacity
    slot.distance = distanceInFront
    slot.zIndex = Math.max(5, Math.min(45, Math.round(50 - distanceInFront)))
    slot.tiltDeg = (card.side === 'left' ? 3.0 : -3.0) * (1 - smoothstep(0.45, 0.9, opacity) * 0.45)

    if (card.hasAshReveal && slot.interactive && activeAshCount < maxActiveAshCards) {
      slot.ashActive = true
      activeAshCount++
    } else {
      slot.ashActive = false
    }
  }

  return out
}
