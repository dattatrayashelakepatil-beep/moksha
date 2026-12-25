import * as THREE from 'three'
import type { ViewportTier } from './types'
import {
  CANONICAL_COMPOSITIONS,
  computeProjectionInvariantCameraFrame,
  getComposition,
} from './sceneCompositions'

export type UniverseStationId =
  | 'home'
  | 'about'
  | 'events'
  | 'artists'
  | 'legacy'
  | 'gallery'
  | 'visit'
  | 'closing'

export interface UniverseStationMeta {
  id: UniverseStationId
  index: number
  roman: string
  navLabel: string
  title: string
  subtitle: string
  /** Exact normalized timeline progress [0..1] where this environment is centered */
  focusProgress: number
  /** Active scroll window [start, end] for HUD content & environment emphasis */
  start: number
  end: number
}

export const UNIVERSE_STATIONS: readonly UniverseStationMeta[] = [
  {
    id: 'home',
    index: 0,
    roman: 'I',
    navLabel: 'Home',
    title: 'MOKSHA X',
    subtitle: '10th Edition · A Decade of Culture · NIT Agartala',
    focusProgress: 0.0,
    start: 0.0,
    end: 0.105,
  },
  {
    id: 'about',
    index: 1,
    roman: 'II',
    navLabel: 'About',
    title: 'The Gateway of Culture',
    subtitle: 'Scale & Heritage · NIT Agartala',
    focusProgress: 0.165,
    start: 0.105,
    end: 0.24,
  },
  {
    id: 'events',
    index: 2,
    roman: 'III',
    navLabel: 'Events',
    title: 'The Festival World',
    subtitle: 'Main Events, Competitions & Merchandise',
    focusProgress: 0.32,
    start: 0.24,
    end: 0.425,
  },
  {
    id: 'artists',
    index: 3,
    roman: 'IV',
    navLabel: 'Artists',
    title: 'The Performance Corridor',
    subtitle: '2026 Lineup TBA · Past Performers 2012–2025',
    focusProgress: 0.495,
    start: 0.425,
    end: 0.57,
  },
  {
    id: 'legacy',
    index: 4,
    roman: 'V',
    navLabel: 'Legacy',
    title: 'The Decade Archive',
    subtitle: 'Ten Editions · MOKSHA I to X',
    focusProgress: 0.645,
    start: 0.57,
    end: 0.725,
  },
  {
    id: 'gallery',
    index: 5,
    roman: 'VI',
    navLabel: 'Gallery',
    title: 'The Memory Universe',
    subtitle: 'Archival Frames From the Grounds',
    focusProgress: 0.79,
    start: 0.725,
    end: 0.855,
  },
  {
    id: 'visit',
    index: 6,
    roman: 'VII',
    navLabel: 'Visit',
    title: 'The Final Destination',
    subtitle: 'NIT Agartala · Jirania, Tripura',
    focusProgress: 0.9,
    start: 0.855,
    end: 0.945,
  },
  {
    id: 'closing',
    index: 7,
    roman: 'VIII',
    navLabel: 'Horizon',
    title: 'Rises From The Ashes',
    subtitle: 'Experience MOKSHA X',
    focusProgress: 0.992,
    start: 0.945,
    end: 1.0,
  },
] as const

export interface UniverseEnvWeights {
  home: number
  about: number
  events: number
  artists: number
  legacy: number
  gallery: number
  visit: number
  closing: number
}

export interface UniverseFlightSample {
  progress: number
  splineT: number
  station: UniverseStationMeta
  stationVisibility: number
  phoenixPos: [number, number, number]
  phoenixQuat: [number, number, number, number]
  phoenixScale: number
  forwardTangent: [number, number, number]
  turnCurvature: number
  climbSlope: number
  bankAngle: number
  speedNorm: number
  cameraPos: [number, number, number]
  cameraLookAt: [number, number, number]
  cameraFov: number
  cameraRoll: number
  wingClip: 'Glide' | 'Call' | 'Fly'
  wingSpeedScale: number
  emberIntensity: number
  universeBrightness: number
  solarIntensity: number
  planetOffsetY: number
  planetIntensity: number
  portalVeil: number
  cursorSecondaryWeight: number
  envWeights: UniverseEnvWeights
}

