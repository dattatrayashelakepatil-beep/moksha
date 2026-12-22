import * as THREE from 'three'
import type { SceneComposition, SceneId, ViewportTier } from './types'

export function resolveViewportTier(width: number, height: number): ViewportTier {
  if (width < 768) return 'mobile'
  const aspect = width / Math.max(height, 1)
  if (width < 1100 || aspect < 1.12) return 'tablet'
  return 'desktop'
}

/**
 * Actual 3D bounding-box envelope of the normalized Phoenix GLB (`phoenix_v2.glb`)
 * in world space at `phoenixScale = 1.0`.
 * Used to calculate responsive camera distance, FOV, and look-target directly from
 * the live viewport aspect ratio (`width / height`) so the Phoenix occupies the exact
 * same relative screen position across desktop, tablet, and mobile without wing clipping.
 */
export const PHOENIX_3D_BOUNDS = {
  /** Half-wingspan from chest spine to wingtip in world units at scale 1.0 */
  wingspanHalfWidth: 2.05,
  /** Half-height from lower tail streamer to imperial crown crest in world units at scale 1.0 */
  verticalHalfHeight: 1.15,
  /** Offset from `phoenixPos` root pivot to the Phoenix's visual center of mass */
  visualCenterOffset: [0.0, 0.06, 0.0] as const,
  /** Reference laptop/desktop aspect ratio (1440x900 = 1.60) */
  referenceAspect: 1.6,
} as const

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0
  if (Math.abs(denom) < 1e-6) return x >= edge1 ? 1 : 0
  const t = clamp01((x - edge0) / denom)
  return t * t * (3 - 2 * t)
}

const _cm = new THREE.Vector3()
const _cRef = new THREE.Vector3()
const _lRef = new THREE.Vector3()
const _fwd = new THREE.Vector3()
const _right = new THREE.Vector3()
const _up = new THREE.Vector3()
const _rel = new THREE.Vector3()
const _worldUp = new THREE.Vector3(0, 1, 0)

export interface ResponsiveCameraFrameResult {
  cameraPos: [number, number, number]
  cameraLookAt: [number, number, number]
  cameraFov: number
  phoenixScale: number
}

/**
 * Exact 3D Orthonormal Camera-Basis Projection-Invariant Framing.
 *
 * Given a reference 3D Phoenix position, reference camera position, reference look-target,
 * reference FOV, and reference Phoenix scale (defined at `PHOENIX_3D_BOUNDS.referenceAspect = 1.60`),
 * computes the responsive camera position, look-target, FOV, and scale for any viewport aspect ratio
 * such that:
 * 1. The camera's 3D view orientation `(right, up, forward)` is preserved identically.
 * 2. The Phoenix's visual center of mass projects to the EXACT same normalized device coordinates
 *    `(ndcX, ndcY)` to machine precision (< 1e-6) across all aspect ratios.
 * 3. The camera distance along the view axis is automatically expanded as needed so the Phoenix's
 *    full 3D bounding box (`wingspanHalfWidth` and `verticalHalfHeight`) never clips.
 */
