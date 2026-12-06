import * as THREE from 'three'
import {
  CULTURAL_ARENAS,
  DEFAULT_FESTIVAL_DATA,
  VERIFIED_AND_ARCHIVE_GUESTS,
  type GuestProfile,
} from '../config/festivalData'
import type { ViewportTier } from './types'

export type FlightChapterId =
  | 'awakening'
  | 'flight'
  | 'universe'
  | 'ascension'
  | 'passage'
  | 'descent'
  | 'reveal'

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
    id: 'awakening',
    index: 0,
    roman: 'I',
    label: 'The Awakening',
    subtitle: 'Midnight Forest · First Flame',
    start: 0.0,
    end: 0.14,
  },
  {
    id: 'flight',
    index: 1,
    roman: 'II',
    label: 'The Ember Corridor',
    subtitle: 'Into the Living Sky',
    start: 0.14,
    end: 0.27,
  },
  {
    id: 'universe',
    index: 2,
    roman: 'III',
    label: 'Festival Universe',
    subtitle: 'Artists, Stages & Ashes of Rebirth',
    start: 0.27,
    end: 0.58,
  },
  {
    id: 'ascension',
    index: 3,
    roman: 'IV',
    label: 'Vertical Ascension',
    subtitle: 'Monoliths of the Tenth Flame',
    start: 0.58,
    end: 0.70,
  },
  {
    id: 'passage',
    index: 4,
    roman: 'V',
    label: 'Spatial Passage',
    subtitle: 'Beyond the Meridian',
    start: 0.70,
    end: 0.80,
  },
  {
    id: 'descent',
    index: 5,
    roman: 'VI',
    label: 'The Descent',
    subtitle: 'Through Falling Ash & Rising Gold',
    start: 0.80,
    end: 0.90,
  },
  {
    id: 'reveal',
    index: 6,
    roman: 'VII',
    label: 'The Final Expanse',
    subtitle: 'MOKSHA X · NIT Agartala',
    start: 0.90,
    end: 1.0,
  },
] as const

export interface RealmWeights {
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
  phoenixPos: [number, number, number]
  phoenixQuat: [number, number, number, number]
  phoenixScale: number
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

export type SpatialCardKind = 'performer' | 'highlight' | 'arenas'

export interface SpatialFestivalCard {
  id: string
  kind: SpatialCardKind
  /** Master timeline progress [0..1] when this card reaches ideal reading proximity */
  focusT: number
  /** Deliberate spatial lane: left or right flank of the Phoenix flight path */
  side: 'left' | 'right'
  /** World-space anchor coordinates computed directly off the flight spline */
  worldPos: [number, number, number]
  /** Interactive Ashfall volcanic-ash dispersion reveal enabled on performer cards */
  hasAshReveal: boolean
  category: string
  title: string
  subtitle: string
  scheduleLabel: string
  details: string
  photoUrl?: string
  hasLocalPhoto?: boolean
  statusBadge: string
  actionTargetId: string
  actionLabel: string
}

export interface ProjectedSpatialCard {
  id: string
  visible: boolean
  interactive: boolean
  /** Mount/run live Ashfall canvas only for nearby active performer cards */
  ashActive: boolean
  /** Normalized screen coordinates [0..1] */
  screenX: number
  screenY: number
  /** Pixel coordinates relative to viewport */
  pxX: number
  pxY: number
  scale: number
  opacity: number
  distance: number
  zIndex: number
  tiltDeg: number
}

// ============================================================================
// DETERMINISTIC 3D FLIGHT SPLINES (Phoenix Trajectory + Choreographed Camera)
// ============================================================================

const PHOENIX_WAYPOINTS: ReadonlyArray<readonly [number, number, number]> = [
  // 0 (0.000) - 2 (0.118): Ch 1 Awakening — Majestic foreground hover then forward takeoff
  [0.0, 0.12, 0.0],
  [0.15, 0.42, -4.8],
  [0.55, 1.0, -13.5],
  // 3 (0.176) - 4 (0.235): Ch 2 Ember Corridor — Sweeping wide corridor flight
  [-1.3, 1.55, -24.5],
  [1.35, 2.05, -36.5],
  // 5 (0.294) - 9 (0.529): Ch 3 & 4 Floating Festival Universe — S-arcs weaving between spatial cards
  [-1.85, 1.45, -49.5],
  [1.8, 2.35, -62.5],
  [-1.7, 1.55, -75.5],
  [1.55, 2.25, -88.5],
  [-1.35, 1.75, -101.0],
  // 10 (0.588) - 12 (0.706): Ch 5B Vertical Ascension — Sweeping upward climb past rotating feather monoliths
  [0.65, 2.1, -112.0],
  [2.5, 14.2, -120.5],
  [-1.2, 26.8, -127.5],
  // 13 (0.765) - 14 (0.824): Ch 5C Spatial Passage — High-altitude curved multidimensional corridor
  [4.3, 28.2, -144.0],
  [-2.4, 23.2, -160.0],
  // 15 (0.882): Ch 5D The Descent — Gliding downward through ash toward rising golden light
  [-0.5, 10.6, -173.5],
  // 16 (0.941) - 17 (1.000): Ch 6E The Final Expanse — Vast golden horizon pullback & majestic rise
  [0.0, 4.8, -184.5],
  [0.0, 7.2, -194.0],
]

const CAMERA_WAYPOINTS: ReadonlyArray<readonly [number, number, number]> = [
  // 0 (0.000) - 2 (0.118): Ch 1 Awakening
  [0.0, 0.14, 6.4],
  [-0.3, 0.3, 1.4],
  [-0.65, 0.8, -6.8],
  // 3 (0.176) - 4 (0.235): Ch 2 Ember Corridor
  [-0.55, 1.25, -17.6],
  [0.65, 1.65, -29.6],
  // 5 (0.294) - 9 (0.529): Ch 3 & 4 Floating Festival Universe
  [-0.95, 1.15, -42.4],
  [0.95, 1.9, -55.4],
  [-0.9, 1.25, -68.4],
  [0.8, 1.8, -81.4],
  [-0.7, 1.4, -93.8],
  // 10 (0.588) - 12 (0.706): Ch 5B Vertical Ascension
  [0.35, 1.6, -104.8],
  [1.1, 10.2, -113.0],
  [-0.5, 22.8, -120.2],
  // 13 (0.765) - 14 (0.824): Ch 5C Spatial Passage
  [2.4, 26.4, -136.5],
  [-1.2, 22.2, -152.6],
  // 15 (0.882): Ch 5D The Descent
  [-0.25, 12.6, -166.2],
  // 16 (0.941) - 17 (1.000): Ch 6E The Final Expanse
  [0.0, 4.7, -176.2],
  [0.0, 5.6, -182.8],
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
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 1e-5))
  return t * t * (3 - 2 * t)
}