// ============================================================================
// CONTINUOUS 3D FLIGHT SPLINE (~376 WORLD UNITS)
// Sweeps smoothly across turns, ascents, dives, and gateways connecting
// all 8 MOKSHA X environments deterministically in forward & reverse scroll.
// ============================================================================
const UNIVERSE_PHOENIX_WAYPOINTS: ReadonlyArray<readonly [number, number, number]> = [
  // 0 (Home Origin, p=0.00): Poised in cosmic sky
  [0.0, 0.75, -0.15],
  // 1 (Launch curve, p~0.08): Banks gracefully right toward Gateway of Culture
  [1.4, 1.35, -18.0],
  // 2 (About — Gateway of Culture, p~0.16): Ascends through monumental arches
  [4.8, 3.1, -46.0],
  // 3 (Gateway exit -> Festival World curve, p~0.24): Sweeps left
  [1.6, 4.4, -76.0],
  // 4 (Events — Festival World, p~0.32): Broad amphitheater turn left & high
  [-5.2, 5.6, -110.0],
  // 5 (Events -> Artists ascent, p~0.41): Sweeps right and climbs
  [-0.8, 6.8, -144.0],
  // 6 (Artists — Performance Corridor, p~0.495): High right corridor
  [5.4, 7.8, -180.0],
  // 7 (Transition B Feather Morph dive, p~0.58): Dives cleanly toward archive
  [2.2, 5.0, -214.0],
  // 8 (Legacy — Decade Archive, p~0.645): Sweeps left through MOKSHA I-X arches
  [-3.8, 3.2, -246.0],
  // 9 (Archive exit climb, p~0.72): Climbs into celestial Memory Universe
  [-5.2, 5.4, -276.0],
  // 10 (Gallery — Memory Universe, p~0.79): Expansive high arc
  [0.6, 6.6, -308.0],
  // 11 (Visit descent curve, p~0.86): Curves back right & descends to Campus Beacon
  [3.6, 3.6, -334.0],
  // 12 (Visit — Final Destination, p~0.90): Approaches NIT Agartala sanctuary
  [1.2, 2.0, -356.0],
  // 13 (Closing Horizon, p=1.00): Serene centered expanse
  [0.0, 1.35, -382.0],
]