export function computeProjectionInvariantCameraFrame(
  phoenixPos: readonly [number, number, number],
  refCameraPos: readonly [number, number, number],
  refCameraLookAt: readonly [number, number, number],
  refCameraFov: number,
  refPhoenixScale: number,
  viewportAspect: number,
  minHalfWidthOverride?: number
): ResponsiveCameraFrameResult {
  const safeAspect = Math.max(
    0.32,
    Math.min(3.5, Number.isFinite(viewportAspect) && viewportAspect > 0 ? viewportAspect : 1.6)
  )
  const refAspect = PHOENIX_3D_BOUNDS.referenceAspect

  // Continuous portrait tightness factor: 0 on desktop (>= 1.25) -> 1 on narrow 0.44 portrait phones
  const portraitTight = safeAspect < 1.25 ? smoothstep(1.25, 0.44, safeAspect) : 0

  const cameraFov = refCameraFov + portraitTight * 5.5
  const phoenixScale = refPhoenixScale * (1.0 - portraitTight * 0.14)

  const tanHalfRef = Math.tan(THREE.MathUtils.degToRad(refCameraFov * 0.5))
  const tanHalfCur = Math.tan(THREE.MathUtils.degToRad(cameraFov * 0.5))

  _cm.set(
    phoenixPos[0] + PHOENIX_3D_BOUNDS.visualCenterOffset[0],
    phoenixPos[1] + PHOENIX_3D_BOUNDS.visualCenterOffset[1],
    phoenixPos[2] + PHOENIX_3D_BOUNDS.visualCenterOffset[2]
  )
  _cRef.set(refCameraPos[0], refCameraPos[1], refCameraPos[2])
  _lRef.set(refCameraLookAt[0], refCameraLookAt[1], refCameraLookAt[2])

  _fwd.subVectors(_lRef, _cRef)
  const lookDistRef = Math.max(0.5, _fwd.length())
  _fwd.divideScalar(lookDistRef)

  _right.crossVectors(_fwd, _worldUp)
  if (_right.lengthSq() < 1e-6) {
    _right.set(1, 0, 0)
  } else {
    _right.normalize()
  }
  _up.crossVectors(_right, _fwd).normalize()

  // Vector from reference camera to Phoenix visual center of mass in orthonormal camera basis
  _rel.subVectors(_cm, _cRef)
  const xRef = _rel.dot(_right)
  const yRef = _rel.dot(_up)
  const zRef = Math.max(1.8, _rel.dot(_fwd))

  // Exact reference normalized device coordinates (ndcX, ndcY)
  const uRef = xRef / Math.max(zRef * tanHalfRef * refAspect, 1e-5)
  const vRef = yRef / Math.max(zRef * tanHalfRef, 1e-5)

  // Required half-width and half-height from Phoenix 3D bounding box so wings/head/tail never clip
  const reqHalfW = Math.max(
    PHOENIX_3D_BOUNDS.wingspanHalfWidth * phoenixScale * 1.15,
    (minHalfWidthOverride ?? 0) * (1.0 - portraitTight * 0.14)
  )
  const reqHalfH = PHOENIX_3D_BOUNDS.verticalHalfHeight * phoenixScale * 1.22

  const horizMargin = Math.max(0.28, 1.0 - Math.min(0.65, Math.abs(uRef)))
  const vertMargin = Math.max(0.28, 1.0 - Math.min(0.65, Math.abs(vRef)))

  const zForWidth = reqHalfW / Math.max(tanHalfCur * safeAspect * horizMargin, 1e-4)
  const zForHeight = reqHalfH / Math.max(tanHalfCur * vertMargin, 1e-4)
  const zCur = Math.max(zRef, zForWidth, zForHeight)

  // Camera-space coordinates at aspect `safeAspect` that project to identically (uRef, vRef)
  const xCur = uRef * zCur * tanHalfCur * safeAspect
  const yCur = vRef * zCur * tanHalfCur

  // Reconstruct world-space camera position: C_cur = P_cm - xCur*right - yCur*up - zCur*fwd
  const camX = _cm.x - xCur * _right.x - yCur * _up.x - zCur * _fwd.x
  const camY = _cm.y - xCur * _right.y - yCur * _up.y - zCur * _fwd.y
  const camZ = _cm.z - xCur * _right.z - yCur * _up.z - zCur * _fwd.z

  const lookDistCur = lookDistRef * (zCur / zRef)
  const lookX = camX + _fwd.x * lookDistCur
  const lookY = camY + _fwd.y * lookDistCur
  const lookZ = camZ + _fwd.z * lookDistCur

  return {
    cameraPos: [camX, camY, camZ],
    cameraLookAt: [lookX, lookY, lookZ],
    cameraFov,
    phoenixScale,
  }
}

/**
 * Single shared canonical 3D Phoenix positioning system across all chapters.
 * Every device (desktop, laptop, tablet, mobile) shares the same canonical `phoenixPos`
 * and `phoenixRot`; responsive adaptation is achieved through projection-invariant
 * aspect-ratio and 3D bounding-box camera framing (`computeResponsivePhoenixCameraFraming`).
 */