function bandWeight(t: number, start: number, peakIn: number, peakOut: number, end: number): number {
  return smoothstep(start, peakIn, t) * (1 - smoothstep(peakOut, end, t))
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
    awakening: 1 - smoothstep(0.08, 0.2, p),
    emberCorridor: bandWeight(p, 0.1, 0.18, 0.54, 0.63),
    verticalAscension: bandWeight(p, 0.54, 0.61, 0.69, 0.75),
    spatialPassage: bandWeight(p, 0.67, 0.72, 0.79, 0.84),
    descent: bandWeight(p, 0.77, 0.82, 0.89, 0.94),
    finalExpanse: smoothstep(0.86, 0.95, p),
  }
}

// Reusable math scratch objects (purely internal to sampleFlightTimeline, zero per-frame allocations)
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
const _awakenQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.06, 0.44, -0.09, 'XYZ'))
const _finalQuat = new THREE.Quaternion()
const _revealQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.14, Math.PI - 0.24, 0.04, 'XYZ'))

/**
 * Pure, deterministic master timeline evaluator.
 * Calling sampleFlightTimeline(p) always returns the exact same spatial pose whether
 * scrolling forward or backward — zero drift, zero history dependency.
 */
export function sampleFlightTimeline(
  progress: number,
  viewportTier: ViewportTier = 'desktop'
): FlightSample {
  const p = clamp01(progress)
  const chapter = getFlightChapterAt(p)
  const realmWeights = getRealmWeightsAt(p)

  PHOENIX_SPLINE.getPoint(p, _pPos)
  CAMERA_SPLINE.getPoint(p, _cPos)
  PHOENIX_SPLINE.getTangent(p, _tangent).normalize()

  // Compute curvature for physically natural banking roll
  const eps = 0.015
  PHOENIX_SPLINE.getTangent(clamp01(p - eps), _tangentPrev).normalize()
  PHOENIX_SPLINE.getTangent(clamp01(p + eps), _tangentNext).normalize()
  const turnCurvature = _tangentNext.x - _tangentPrev.x

  // Build orthonormal flight frame for local +Z beak-forward Phoenix
  const upRef = Math.abs(_tangent.y) > 0.92 ? _altUp : _worldUp
  _right.crossVectors(upRef, _tangent).normalize()
  _trueUp.crossVectors(_tangent, _right).normalize()
  _basis.makeBasis(_right, _trueUp, _tangent)
  _flightQuat.setFromRotationMatrix(_basis)

  // Aerodynamic wing bank into horizontal curves (clamped to keep elegance & readability)
  const phoenixBankAngle = THREE.MathUtils.clamp(-turnCurvature * 1.35, -0.44, 0.44)
  _bankQuat.setFromAxisAngle(_tangent, phoenixBankAngle)
  _flightQuat.premultiply(_bankQuat).normalize()

  // Chapter 1 smooth turn from heroic 3/4 Awakening pose into spline flight
  const turnBlend = smoothstep(0.035, 0.165, p)
  _finalQuat.copy(_awakenQuat).slerp(_flightQuat, turnBlend)

  // Chapter 6 smooth noble glide angle toward the golden horizon
  const revealBlend = smoothstep(0.91, 1.0, p)
  if (revealBlend > 0.001) {
    _finalQuat.slerp(_revealQuat, revealBlend * 0.55)
  }

  // Camera LookAt leads slightly ahead of the Phoenix so the visitor feels pulled through space
  const leadDistance = THREE.MathUtils.lerp(0.0, 2.8, smoothstep(0.06, 0.18, p))
  _lookTarget.copy(_pPos).addScaledVector(_tangent, leadDistance)
  _lookTarget.y += 0.12 + realmWeights.verticalAscension * 0.65 - realmWeights.descent * 0.35

  // Responsive framing adjustment for tablet/mobile so Phoenix & cards never clip horizontally
  const tierZBack = viewportTier === 'mobile' ? 1.75 : viewportTier === 'tablet' ? 0.85 : 0.0
  const camX = _cPos.x
  const camY = _cPos.y + (viewportTier === 'mobile' ? 0.18 : 0.0)
  const camZ = _cPos.z + tierZBack

  // Subtle restrained camera FOV & banking during Spatial Passage & Vertical Ascension
  const baseFov = viewportTier === 'mobile' ? 50 : viewportTier === 'tablet' ? 46 : 43
  const passageFovBoost = realmWeights.spatialPassage * 7.5 + realmWeights.verticalAscension * 3.2
  const cameraFov = baseFov + passageFovBoost
  const cameraRoll = THREE.MathUtils.clamp(
    -turnCurvature * (0.14 + realmWeights.spatialPassage * 0.22),
    -0.14,
    0.14
  )

  // Phoenix scale & animation clip selection
  const phoenixScale =
    (viewportTier === 'mobile' ? 0.78 : viewportTier === 'tablet' ? 0.86 : 0.94) *
    (1.0 - realmWeights.finalExpanse * 0.08)

  let wingClip: 'Glide' | 'Call' | 'Fly' = 'Glide'
  let wingSpeedScale = 1.0
  if (p < 0.07) {
    wingClip = 'Glide'
    wingSpeedScale = 0.82
  } else if (p < 0.13) {
    wingClip = 'Call'
    wingSpeedScale = 1.05
  } else if (realmWeights.verticalAscension > 0.35 || realmWeights.spatialPassage > 0.35) {
    wingClip = 'Fly'
    wingSpeedScale = 1.18
  } else if (realmWeights.descent > 0.45) {
    wingClip = 'Glide'
    wingSpeedScale = 0.78
  } else if (realmWeights.finalExpanse > 0.5) {
    wingClip = 'Glide'
    wingSpeedScale = 0.92
  } else {
    wingClip = 'Fly'
    wingSpeedScale = 1.0
  }

  // Secondary cursor influence: bounded subtle steering during scroll journey (never fights spline!)
  const cursorSecondaryWeight =
    viewportTier === 'mobile'
      ? 0.0
      : realmWeights.awakening * 0.18 + (1 - realmWeights.awakening) * 0.11

  const emberIntensity =
    0.68 +
    realmWeights.emberCorridor * 0.35 +
    realmWeights.descent * 0.52 +
    realmWeights.finalExpanse * 0.22

  const universeBrightness =
    0.86 +
    realmWeights.awakening * 0.12 +
    realmWeights.verticalAscension * 0.14 +
    realmWeights.spatialPassage * 0.18 -
    realmWeights.descent * 0.14 +
    realmWeights.finalExpanse * 0.24

  const solarIntensity =
    0.42 +
    realmWeights.verticalAscension * 0.22 +
    realmWeights.spatialPassage * 0.28 +
    realmWeights.finalExpanse * 0.48

  return {
    progress: p,
    chapter,
    phoenixPos: [_pPos.x, _pPos.y, _pPos.z],
    phoenixQuat: [_finalQuat.x, _finalQuat.y, _finalQuat.z, _finalQuat.w],
    phoenixScale,
    cameraPos: [camX, camY, camZ],
    cameraLookAt: [_lookTarget.x, _lookTarget.y, _lookTarget.z],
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
  return PHOENIX_SPLINE.getPoint(clamp01(progress), target)
}

export function getCameraSplinePoint(progress: number, target = new THREE.Vector3()): THREE.Vector3 {
  return CAMERA_SPLINE.getPoint(clamp01(progress), target)
}

// ============================================================================
// REAL MOKSHA X WORLD-SPACE FLOATING FESTIVAL CARDS
// Uses strictly verified project data & local guest photos — zero invented names
// ============================================================================

function findGuestById(id: string): GuestProfile | undefined {
  return VERIFIED_AND_ARCHIVE_GUESTS.find((g) => g.id === id)
}

function buildSpatialAnchor(
  focusT: number,
  side: 'left' | 'right',
  lateralDist: number,
  yOffset: number,
  zAhead = 4.2
): [number, number, number] {
  const pt = PHOENIX_SPLINE.getPoint(clamp01(focusT), new THREE.Vector3())
  const tan = PHOENIX_SPLINE.getTangent(clamp01(focusT), new THREE.Vector3()).normalize()
  const right = new THREE.Vector3().crossVectors(_worldUp, tan).normalize()
  // Note: when flying along -Z, world right is +X; ensure side === 'right' maps cleanly to screen right!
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
  const nikhil = findGuestById('nikhil-dsouza')
  const vishal = findGuestById('vishal-dadlani')
  const sona = findGuestById('sona-mohapatra')
  const kumar = findGuestById('kumar-vishwas')
  const chetan = findGuestById('chetan-bhagat')

  const cards: SpatialFestivalCard[] = [
    {
      id: 'spatial-edition-x',
      kind: 'highlight',
      focusT: 0.215,
      side: 'right',
      worldPos: buildSpatialAnchor(0.215, 'right', 3.4, 0.35, 3.6),
      hasAshReveal: false,
      category: DEFAULT_FESTIVAL_DATA.edition.subtitle,
      title: `${DEFAULT_FESTIVAL_DATA.edition.title} · NIT Agartala`,
      subtitle: DEFAULT_FESTIVAL_DATA.edition.tagline,
      scheduleLabel: `${DEFAULT_FESTIVAL_DATA.dates.dayDisplay} · ${DEFAULT_FESTIVAL_DATA.dates.monthDisplay}`,
      details: DEFAULT_FESTIVAL_DATA.dates.note,
      statusBadge: 'OFFICIAL EDITION X',
      actionTargetId: 'universe',
      actionLabel: 'Explore the Decade',
    },
  ]

  if (nikhil) {
    cards.push({
      id: `spatial-${nikhil.id}`,
      kind: 'performer',
      focusT: 0.285,
      side: 'left',
      worldPos: buildSpatialAnchor(0.285, 'left', 3.45, 0.1, 3.6),
      hasAshReveal: true,
      category: 'PRO-NITE HEADLINER',
      title: nikhil.name,
      subtitle: nikhil.profession,
      scheduleLabel: `${nikhil.edition} · ${nikhil.eventAssociation}`,
      details: nikhil.description,
      photoUrl: nikhil.imageUrl,
      hasLocalPhoto: nikhil.hasLocalPhoto,
      statusBadge: nikhil.verifiedStatus === 'verified' ? 'VERIFIED ARCHIVE' : 'FESTIVAL ARCHIVE',
      actionTargetId: 'guests',
      actionLabel: 'View Guest Archive',
    })
  }

  if (vishal) {
    cards.push({
      id: `spatial-${vishal.id}`,
      kind: 'performer',
      focusT: 0.345,
      side: 'right',
      worldPos: buildSpatialAnchor(0.345, 'right', 3.55, 0.55, 3.6),
      hasAshReveal: true,
      category: 'STAR NIGHT LIVE',
      title: vishal.name,
      subtitle: vishal.profession,
      scheduleLabel: `${vishal.edition} · ${vishal.eventAssociation}`,
      details: vishal.description,
      photoUrl: vishal.imageUrl,
      hasLocalPhoto: vishal.hasLocalPhoto,
      statusBadge: vishal.verifiedStatus === 'verified' ? 'VERIFIED ARCHIVE' : 'FESTIVAL ARCHIVE',
      actionTargetId: 'guests',
      actionLabel: 'View Guest Archive',
    })
  }

  cards.push({
    id: 'spatial-cultural-arenas',
    kind: 'arenas',
    focusT: 0.405,
    side: 'left',
    worldPos: buildSpatialAnchor(0.405, 'left', 3.45, -0.25, 3.5),
    hasAshReveal: false,
    category: 'FESTIVAL PROGRAMME',
    title: `${CULTURAL_ARENAS.length} Cultural Arenas`,
    subtitle: 'Music · Dance · Fashion · Dramatics · Literary & Fine Arts',
    scheduleLabel: `${CULTURAL_ARENAS.length} Curated Stage Arenas`,
    details: CULTURAL_ARENAS.slice(0, 4)
      .map((a) => a.title)
      .join(' · '),
    statusBadge: 'MOKSHA X STAGES',
    actionTargetId: 'arenas',
    actionLabel: 'Explore Arenas',
  })

  if (sona) {
    cards.push({
      id: `spatial-${sona.id}`,
      kind: 'performer',
      focusT: 0.465,
      side: 'right',
      worldPos: buildSpatialAnchor(0.465, 'right', 3.5, 0.42, 3.5),
      hasAshReveal: true,
      category: 'VOCAL & STAGE PRO-NITE',
      title: sona.name,
      subtitle: sona.profession,
      scheduleLabel: `${sona.edition} · ${sona.eventAssociation}`,
      details: sona.description,
      photoUrl: sona.imageUrl,
      hasLocalPhoto: sona.hasLocalPhoto,
      statusBadge: sona.verifiedStatus === 'verified' ? 'VERIFIED ARCHIVE' : 'FESTIVAL ARCHIVE',
      actionTargetId: 'guests',
      actionLabel: 'View Guest Archive',
    })
  }

  if (kumar) {
    cards.push({
      id: `spatial-${kumar.id}`,
      kind: 'performer',
      focusT: 0.52,
      side: 'left',
      worldPos: buildSpatialAnchor(0.52, 'left', 3.45, 0.25, 3.4),
      hasAshReveal: true,
      category: 'LITERARY EVENING',
      title: kumar.name,
      subtitle: kumar.profession,
      scheduleLabel: `${kumar.edition} · ${kumar.eventAssociation}`,
      details: kumar.description,
      photoUrl: kumar.imageUrl,
      hasLocalPhoto: kumar.hasLocalPhoto,
      statusBadge: kumar.verifiedStatus === 'verified' ? 'VERIFIED ARCHIVE' : 'FESTIVAL ARCHIVE',
      actionTargetId: 'guests',
      actionLabel: 'View Guest Archive',
    })
  }

  if (chetan) {
    cards.push({
      id: `spatial-${chetan.id}`,
      kind: 'performer',
      focusT: 0.568,
      side: 'right',
      worldPos: buildSpatialAnchor(0.568, 'right', 3.45, 0.18, 3.3),
      hasAshReveal: true,
      category: 'KEYNOTE & YOUTH TALK',
      title: chetan.name,
      subtitle: chetan.profession,
      scheduleLabel: `${chetan.edition} · ${chetan.eventAssociation}`,
      details: chetan.description,
      photoUrl: chetan.imageUrl,
      hasLocalPhoto: chetan.hasLocalPhoto,
      statusBadge: chetan.verifiedStatus === 'verified' ? 'VERIFIED ARCHIVE' : 'FESTIVAL ARCHIVE',
      actionTargetId: 'guests',
      actionLabel: 'View Guest Archive',
    })
  }

  return cards
}

export const SPATIAL_FESTIVAL_CARDS: readonly SpatialFestivalCard[] = createSpatialFestivalCards()

const _projWorld = new THREE.Vector3()
const _camSpace = new THREE.Vector3()

/**
 * Projects world-space festival cards directly through the live Three.js PerspectiveCamera.
 * Zero React allocations in hot loops when reusing the output array.
 */
export function projectSpatialCardsToViewport(
  camera: THREE.PerspectiveCamera,
  journeyProgress: number,
  viewportWidth: number,
  viewportHeight: number,
  inJourneyZone: boolean,
  out: ProjectedSpatialCard[]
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
      scale: 0.5,
      opacity: 0,
      distance: 999,
      zIndex: 1,
      tiltDeg: 0,
    })
  }

  if (!inJourneyZone || viewportWidth < 1 || viewportHeight < 1) {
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

  let activeAshCount = 0
  const maxActiveAshCards = viewportWidth < 1024 ? 2 : 3

  // First pass: project all cards & compute proximity visibility
  for (let i = 0; i < count; i++) {
    const card = SPATIAL_FESTIVAL_CARDS[i]
    const slot = out[i]
    slot.id = card.id

    // Timeline window check avoids rendering distant/passed cards unnecessarily
    const deltaT = journeyProgress - card.focusT
    if (deltaT < -0.11 || deltaT > 0.085) {
      slot.visible = false
      slot.interactive = false
      slot.ashActive = false
      slot.opacity = 0
      slot.distance = 999
      continue
    }

    _projWorld.set(card.worldPos[0], card.worldPos[1], card.worldPos[2])
    _camSpace.copy(_projWorld).applyMatrix4(camera.matrixWorldInverse)

    // Camera looks down -Z in view space; distanceInFront > 0 means in front of camera
    const distanceInFront = -_camSpace.z
    if (distanceInFront < 2.1 || distanceInFront > 36.0) {
      slot.visible = false
      slot.interactive = false
      slot.ashActive = false
      slot.opacity = 0
      slot.distance = Math.abs(distanceInFront)
      continue
    }

    _projWorld.project(camera)
    const ndcX = _projWorld.x
    const ndcY = _projWorld.y

    // Soft frustum margin so cards glide cleanly off-screen without popping
    if (Math.abs(ndcX) > 1.38 || Math.abs(ndcY) > 1.32) {
      slot.visible = false
      slot.interactive = false
      slot.ashActive = false
      slot.opacity = 0
      slot.distance = distanceInFront
      continue
    }

    // Smooth distance-based approach & pass-by envelope (ascending smoothstep edges!)
    const farFade = 1 - smoothstep(15.5, 32.0, distanceInFront)
    const nearFade = smoothstep(2.2, 5.4, distanceInFront)
    const timeEnv =
      smoothstep(-0.105, -0.025, deltaT) * (1 - smoothstep(0.025, 0.08, deltaT))
    const opacity = clamp01(farFade * nearFade * timeEnv)

    // Perspective scale anchored to legible reading size (~1.0 at ~10.5 units)
    const rawScale = 10.6 / Math.max(distanceInFront, 5.2)
    const scale = THREE.MathUtils.clamp(rawScale, 0.48, 1.08)

    // Clamp screen anchor inside left/right lanes with clear margin from the right-edge chapter rail
    const rawScreenX = (ndcX + 1) * 0.5
    const rawScreenY = (1 - ndcY) * 0.5
    const safeMinX = card.side === 'left' ? 0.20 : 0.60
    const safeMaxX = card.side === 'left' ? 0.34 : 0.74
    const peakLock = smoothstep(0.45, 0.88, opacity)
    const screenX = THREE.MathUtils.lerp(
      rawScreenX,
      THREE.MathUtils.clamp(rawScreenX, safeMinX, safeMaxX),
      peakLock * 0.86
    )
    const screenY = THREE.MathUtils.lerp(
      rawScreenY,
      THREE.MathUtils.clamp(rawScreenY, 0.28, 0.72),
      peakLock * 0.72
    )

    slot.visible = opacity > 0.02
    slot.interactive = opacity > 0.36
    slot.screenX = screenX
    slot.screenY = screenY
    slot.pxX = screenX * viewportWidth
    slot.pxY = screenY * viewportHeight
    slot.scale = scale
    slot.opacity = opacity
    slot.distance = distanceInFront
    slot.zIndex = Math.max(5, Math.min(45, Math.round(50 - distanceInFront)))
    slot.tiltDeg = (card.side === 'left' ? 4.5 : -4.5) * (1 - peakLock * 0.6)

    // Cap simultaneous Ashfall canvases to keep memory & CPU silky smooth
    if (card.hasAshReveal && slot.interactive && activeAshCount < maxActiveAshCards) {
      slot.ashActive = true
      activeAshCount++
    } else {
      slot.ashActive = false
    }
  }

  return out
}