export const UNIVERSE_PHOENIX_SPLINE = new THREE.CatmullRomCurve3(
  UNIVERSE_PHOENIX_WAYPOINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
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
 * Maps normalized scroll progress [0..1] onto spline parameter [0..1],
 * anchoring the Phoenix at the origin during scroll-driven particle assembly [0..0.068]
 * before launching smoothly into flight [0.068..1.0].
 */
export function mapUniverseProgressToSplineT(progress: number): number {
  const p = clamp01(progress)
  if (p <= 0.068) return 0
  const u = (p - 0.068) / 0.932
  const launchEase = smoothstep(0.0, 0.075, u)
  return clamp01(THREE.MathUtils.lerp(u * u * 1.6, u, launchEase))
}

export function getUniverseStationAt(progress: number): UniverseStationMeta {
  const p = clamp01(progress)
  for (let i = UNIVERSE_STATIONS.length - 1; i >= 0; i--) {
    if (p >= UNIVERSE_STATIONS[i].start) {
      return UNIVERSE_STATIONS[i]
    }
  }
  return UNIVERSE_STATIONS[0]
}

export function getUniverseEnvWeights(progress: number): UniverseEnvWeights {
  const p = clamp01(progress)
  return {
    home: 1.0 - smoothstep(0.06, 0.145, p),
    about: bandWeight(p, 0.05, 0.12, 0.21, 0.30),
    events: bandWeight(p, 0.19, 0.27, 0.39, 0.48),
    artists: bandWeight(p, 0.37, 0.45, 0.54, 0.62),
    legacy: bandWeight(p, 0.52, 0.60, 0.69, 0.77),
    gallery: bandWeight(p, 0.67, 0.75, 0.83, 0.90),
    visit: bandWeight(p, 0.81, 0.87, 0.93, 0.98),
    closing: smoothstep(0.91, 0.975, p),
  }
}

// Reusable scratch math (zero per-frame heap allocations)
const _pPos = new THREE.Vector3()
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
const _heroQuat = new THREE.Quaternion()
const _closingQuat = new THREE.Quaternion()
const _finalQuat = new THREE.Quaternion()
const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ')
const _refCamPos = new THREE.Vector3()
const _refLookPos = new THREE.Vector3()

/**
 * Pure, deterministic evaluator for the continuous MOKSHA X 3D Flight Universe.
 * 100% reversible forward (0 -> 1) and backward (1 -> 0).
 */
export function sampleFlightUniverse(
  progress: number,
  viewportTier: ViewportTier = 'desktop',
  aspect?: number,
  calmMode = false
): UniverseFlightSample {
  const p = clamp01(progress)
  const splineT = mapUniverseProgressToSplineT(p)
  const station = getUniverseStationAt(p)
  const envWeights = getUniverseEnvWeights(p)
  const refHero = CANONICAL_COMPOSITIONS.hero
  const hero = getComposition(
    'hero',
    viewportTier,
    typeof aspect === 'number' && Number.isFinite(aspect) && aspect > 0 ? aspect : undefined
  )
  const safeAspect = Math.max(
    0.32,
    Math.min(
      3.5,
      typeof aspect === 'number' && Number.isFinite(aspect) && aspect > 0
        ? aspect
        : viewportTier === 'mobile'
          ? 0.48
          : viewportTier === 'tablet'
            ? 0.78
            : 1.6
    )
  )
  const isPortrait = safeAspect < 0.85

  // 1. Sample 3D spline position and tangent
  UNIVERSE_PHOENIX_SPLINE.getPoint(splineT, _pPos)
  UNIVERSE_PHOENIX_SPLINE.getTangent(splineT, _tangent).normalize()

  const eps = 0.012
  UNIVERSE_PHOENIX_SPLINE.getTangent(clamp01(splineT - eps), _tangentPrev).normalize()
  UNIVERSE_PHOENIX_SPLINE.getTangent(clamp01(splineT + eps), _tangentNext).normalize()
  const turnCurvature = splineT > 0.004 && splineT < 0.996 ? _tangentNext.x - _tangentPrev.x : 0
  const climbSlope = _tangent.y

  // 2. Build banked flight quaternion from spline tangent (+Z forward model alignment)
  const upRef = Math.abs(_tangent.y) > 0.92 ? _altUp : _worldUp
  _right.crossVectors(upRef, _tangent).normalize()
  _trueUp.crossVectors(_tangent, _right).normalize()
  _basis.makeBasis(_right, _trueUp, _tangent)
  _flightQuat.setFromRotationMatrix(_basis)

  const maxBank = calmMode ? 0.14 : 0.42
  const bankAngle = THREE.MathUtils.clamp(-turnCurvature * (calmMode ? 0.55 : 1.45), -maxBank, maxBank)
  _bankQuat.setFromAxisAngle(_tangent, bankAngle)
  _flightQuat.premultiply(_bankQuat).normalize()

  // Hero poised quaternion (at p = 0) & Closing serene glide quaternion (at p = 1)
  _tmpEuler.set(refHero.phoenixRot[0], refHero.phoenixRot[1], refHero.phoenixRot[2], 'XYZ')
  _heroQuat.setFromEuler(_tmpEuler)

  _tmpEuler.set(-0.08, 0.24, -0.04, 'XYZ')
  _closingQuat.setFromEuler(_tmpEuler)

  const launchBlend = smoothstep(0.068, 0.125, p)
  const closingBlend = smoothstep(0.945, 0.992, p)

  _finalQuat.copy(_heroQuat).slerp(_flightQuat, launchBlend)
  if (closingBlend > 0.001) {
    _finalQuat.slerp(_closingQuat, closingBlend)
  }
  _finalQuat.normalize()

  // 3. Steady, cinematic chase camera rig (zero zoom surge or aggressive rush)
  // Smoothly transitions from exact canonical Hero camera during particle formation [0..0.085]
  // into a spacious trailing vista once the Phoenix is formed and flying forward.
  const chaseWeight = smoothstep(0.068, 0.135, p) * (1.0 - smoothstep(0.955, 0.998, p) * 0.55)
  const stageCompositionWeight = bandWeight(p, 0.095, 0.145, 0.90, 0.955)
  const trailDist = 7.45 + (isPortrait ? 0.95 * stageCompositionWeight : 0.0)
  const camLateralOffset = -turnCurvature * (calmMode ? 0.25 : 0.65)
  const camHeightOffset = 0.78 - climbSlope * 0.45

  const heroCamX = _pPos.x + (refHero.cameraPos[0] - refHero.phoenixPos[0])
  const heroCamY = _pPos.y + (refHero.cameraPos[1] - refHero.phoenixPos[1])
  const heroCamZ = _pPos.z + (refHero.cameraPos[2] - refHero.phoenixPos[2])

  const chaseCamX = _pPos.x - _tangent.x * trailDist + _right.x * camLateralOffset
  const chaseCamY = _pPos.y - _tangent.y * trailDist + camHeightOffset
  const chaseCamZ = _pPos.z - _tangent.z * trailDist + _right.z * camLateralOffset

  _refCamPos.set(
    THREE.MathUtils.lerp(heroCamX, chaseCamX, chaseWeight),
    THREE.MathUtils.lerp(heroCamY, chaseCamY, chaseWeight),
    THREE.MathUtils.lerp(heroCamZ, chaseCamZ, chaseWeight)
  )

  const heroLookX = _pPos.x + (refHero.cameraLookAt[0] - refHero.phoenixPos[0])
  const heroLookY = _pPos.y + (refHero.cameraLookAt[1] - refHero.phoenixPos[1])
  const heroLookZ = _pPos.z + (refHero.cameraLookAt[2] - refHero.phoenixPos[2])

  // Gentle left offset on desktop keeps the bottom-left reading dock clear without obscuring
  // flanking monuments along either side of the valley.
  const deskShiftLeft = isPortrait ? 0.0 : 1.05 * stageCompositionWeight
  const mobShiftDown = isPortrait ? -0.55 * stageCompositionWeight : 0.0
  const leadDist = 6.2
  const chaseLookX = _pPos.x + _tangent.x * leadDist + _right.x * deskShiftLeft
  const chaseLookY = _pPos.y + _tangent.y * leadDist + 0.16 + mobShiftDown
  const chaseLookZ = _pPos.z + _tangent.z * leadDist + _right.z * deskShiftLeft

  _refLookPos.set(
    THREE.MathUtils.lerp(heroLookX, chaseLookX, chaseWeight),
    THREE.MathUtils.lerp(heroLookY, chaseLookY, chaseWeight),
    THREE.MathUtils.lerp(heroLookZ, chaseLookZ, chaseWeight)
  )

  const speedNorm =
    p <= 0.068
      ? 0.0
      : THREE.MathUtils.clamp(
          launchBlend * (0.58 + Math.abs(turnCurvature) * 0.25 + envWeights.legacy * 0.18) * (1.0 - closingBlend * 0.65),
          0.0,
          1.0
        )

  // Steady cinematic FOV without speed-triggered zoom pumping
  const refFov = THREE.MathUtils.lerp(refHero.cameraFov, 44.5, chaseWeight)
  const refScale = THREE.MathUtils.lerp(refHero.phoenixScale, 0.88, chaseWeight)

  const framed = computeProjectionInvariantCameraFrame(
    [_pPos.x, _pPos.y, _pPos.z],
    [_refCamPos.x, _refCamPos.y, _refCamPos.z],
    [_refLookPos.x, _refLookPos.y, _refLookPos.z],
    refFov,
    refScale,
    safeAspect,
    p < 0.05 || p > 0.94 ? refHero.minHalfWidth : undefined
  )

  const cameraRoll = calmMode
    ? 0
    : THREE.MathUtils.clamp(
        -turnCurvature * 0.09 * chaseWeight * (isPortrait ? 0.4 : 1.0),
        -0.055,
        0.055
      )

  // 4. Wing choreography
  let wingClip: 'Glide' | 'Call' | 'Fly' = 'Glide'
  let wingSpeedScale = 0.95
  if (p < 0.03) {
    wingClip = 'Glide'
    wingSpeedScale = 0.85
  } else if (p < 0.1) {
    wingClip = 'Call'
    wingSpeedScale = 1.02
  } else if (p < 0.93) {
    wingClip = Math.abs(turnCurvature) > 0.08 || climbSlope > 0.04 ? 'Fly' : 'Glide'
    wingSpeedScale = 0.92 + speedNorm * 0.3
  } else {
    wingClip = 'Glide'
    wingSpeedScale = 0.86
  }

  // 5. Station UI visibility envelope (bright around focus window, readable throughout)
  const distToFocus = Math.abs(p - station.focusProgress)
  const stationVisibility = clamp01(1.0 - smoothstep(0.042, 0.09, distToFocus))

  // 6. Atmosphere & lighting levels
  const portalVeil =
    p > 0.915 && p < 0.975
      ? smoothstep(0.915, 0.946, p) * (1.0 - smoothstep(0.948, 0.975, p)) * 0.42
      : 0.0

  return {
    progress: p,
    splineT,
    station,
    stationVisibility,
    phoenixPos: [_pPos.x, _pPos.y, _pPos.z],
    phoenixQuat: [_finalQuat.x, _finalQuat.y, _finalQuat.z, _finalQuat.w],
    phoenixScale: framed.phoenixScale,
    forwardTangent: [_tangent.x, _tangent.y, _tangent.z],
    turnCurvature,
    climbSlope,
    bankAngle,
    speedNorm,
    cameraPos: framed.cameraPos,
    cameraLookAt: framed.cameraLookAt,
    cameraFov: framed.cameraFov,
    cameraRoll,
    wingClip,
    wingSpeedScale,
    emberIntensity: THREE.MathUtils.lerp(hero.emberIntensity, 0.88 + envWeights.events * 0.25 + envWeights.closing * 0.25, chaseWeight),
    universeBrightness: 0.96 + envWeights.events * 0.14 + envWeights.closing * 0.2,
    solarIntensity: 0.52 + envWeights.home * 0.14 + envWeights.closing * 0.42,
    planetOffsetY: THREE.MathUtils.lerp(hero.planetOffsetY, -1.25, chaseWeight),
    planetIntensity: THREE.MathUtils.lerp(hero.planetIntensity, 0.38 + envWeights.closing * 0.36, chaseWeight),
    portalVeil,
    cursorSecondaryWeight: viewportTier === 'mobile' || calmMode ? 0.0 : 0.08,
    envWeights,
  }
}

export function getUniverseSplinePoint(progress: number, target = new THREE.Vector3()): THREE.Vector3 {
  return UNIVERSE_PHOENIX_SPLINE.getPoint(mapUniverseProgressToSplineT(progress), target)
}

export function getUniverseSplineTangent(
  progress: number,
  target = new THREE.Vector3()
): THREE.Vector3 {
  return UNIVERSE_PHOENIX_SPLINE.getTangent(mapUniverseProgressToSplineT(progress), target).normalize()
}