export const CANONICAL_COMPOSITIONS: Record<SceneId, SceneComposition> = {
  hero: {
    // Centered in the upper sky gracefully below navbar and above MOKSHA X heading
    phoenixPos: [0.0, 0.75, -0.15],
    phoenixRot: [-0.08, 0.34, -0.06],
    phoenixScale: 0.88,
    cameraPos: [0.0, 0.08, 6.65],
    cameraLookAt: [0.0, 0.08, 0.0],
    cameraFov: 42,
    wingBeatAmp: 0.68,
    wingBeatSpeed: 2.1,
    wingSpread: 1.02,
    dissolve: 0.0,
    universeBrightness: 1.0,
    solarIntensity: 0.64,
    planetOffsetY: -0.9,
    planetIntensity: 0.78,
    emberIntensity: 0.68,
    emberGather: 0.12,
    minHalfWidth: 2.28,
  },
  universe: {
    phoenixPos: [1.45, 0.28, -0.45],
    phoenixRot: [-0.06, -0.62, 0.12],
    phoenixScale: 0.86,
    cameraPos: [-0.15, 0.1, 6.75],
    cameraLookAt: [0, 0.05, 0],
    cameraFov: 42,
    wingBeatAmp: 0.28,
    wingBeatSpeed: 1.35,
    wingSpread: 0.95,
    dissolve: 1.0,
    universeBrightness: 0.92,
    solarIntensity: 0.34,
    planetOffsetY: -1.18,
    planetIntensity: 0.45,
    emberIntensity: 0.42,
    emberGather: 0.0,
  },
  arenas: {
    phoenixPos: [0, 0.2, -1.0],
    phoenixRot: [-0.04, 0.36, -0.06],
    phoenixScale: 0.84,
    cameraPos: [0.1, 0.02, 6.8],
    cameraLookAt: [0, 0, 0],
    cameraFov: 42,
    wingBeatAmp: 0.22,
    wingBeatSpeed: 1.2,
    wingSpread: 0.92,
    dissolve: 1.0,
    universeBrightness: 0.88,
    solarIntensity: 0.28,
    planetOffsetY: -1.32,
    planetIntensity: 0.3,
    emberIntensity: 0.32,
    emberGather: 0.0,
  },
  guests: {
    phoenixPos: [0, 0.2, -1.0],
    phoenixRot: [-0.04, -0.34, 0.06],
    phoenixScale: 0.84,
    cameraPos: [-0.1, 0.02, 6.8],
    cameraLookAt: [0, 0, 0],
    cameraFov: 42,
    wingBeatAmp: 0.2,
    wingBeatSpeed: 1.2,
    wingSpread: 0.9,
    dissolve: 1.0,
    universeBrightness: 0.9,
    solarIntensity: 0.32,
    planetOffsetY: -1.38,
    planetIntensity: 0.26,
    emberIntensity: 0.34,
    emberGather: 0.0,
  },
  partners: {
    phoenixPos: [0, 0.15, -1.0],
    phoenixRot: [-0.04, 0.28, -0.04],
    phoenixScale: 0.84,
    cameraPos: [0, 0, 6.8],
    cameraLookAt: [0, 0, 0],
    cameraFov: 42,
    wingBeatAmp: 0.2,
    wingBeatSpeed: 1.15,
    wingSpread: 0.88,
    dissolve: 1.0,
    universeBrightness: 0.86,
    solarIntensity: 0.24,
    planetOffsetY: -1.4,
    planetIntensity: 0.24,
    emberIntensity: 0.26,
    emberGather: 0.0,
  },
  legacy: {
    phoenixPos: [0, 0.05, -0.75],
    phoenixRot: [-0.06, 0.32, -0.06],
    phoenixScale: 0.88,
    cameraPos: [0, 0, 6.7],
    cameraLookAt: [0, 0, 0],
    cameraFov: 42,
    wingBeatAmp: 0.25,
    wingBeatSpeed: 1.3,
    wingSpread: 0.82,
    dissolve: 1.0,
    universeBrightness: 0.94,
    solarIntensity: 0.42,
    planetOffsetY: -1.24,
    planetIntensity: 0.38,
    emberIntensity: 0.56,
    emberGather: 0.32,
  },
  rebirth: {
    // Dramatic ascending three-quarter soaring pose for the climax
    phoenixPos: [0.0, -0.1, 0.05],
    phoenixRot: [-0.12, 0.34, -0.08],
    phoenixScale: 0.94,
    cameraPos: [0.0, 0.0, 6.1],
    cameraLookAt: [0.0, 0.0, 0.0],
    cameraFov: 43,
    wingBeatAmp: 0.68,
    wingBeatSpeed: 1.9,
    wingSpread: 1.14,
    dissolve: 0.0,
    universeBrightness: 1.18,
    solarIntensity: 0.96,
    planetOffsetY: -1.0,
    planetIntensity: 0.72,
    emberIntensity: 1.05,
    emberGather: 0.72,
    minHalfWidth: 2.34,
  },
  chairman: {
    phoenixPos: [1.9, 0.2, -1.2],
    phoenixRot: [-0.05, -0.64, 0.08],
    phoenixScale: 0.74,
    cameraPos: [0, 0, 6.6],
    cameraLookAt: [0, 0, 0],
    cameraFov: 42,
    wingBeatAmp: 0.22,
    wingBeatSpeed: 1.15,
    wingSpread: 0.9,
    dissolve: 0.92,
    universeBrightness: 0.9,
    solarIntensity: 0.32,
    planetOffsetY: -0.96,
    planetIntensity: 0.65,
    emberIntensity: 0.3,
    emberGather: 0.0,
  },
  excited: {
    // Heroic banking glide above the final invitation headline
    phoenixPos: [0.0, 0.88, -0.5],
    phoenixRot: [-0.08, -0.38, 0.08],
    phoenixScale: 0.84,
    cameraPos: [0.0, 0.08, 6.5],
    cameraLookAt: [0.0, 0.08, 0.0],
    cameraFov: 42,
    wingBeatAmp: 0.36,
    wingBeatSpeed: 1.35,
    wingSpread: 1.06,
    dissolve: 0.0,
    universeBrightness: 1.05,
    solarIntensity: 0.75,
    planetOffsetY: -0.92,
    planetIntensity: 0.74,
    emberIntensity: 0.68,
    emberGather: 0.14,
    minHalfWidth: 2.24,
  },
  footer: {
    phoenixPos: [0, 0.05, -1.5],
    phoenixRot: [0, 0.25, 0],
    phoenixScale: 0.78,
    cameraPos: [0, 0, 6.8],
    cameraLookAt: [0, 0, 0],
    cameraFov: 42,
    wingBeatAmp: 0.2,
    wingBeatSpeed: 1.0,
    wingSpread: 0.8,
    dissolve: 1.0,
    universeBrightness: 0.84,
    solarIntensity: 0.26,
    planetOffsetY: -0.88,
    planetIntensity: 0.74,
    emberIntensity: 0.32,
    emberGather: 0.0,
  },
}

/**
 * Projection-Invariant Aspect-Ratio & 3D Bounding-Box Camera Framing.
 *
 * Given a canonical `SceneComposition` (designed at `PHOENIX_3D_BOUNDS.referenceAspect = 1.60`)
 * and any live viewport aspect ratio (`width / height`), calculates:
 *  - Camera FOV (`cameraFov`)
 *  - Subtle scale refinement (`phoenixScale`) only on narrow portrait viewports
 *  - Minimum camera distance required by the Phoenix's 3D bounding box (`PHOENIX_3D_BOUNDS`)
 *    so the full wingspan, head crest, and tail streamers never clip
 *  - Reconstructed `cameraLookAt` and `cameraPos` so the Phoenix's visual center of mass
 *    projects to the EXACT same normalized screen coordinates `(screenX, screenY)` on
 *    mobile (320px–430px), tablet (portrait & landscape), laptop, and large desktop.
 */
export function computeResponsivePhoenixCameraFraming(
  baseComp: SceneComposition,
  viewportAspect: number
): SceneComposition {
  const framed = computeProjectionInvariantCameraFrame(
    baseComp.phoenixPos,
    baseComp.cameraPos,
    baseComp.cameraLookAt,
    baseComp.cameraFov,
    baseComp.phoenixScale,
    viewportAspect,
    baseComp.minHalfWidth
  )

  return {
    ...baseComp,
    phoenixPos: [baseComp.phoenixPos[0], baseComp.phoenixPos[1], baseComp.phoenixPos[2]],
    phoenixRot: [baseComp.phoenixRot[0], baseComp.phoenixRot[1], baseComp.phoenixRot[2]],
    phoenixScale: framed.phoenixScale,
    cameraPos: framed.cameraPos,
    cameraLookAt: framed.cameraLookAt,
    cameraFov: framed.cameraFov,
    // Clear minHalfWidth after applying bounding-box framing so downstream callers don't double-push Z
    minHalfWidth: undefined,
  }
}

function buildTierCompositions(defaultAspect: number): Record<SceneId, SceneComposition> {
  const scenes: SceneId[] = [
    'hero',
    'universe',
    'arenas',
    'guests',
    'partners',
    'legacy',
    'rebirth',
    'chairman',
    'excited',
    'footer',
  ]
  const out = {} as Record<SceneId, SceneComposition>
  for (const scene of scenes) {
    out[scene] = computeResponsivePhoenixCameraFraming(CANONICAL_COMPOSITIONS[scene], defaultAspect)
  }
  return out
}

export const DESKTOP_COMPOSITIONS: Record<SceneId, SceneComposition> = buildTierCompositions(1.6)
export const TABLET_COMPOSITIONS: Record<SceneId, SceneComposition> = buildTierCompositions(0.78)
export const MOBILE_COMPOSITIONS: Record<SceneId, SceneComposition> = buildTierCompositions(0.48)

export function getComposition(
  scene: SceneId,
  tierOrMobile: ViewportTier | boolean,
  viewportAspect?: number
): SceneComposition {
  const safeScene: SceneId = scene in CANONICAL_COMPOSITIONS ? scene : 'universe'
  if (typeof viewportAspect === 'number' && Number.isFinite(viewportAspect) && viewportAspect > 0) {
    return computeResponsivePhoenixCameraFraming(CANONICAL_COMPOSITIONS[safeScene], viewportAspect)
  }
  const tier: ViewportTier =
    typeof tierOrMobile === 'boolean' ? (tierOrMobile ? 'mobile' : 'desktop') : tierOrMobile
  if (tier === 'mobile') return MOBILE_COMPOSITIONS[safeScene]
  if (tier === 'tablet') return TABLET_COMPOSITIONS[safeScene]
  return DESKTOP_COMPOSITIONS[safeScene]
}
