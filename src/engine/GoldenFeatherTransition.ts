import * as THREE from 'three'
import type { QualityTier, ViewportTier } from './types'

export type FeatherPhaseId =
  | 'idle'
  | 'arrival'
  | 'rotation'
  | 'passage'
  | 'disintegration'
  | 'reveal'

export interface GoldenFeatherSample {
  progress: number
  active: boolean
  phase: FeatherPhaseId
  bridgeIndex: number
  /** Camera-relative 3D position of the feather center */
  localPos: [number, number, number]
  /** 3D Euler rotation [pitch, yaw, roll] in radians */
  rotation: [number, number, number]
  /** Normalized forward momentum direction vector */
  momentumDir: [number, number, number]
  scale: number
  opacity: number
  /** 0..1 tip-to-shaft disintegration progress (starts at 0 in Phase 1-3, ramps 0->1 in Phase 4-5) */
  disintegration: number
  /** 0..1 outer barb detachment progress (leads rachis disintegration) */
  barbDetachProgress: number
  /** 0..1 central rachis shaft dissolution progress (follows barb detachment) */
  rachisDissolveProgress: number
  /** 0..1 Phase 5 incoming section particle dispersal */
  sectionRevealDispersal: number
  /** 0..1 warm champagne-gold & burnt-orange rim light reflection intensity */
  lightCatchIntensity: number
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 1e-6))
  return t * t * (3 - 2 * t)
}

/**
 * Pure, deterministic 5-Phase Golden Feather choreography sampler.
 * Synchronizes directly with scroll progress (forward & reverse scrolling safe).
 *
 * Phase 1 (0.00 - 0.22): ARRIVAL — Feather glides smoothly into view along a curved trajectory.
 * Phase 2 (0.22 - 0.46): ROTATION — Slow 3D rotation catching warm orange & champagne-gold light.
 * Phase 3 (0.46 - 0.64): PASSAGE — Sweeps across the foreground bridging outgoing & incoming sections.
 * Phase 4 (0.64 - 0.88): DISINTEGRATION — Tip-to-shaft break-apart: individual barbs detach first,
 *                        followed by smaller particles from the central rachis structure.
 * Phase 5 (0.88 - 1.00): SECTION REVEAL — Particles disperse into the incoming section's environment.
 */
export function sampleGoldenFeatherTransition(
  rawProgress: number,
  bridgeIndex = 0,
  isMobile = false
): GoldenFeatherSample {
  const p = clamp01(rawProgress)
  const active = p > 0.005 && p < 0.995

  let phase: FeatherPhaseId = 'idle'
  if (active) {
    if (p < 0.22) phase = 'arrival'
    else if (p < 0.46) phase = 'rotation'
    else if (p < 0.64) phase = 'passage'
    else if (p < 0.88) phase = 'disintegration'
    else phase = 'reveal'
  }

  // Alternate entry direction subtly by bridgeIndex so each bridge feels natural
  const dirSign = bridgeIndex % 2 === 0 ? 1 : -1
  const spanX = isMobile ? 0.56 : 0.88
  const spanY = isMobile ? 0.30 : 0.38

  // Smooth S-curve glide trajectory across the centered camera foreground
  const u = smoothstep(0.0, 0.94, p)
  const curveArc = Math.sin(u * Math.PI)
  const x = dirSign * THREE.MathUtils.lerp(-spanX, spanX * 0.46, u)
  const y =
    THREE.MathUtils.lerp(spanY * 0.75, -spanY * 0.38, u) +
    Math.sin(u * Math.PI * 1.35) * (isMobile ? 0.11 : 0.16)
  // Feather approaches foreground during Phase 2-3 (Rotation & Passage), then drifts deeper in Phase 5
  const z =
    -2.75 +
    curveArc * (isMobile ? 0.38 : 0.52) -
    smoothstep(0.82, 1.0, p) * 0.42

  // Weightless 3D multi-axis rotation (Phase 2 emphasizes slow 3D rotation so barbs catch warm light)
  const rotProgress = smoothstep(0.04, 0.88, p)
  const pitch = 0.28 - rotProgress * 0.52 + Math.sin(p * Math.PI * 2.0) * 0.14
  const yaw = dirSign * (-0.55 + rotProgress * 1.25)
  const roll = dirSign * (-0.38 + rotProgress * 0.82) + Math.cos(p * Math.PI * 1.5) * 0.18

  // Momentum direction tangent for natural particle scattering in Phase 4-5
  const momX = dirSign * 0.84
  const momY = -0.34 + Math.cos(u * Math.PI) * 0.28
  const momZ = 0.18
  const momLen = Math.hypot(momX, momY, momZ) || 1

  // Phase 4-5: Tip-to-Shaft Disintegration
  // Barbs detach first (0.62 -> 0.86), followed by central rachis particles (0.70 -> 0.92)
  const disintegration = smoothstep(0.62, 0.91, p)
  const barbDetachProgress = smoothstep(0.62, 0.85, p)
  const rachisDissolveProgress = smoothstep(0.70, 0.92, p)
  const sectionRevealDispersal = smoothstep(0.86, 1.0, p)

  // Warm orange & champagne-gold light catch peaks during Phase 2 Rotation & Phase 3 Passage
  const lightCatchIntensity =
    smoothstep(0.12, 0.36, p) * (1 - smoothstep(0.76, 0.96, p)) * 0.92 +
    0.25 * Math.sin(smoothstep(0.20, 0.62, p) * Math.PI)

  const entryAlpha = smoothstep(0.01, 0.14, p)
  const exitAlpha = 1 - smoothstep(0.91, 0.998, p)
  const opacity = active ? entryAlpha * exitAlpha : 0
  const baseScale = isMobile ? 0.76 : 0.96

  return {
    progress: p,
    active,
    phase,
    bridgeIndex,
    localPos: [x, y, z],
    rotation: [pitch, yaw, roll],
    momentumDir: [momX / momLen, momY / momLen, momZ / momLen],
    scale: baseScale * (0.92 + 0.12 * curveArc),
    opacity,
    disintegration,
    barbDetachProgress,
    rachisDissolveProgress,
    sectionRevealDispersal,
    lightCatchIntensity,
  }
}

/**
 * Evaluates the curved 3D centerline of the Phoenix feather rachis (shaft)
 * for normalized parameter s in [0..1] (0 = quill calamus base, 1 = distal feather tip).
 */
function evaluateRachisPoint(s: number, target: THREE.Vector3): THREE.Vector3 {
  const length = 1.68
  const x = (s - 0.48) * length
  // Graceful natural avian arch along Y and subtle S-camber along Z
  const y = Math.sin(s * Math.PI * 0.92) * 0.14 - Math.pow(s, 2.1) * 0.08
  const z = Math.sin(s * Math.PI * 1.15) * 0.055
  return target.set(x, y, z)
}

export interface FeatherSurfaceOriginSample {
  /** 3D position in Golden Feather local pivot space */
  position: [number, number, number]
  /** Local barb/momentum tangent direction */
  tangent: [number, number, number]
  /** 0..1 tip-to-shaft disintegration order (0 = tip outer barbs first, 1 = basal rachis shaft last) */
  tipToShaftOrder: number
  /** 0..1 normalized position along rachis (0 = base, 1 = tip) */
  s: number
  /** 0..1 normalized distance along barb (0 = rachis, 1 = barb tip) */
  b: number
}

/**
 * Deterministically samples a 3D point on the Golden Feather's barbs or central rachis shaft
 * along with its tip-to-shaft disintegration order (`tipToShaftOrder` in [0..1]).
 * Used by `PhoenixParticleAssembly` so particles detach directly from the actual 3D feather
 * geometry from tip to shaft and flow continuously into the Phoenix formation.
 */
export function sampleFeatherSurfaceOrigin(
  index: number,
  totalCount: number
): FeatherSurfaceOriginSample {
  const safeTotal = Math.max(1, totalCount)
  const normIdx = index / safeTotal
  const h1 = Math.sin(index * 12.9898 + 1.23) * 43758.5453
  const r1 = h1 - Math.floor(h1)
  const h2 = Math.sin(index * 78.233 + 4.56) * 28471.3219
  const r2 = h2 - Math.floor(h2)
  const h3 = Math.sin(index * 39.416 + 9.12) * 19384.7143
  const r3 = h3 - Math.floor(h3)

  // 78% asymmetric barb particles, 22% central rachis shaft particles
  const isRachisParticle = index % 5 === 0
  const s = isRachisParticle ? 0.04 + r1 * 0.95 : 0.11 + (0.65 * r1 + 0.35 * normIdx) * 0.885
  const b = isRachisParticle ? r2 * 0.04 : 0.08 + Math.pow(r2, 0.78) * 0.92
  const vaneSign = r3 > 0.44 ? 1 : -1

  const p0 = new THREE.Vector3()
  evaluateRachisPoint(s, p0)

  const baseEnvelope = smoothstep(0.11, 0.30, s)
  const tipEnvelope = 1.0 - Math.pow(smoothstep(0.62, 1.0, s), 1.55)
  const silhouetteWidth = baseEnvelope * tipEnvelope
  const asymmetry = vaneSign > 0 ? 1.0 : 0.64
  const barbMaxLen = (0.04 + 0.245 * silhouetteWidth) * asymmetry
  const barbAngle = THREE.MathUtils.lerp(0.76, 0.42, s)
  const dist = b * barbMaxLen

  const cosA = Math.cos(barbAngle)
  const sinA = Math.sin(barbAngle) * vaneSign

  const px = p0.x + cosA * dist + Math.pow(b, 1.8) * 0.022
  const py = p0.y + sinA * dist
  const pz = p0.z + Math.sin(b * Math.PI * 0.85) * 0.018 - Math.pow(b, 2.0) * 0.014

  // Tip (s=1) and outer barbs (b=1) have lowest tipToShaftOrder (0.0 -> detach first);
  // Central rachis shaft (b~0) and quill base (s=0) have highest order (1.0 -> detach last).
  const tipToShaftOrder = clamp01(
    (1.0 - s) * 0.68 + (1.0 - b) * 0.24 + (isRachisParticle ? 0.12 : 0.0)
  )

  const tx = cosA * 0.72 + 0.28
  const ty = sinA * 0.65
  const tz = (r3 - 0.5) * 0.25
  const tLen = Math.hypot(tx, ty, tz) || 1

  return {
    position: [px, py, pz],
    tangent: [tx / tLen, ty / tLen, tz / tLen],
    tipToShaftOrder,
    s,
    b,
  }
}

export interface FeatherToPhoenixTimelineSample {
  /** Normalized overall transformation progress 0..1 */
  progress: number
  /** Whether the Golden Feather 3D mesh is still visible & disintegrating */
  featherActive: boolean
  /** Equivalent progress along the Golden Feather glide curve */
  featherTrajectoryProgress: number
  /** 0..1 overall feather disintegration */
  featherDisintegration: number
  /** 0..1 outer barb detachment from tip to shaft (leads rachis dissolution) */
  barbDetachProgress: number
  /** 0..1 central rachis shaft dissolution (follows barb detachment) */
  rachisDissolveProgress: number
  /** Opacity of the remaining un-detached feather geometry (never fades out before geometry erodes!) */
  featherMeshOpacity: number
  /** 0..1 warm champagne-gold & burnt-orange light catch intensity on the feather */
  lightCatchIntensity: number
  /** 0..1 particle flow progress from feather detachment to locked Phoenix anatomy */
  particleFlowProgress: number
  /** 0..1 particle stream visibility */
  particleVisibility: number
  /** 0..1 handoff from locked particles into the solid 3D Phoenix model */
  particleHandoff: number
  /** 1.0 (pure particles) -> 0.0 (fully defined 3D Phoenix model) */
  phoenixMeshDissolve: number
  /** 0..1 controlled golden rim light pulse during final Phoenix crystallization */
  goldenRimLight: number
}

/**
 * Pure, deterministic unified timeline for the seamless Feather-to-Phoenix transformation:
 * "THE FEATHER DOES NOT DISAPPEAR. IT BECOMES THE PHOENIX."
 *
 * Stage 1 (0.00 - 0.20): Golden Feather glides & rotates gently in 3D, catching warm orange & champagne-gold light.
 * Stage 2 (0.14 - 0.56): Tip-to-shaft geometric disintegration — individual barbs detach first (0.14..0.48),
 *                        followed by the central rachis shaft (0.24..0.56).
 * Stage 3 (0.14 - 0.86): Detached particles flow along curved vortex trajectories toward the Phoenix formation.
 * Stage 4 (0.26 - 0.90): Progressive Phoenix emergence:
 *                        (1) Silhouette emerges -> (2) Wings extend -> (3) Body takes shape ->
 *                        (4) Head, neck & tail become visible -> (5) 3D Phoenix model solidifies.
 */
export function computeFeatherToPhoenixTimeline(
  rawTransformationProgress: number
): FeatherToPhoenixTimelineSample {
  const u = clamp01(rawTransformationProgress)

  // Feather glides smoothly across the foreground from u=0.00 to u=0.60
  const featherTrajectoryProgress = THREE.MathUtils.lerp(0.08, 0.92, smoothstep(0.0, 0.62, u))
  const barbDetachProgress = smoothstep(0.12, 0.48, u)
  const rachisDissolveProgress = smoothstep(0.22, 0.56, u)
  const featherDisintegration = smoothstep(0.12, 0.56, u)

  // IMPORTANT: The feather never disappears via a premature opacity fade.
  // Opacity stays at 1.0 while the actual barb & rachis geometry erodes into particles from tip to shaft,
  // and only drops to 0 after rachisDissolveProgress reaches ~1.0 (u > 0.54).
  const entryAlpha = smoothstep(0.0, 0.03, u) || (u >= 0 ? 1.0 : 0.0)
  const postGeometryErosionFade = 1.0 - smoothstep(0.53, 0.60, u)
  const featherMeshOpacity = clamp01(entryAlpha * postGeometryErosionFade)
  const featherActive = u < 0.61 && featherMeshOpacity > 0.004

  const lightCatchIntensity =
    0.58 + 0.42 * Math.sin(smoothstep(0.0, 0.46, u) * Math.PI)

  // Particle transformation begins continuously the moment the feather tip starts disintegrating
  const particleFlowProgress = smoothstep(0.08, 0.86, u)
  const particleVisibility =
    smoothstep(0.05, 0.15, u) * (1.0 - smoothstep(0.89, 0.995, u))
  const particleHandoff = smoothstep(0.48, 0.93, u)

  // 3D Phoenix mesh solidifies seamlessly from inside the particle formation
  const phoenixMeshDissolve = 1.0 - smoothstep(0.44, 0.90, u)
  const goldenRimLight = Math.sin(smoothstep(0.42, 0.98, u) * Math.PI)

  return {
    progress: u,
    featherActive,
    featherTrajectoryProgress,
    featherDisintegration,
    barbDetachProgress,
    rachisDissolveProgress,
    featherMeshOpacity,
    lightCatchIntensity,
    particleFlowProgress,
    particleVisibility,
    particleHandoff,
    phoenixMeshDissolve,
    goldenRimLight,
  }
}

/**
 * Deterministic reverse transformation timeline for Hero exit -> Decade section:
 * "Phoenix disintegrates step-by-step -> glowing ember vortex -> Golden Feather."
 *
 * Stage 1 (0.00 - 0.56): Wingtips, tail, torso & crest disintegrate step-by-step into swirling embers (`uDissolveMode = 0.0`).
 * Stage 2 (0.08 - 0.72): Embers flow along curved vortex streams directly onto the Golden Feather geometry (`1.0 -> 0.0`).
 * Stage 3 (0.32 - 0.72): Feather crystallizes from the ember stream (central rachis first, then golden barbs outward).
 * Stage 4 (0.72 - 1.00): Converted Golden Feather glides smoothly onward before dispersing into The Decade.
 */
export function computePhoenixToFeatherTimeline(
  rawProgress: number
): FeatherToPhoenixTimelineSample {
  const u = clamp01(rawProgress)

  // Stage 1: Step-by-step burn disintegration (wingtips/tail -> body -> crest)
  const phoenixMeshDissolve = smoothstep(0.05, 0.56, u)

  // Stage 2: Ember particle stream flows from Phoenix (1.0) -> Golden Feather (0.0)
  const particleFlowProgress = 1.0 - smoothstep(0.10, 0.74, u)
  const particleVisibility =
    smoothstep(0.04, 0.14, u) * (1.0 - smoothstep(0.76, 0.96, u))
  // Keep surface embers alive once detached so they visibly convert into the Feather
  const particleHandoff = 1.0 - smoothstep(0.05, 0.24, u)

  // Stage 3: Feather crystallizes from ember vortex (central shaft first, barbs follow)
  const featherTrajectoryProgress = THREE.MathUtils.lerp(
    0.16,
    0.92,
    smoothstep(0.32, 0.98, u)
  )
  const rachisDissolveProgress = 1.0 - smoothstep(0.34, 0.54, u)
  const barbDetachProgress = 1.0 - smoothstep(0.42, 0.70, u)
  const featherDisintegration = 1.0 - smoothstep(0.34, 0.70, u)

  const enterFeatherAlpha = smoothstep(0.32, 0.42, u)
  const exitFeatherAlpha = 1.0 - smoothstep(0.88, 0.995, u)
  const featherMeshOpacity = clamp01(enterFeatherAlpha * exitFeatherAlpha)
  const featherActive = u > 0.31 && featherMeshOpacity > 0.004

  const lightCatchIntensity =
    0.52 + 0.48 * Math.sin(smoothstep(0.34, 0.92, u) * Math.PI)
  const goldenRimLight = Math.sin(smoothstep(0.05, 0.74, u) * Math.PI)

  return {
    progress: u,
    featherActive,
    featherTrajectoryProgress,
    featherDisintegration,
    barbDetachProgress,
    rachisDissolveProgress,
    featherMeshOpacity,
    lightCatchIntensity,
    particleFlowProgress,
    particleVisibility,
    particleHandoff,
    phoenixMeshDissolve,
    goldenRimLight,
  }
}

/**
 * Builds the detailed procedural 3D Phoenix Feather geometry:
 * 1. Curved central rachis (shaft) tapering from calamus base (s=0) to fine tip (s=1).
 * 2. Hundreds of individual asymmetric left & right feather barbs (vane) with natural
 *    barb angles (~38°-44° toward the tip), natural micro-splits, and a per-vertex
 *    `aDisintegrateOrder` attribute so barbs detach progressively from tip (s=1) to shaft (s=0).
 */
function buildDetailedPhoenixFeatherGeometry(isMobile: boolean): {
  featherGeo: THREE.BufferGeometry
  particleGeo: THREE.BufferGeometry
} {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const rachisCoords: number[] = [] // x = s (0..1 along shaft), y = b (0..1 from shaft to barb tip), z = vaneSign (-1 or +1)
  const indices: number[] = []

  const p0 = new THREE.Vector3()
  const p1 = new THREE.Vector3()
  const tangent = new THREE.Vector3()

  // 1. Central Rachis (Shaft) — 8-sided tapered curved 3D tube along s in [0..1]
  const rachisSegments = isMobile ? 44 : 64
  const radialSides = 6
  for (let i = 0; i <= rachisSegments; i++) {
    const s = i / rachisSegments
    evaluateRachisPoint(s, p0)
    evaluateRachisPoint(Math.min(1, s + 0.01), p1)
    tangent.subVectors(p1, p0).normalize()

    // Taper radius smoothly from quill base (0.018) to fine tip (0.0022)
    const radius = THREE.MathUtils.lerp(0.018, 0.0022, Math.pow(s, 0.78))
    for (let r = 0; r <= radialSides; r++) {
      const theta = (r / radialSides) * Math.PI * 2
      const ny = Math.cos(theta)
      const nz = Math.sin(theta) * 0.75 // slightly elliptical cross-section
      positions.push(p0.x, p0.y + ny * radius, p0.z + nz * radius)
      normals.push(0, ny, nz)
      uvs.push(s, 0.5)
      // b = 0.0 denotes central rachis shaft so barbs (b > 0) always detach before the shaft!
      rachisCoords.push(s, 0.0, 0.0)
    }
  }

  const ringStride = radialSides + 1
  for (let i = 0; i < rachisSegments; i++) {
    for (let r = 0; r < radialSides; r++) {
      const a = i * ringStride + r
      const b = a + ringStride
      const c = b + 1
      const d = a + 1
      indices.push(a, b, d, b, c, d)
    }
  }

  // 2. Fine Individual Asymmetric Feather Barbs (Left & Right Vanes)
  // Real flight feathers have natural asymmetry: narrower, stiffer leading vane & wider, flowing trailing vane
  const barbPairs = isMobile ? 68 : 108
  const barbLenSegments = 4

  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const vaneSign = sideIdx === 0 ? 1 : -1 // +1 upper/trailing vane (wider), -1 lower/leading vane (narrower)
    for (let bIdx = 0; bIdx < barbPairs; bIdx++) {
      // Barbs start above the bare quill calamus (s = 0.11 -> 0.995)
      const s = 0.11 + (bIdx / Math.max(1, barbPairs - 1)) * 0.885

      evaluateRachisPoint(s, p0)
      evaluateRachisPoint(Math.min(1, s + 0.01), p1)
      tangent.subVectors(p1, p0).normalize()

      // Elongated feather silhouette profile (graceful taper at base and tip, never leaf-shaped)
      const baseEnvelope = smoothstep(0.11, 0.30, s)
      const tipEnvelope = 1.0 - Math.pow(smoothstep(0.62, 1.0, s), 1.55)
      const silhouetteWidth = baseEnvelope * tipEnvelope

      // Natural asymmetry between upper/trailing vane (1.0) and lower/leading vane (0.64)
      const asymmetry = vaneSign > 0 ? 1.0 : 0.64
      // Subtle organic variation and natural micro-splits between barb groups
      const hash = Math.sin(bIdx * 12.9898 + sideIdx * 78.233) * 43758.5453
      const rand = hash - Math.floor(hash)
      const barbMaxLen = (0.04 + 0.245 * silhouetteWidth) * asymmetry * (0.93 + rand * 0.11)

      // Angle barbs forward toward the feather tip (~38° to 46°, steeper near the tip)
      const barbAngle = THREE.MathUtils.lerp(0.76, 0.42, s)
      const cosA = Math.cos(barbAngle)
      const sinA = Math.sin(barbAngle) * vaneSign

      // Individual barb ribbon width (fine individual barb strands with visible micro-separation)
      const halfBarbRibbonW = isMobile ? 0.0052 : 0.0038
      const baseVertexOffset = positions.length / 3

      for (let j = 0; j <= barbLenSegments; j++) {
        const bNorm = j / barbLenSegments // 0 at rachis shaft -> 1 at outer barb tip
        const dist = bNorm * barbMaxLen
        // Graceful arch & downward cup along each individual barb
        const barbCurveX = cosA * dist + Math.pow(bNorm, 1.8) * 0.022
        const barbCurveY = sinA * dist
        const barbCurveZ =
          Math.sin(bNorm * Math.PI * 0.85) * 0.018 - Math.pow(bNorm, 2.0) * 0.014

        const vx = p0.x + barbCurveX
        const vy = p0.y + barbCurveY
        const vz = p0.z + barbCurveZ

        // Taper each individual barb to a fine luminous tip
        const wTap = halfBarbRibbonW * (1.0 - bNorm * 0.68)

        // Left edge of barb strand
        positions.push(vx - wTap * 0.4, vy - wTap * 0.85, vz)
        normals.push(-0.08 * vaneSign, 0.24 * vaneSign, 0.96)
        uvs.push(s, bNorm)
        rachisCoords.push(s, Math.max(0.04, bNorm), vaneSign)

        // Right edge of barb strand
        positions.push(vx + wTap * 0.4, vy + wTap * 0.85, vz)
        normals.push(-0.08 * vaneSign, 0.24 * vaneSign, 0.96)
        uvs.push(s, bNorm)
        rachisCoords.push(s, Math.max(0.04, bNorm), vaneSign)
      }

      for (let j = 0; j < barbLenSegments; j++) {
        const r0 = baseVertexOffset + j * 2
        const r1 = r0 + 1
        const r2 = r0 + 2
        const r3 = r0 + 3
        indices.push(r0, r2, r1, r1, r2, r3)
      }
    }
  }

  const featherGeo = new THREE.BufferGeometry()
  featherGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  featherGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  featherGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  featherGeo.setAttribute('aFeatherCoord', new THREE.Float32BufferAttribute(rachisCoords, 3))
  featherGeo.setIndex(indices)
  featherGeo.computeVertexNormals()
  featherGeo.computeBoundingSphere()

  // 3. Build Tip-to-Shaft Disintegration Particle Geometry sampled directly from the feather barbs & rachis
  const particleCount = isMobile ? 920 : 1850
  const partPos = new Float32Array(particleCount * 3)
  const partMeta = new Float32Array(particleCount * 4) // x = s (0..1), y = b (0..1), z = vaneSign, w = randomSeed

  for (let i = 0; i < particleCount; i++) {
    const h1 = Math.sin(i * 12.9898 + 1.23) * 43758.5453
    const r1 = h1 - Math.floor(h1)
    const h2 = Math.sin(i * 78.233 + 4.56) * 28471.3219
    const r2 = h2 - Math.floor(h2)
    const h3 = Math.sin(i * 39.416 + 9.12) * 19384.7143
    const r3 = h3 - Math.floor(h3)

    // 78% barb particles (b in 0.08..1.0), 22% central rachis structure particles (b in 0.0..0.08)
    const isRachisParticle = i % 5 === 0
    const s = isRachisParticle ? r1 : 0.11 + r1 * 0.885
    const b = isRachisParticle ? r2 * 0.06 : 0.08 + Math.pow(r2, 0.78) * 0.92
    const vaneSign = r3 > 0.44 ? 1 : -1

    evaluateRachisPoint(s, p0)
    const baseEnvelope = smoothstep(0.11, 0.30, s)
    const tipEnvelope = 1.0 - Math.pow(smoothstep(0.62, 1.0, s), 1.55)
    const silhouetteWidth = baseEnvelope * tipEnvelope
    const asymmetry = vaneSign > 0 ? 1.0 : 0.64
    const barbMaxLen = (0.04 + 0.245 * silhouetteWidth) * asymmetry
    const barbAngle = THREE.MathUtils.lerp(0.76, 0.42, s)
    const dist = b * barbMaxLen

    partPos[i * 3] = p0.x + Math.cos(barbAngle) * dist
    partPos[i * 3 + 1] = p0.y + Math.sin(barbAngle) * vaneSign * dist
    partPos[i * 3 + 2] = p0.z + Math.sin(b * Math.PI * 0.85) * 0.016

    partMeta[i * 4] = s
    partMeta[i * 4 + 1] = b
    partMeta[i * 4 + 2] = vaneSign
    partMeta[i * 4 + 3] = r3
  }

  const particleGeo = new THREE.BufferGeometry()
  particleGeo.setAttribute('position', new THREE.BufferAttribute(partPos, 3))
  particleGeo.setAttribute('aFeatherMeta', new THREE.BufferAttribute(partMeta, 4))
  particleGeo.computeBoundingSphere()

  return { featherGeo, particleGeo }
}

/**
 * MOKSHA X — THE GOLDEN FEATHER 3D Section Transition System.
 *
 * Mounted directly inside the single existing Three.js scene (`PhoenixEngine.ts`)
 * and attached to the active camera space so it can bridge major website sections
 * without creating an extra WebGL renderer or duplicate animation loop.
 */
export class GoldenFeatherTransition {
  public readonly group = new THREE.Group()
  private readonly featherPivot = new THREE.Group()
  private readonly featherGeo: THREE.BufferGeometry
  private readonly featherMat: THREE.ShaderMaterial
  private readonly particleGeo: THREE.BufferGeometry
  private readonly particleMat: THREE.ShaderMaterial
  private readonly particlePoints: THREE.Points
  private readonly haloSprite: THREE.Sprite
  private readonly haloMat: THREE.SpriteMaterial
  private readonly haloTex: THREE.CanvasTexture
  private readonly isMobile: boolean
  private lastSample: GoldenFeatherSample
  private unifiedParticleMode = false

  constructor(viewportTier: ViewportTier, _qualityTier: QualityTier) {
    this.isMobile = viewportTier === 'mobile'
    this.group.name = 'MokshaGoldenFeatherTransition'
    this.group.visible = false
    this.lastSample = sampleGoldenFeatherTransition(0, 0, this.isMobile)

    const { featherGeo, particleGeo } = buildDetailedPhoenixFeatherGeometry(this.isMobile)
    this.featherGeo = featherGeo
    this.particleGeo = particleGeo

    // 1. Detailed Phoenix Feather ShaderMaterial:
    // - Anisotropic barb micro-fibers with burnt-orange undertones (#A94312, #D95C18)
    // - Antique-gold & champagne-gold reflections (#F2A33A, #FFC15A, #E8C98D)
    // - Warm illuminated edges (#FFF0D6)
    // - Tip-to-Shaft disintegration: individual barbs peel & detach from tip (s=1) toward shaft (s=0)
    this.featherMat = new THREE.ShaderMaterial({
      name: 'MokshaGoldenFeatherMaterial',
      transparent: true,
      depthWrite: true,
      depthTest: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uLightCatch: { value: 0.5 },
        uDisintegration: { value: 0 },
        uBarbDetach: { value: 0 },
        uRachisDissolve: { value: 0 },
        uMomentumDir: { value: new THREE.Vector3(1, -0.3, 0.1) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aFeatherCoord;
        uniform float uTime;
        uniform float uDisintegration;
        uniform float uBarbDetach;
        uniform float uRachisDissolve;
        uniform vec3 uMomentumDir;

        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        varying vec3 vFeatherCoord;
        varying float vDetachFactor;

        void main() {
          vUv = uv;
          vFeatherCoord = aFeatherCoord;

          float s = aFeatherCoord.x; // 0 = base, 1 = tip
          float b = aFeatherCoord.y; // 0 = central rachis shaft, 1 = barb tip
          float vaneSign = aFeatherCoord.z;

          // Tip-to-shaft disintegration threshold:
          // s=1 (feather tip) & b=1 (outer barb) detach FIRST; s=0 (base) & b=0 (rachis shaft) last!
          float tipToShaftOrder = (1.0 - s) * 0.68 + (1.0 - b) * 0.32;
          float activeThreshold = mix(uBarbDetach, uRachisDissolve, step(b, 0.03)) * 1.28;
          float detach = clamp((activeThreshold - tipToShaftOrder) / 0.24, 0.0, 1.0);
          vDetachFactor = detach;

          vec3 pos = position;
          // Weightless living barb breathing ripple in air current
          float airRipple = sin(s * 9.0 - uTime * 2.2 + b * 3.0) * 0.008 * b;
          pos.z += airRipple;

          // As individual barbs detach from tip to shaft, they lift & drift along the feather's momentum
          if (detach > 0.001) {
            float drift = detach * detach;
            pos += uMomentumDir * (drift * 0.34);
            pos.y += vaneSign * drift * 0.12 * (0.4 + b);
            pos.z += sin(s * 32.0 + uTime * 3.0) * drift * 0.09;
          }

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPosition.xyz);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uLightCatch;

        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        varying vec3 vFeatherCoord;
        varying float vDetachFactor;

        void main() {
          if (uOpacity <= 0.005 || vDetachFactor >= 0.96) discard;

          float s = vFeatherCoord.x;
          float b = vFeatherCoord.y;
          float isRachis = 1.0 - smoothstep(0.0, 0.05, b);

          // Established MOKSHA X palette (zero green/cyan/purple!)
          vec3 darkCharcoal  = vec3(0.082, 0.063, 0.047); // #15100C
          vec3 burntOrange   = vec3(0.663, 0.263, 0.071); // #A94312
          vec3 phoenixOrange = vec3(0.851, 0.361, 0.094); // #D95C18
          vec3 flameOrange   = vec3(0.941, 0.471, 0.133); // #F07822
          vec3 warmAmber     = vec3(0.949, 0.639, 0.227); // #F2A33A
          vec3 moltenGold    = vec3(1.000, 0.757, 0.353); // #FFC15A
          vec3 champagneGold = vec3(0.910, 0.788, 0.553); // #E8C98D
          vec3 warmWhite     = vec3(1.000, 0.941, 0.839); // #FFF0D6

          // Fine anisotropic barbule micro-striations along each barb strand
          float barbuleMicro = 0.5 + 0.5 * sin(b * 65.0 + s * 140.0);
          vec3 baseVane = mix(burntOrange, phoenixOrange, smoothstep(0.0, 0.62, b));
          baseVane = mix(baseVane, warmAmber, smoothstep(0.35, 0.88, s) * (0.45 + 0.35 * barbuleMicro));

          // Central rachis shaft has a warm champagne-gold & dark amber core ridge
          vec3 rachisColor = mix(darkCharcoal, champagneGold, 0.68 + 0.25 * s);
          vec3 surfaceColor = mix(baseVane, rachisColor, isRachis);

          // Realistic 3-point view-space lighting + anisotropic silk-like barb sheen (not plastic/flat metallic!)
          vec3 n = normalize(vNormalView);
          if (!gl_FrontFacing) n = -n;
          vec3 v = normalize(vViewDir);
          vec3 keyDir = normalize(vec3(0.55, 0.62, 0.56));
          vec3 rimDir = normalize(vec3(-0.65, 0.35, -0.66));

          float diff = max(0.0, dot(n, keyDir)) * 0.75 + 0.25;
          vec3 halfVec = normalize(keyDir + v);
          float spec = pow(max(0.0, dot(n, halfVec)), 22.0) * (0.45 + uLightCatch * 0.75);
          float fresnelEdge = pow(1.0 - abs(dot(n, v)), 2.4);

          // Warm illuminated barb edges & distal feather tip
          float outerEdge = smoothstep(0.58, 0.98, b) + smoothstep(0.82, 1.0, s) * 0.55;
          vec3 edgeGlow = mix(moltenGold, warmWhite, outerEdge * 0.65) * (fresnelEdge * 0.72 + outerEdge * 0.42);
          vec3 specSheen = mix(champagneGold, warmWhite, 0.45) * spec;

          // Glowing ember edge right along the active tip-to-shaft disintegration boundary
          float dissolveRim = smoothstep(0.05, 0.55, vDetachFactor) * (1.0 - smoothstep(0.65, 0.96, vDetachFactor));
          vec3 emberRim = mix(flameOrange, moltenGold, 0.6) * dissolveRim * 1.45;

          vec3 finalCol = surfaceColor * diff + specSheen + edgeGlow + emberRim;
          float alpha = uOpacity * (1.0 - smoothstep(0.45, 0.95, vDetachFactor));
          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
    })

    const featherMesh = new THREE.Mesh(this.featherGeo, this.featherMat)
    featherMesh.renderOrder = 14
    this.featherPivot.add(featherMesh)

    // 2. Tip-to-Shaft Disintegration & Section-Reveal Particle System
    this.particleMat = new THREE.ShaderMaterial({
      name: 'MokshaGoldenFeatherParticles',
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uDisintegration: { value: 0 },
        uBarbDetach: { value: 0 },
        uRachisDissolve: { value: 0 },
        uSectionDispersal: { value: 0 },
        uPixelRatio: { value: 1 },
        uMomentumDir: { value: new THREE.Vector3(1, -0.3, 0.1) },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aFeatherMeta;
        uniform float uTime;
        uniform float uDisintegration;
        uniform float uBarbDetach;
        uniform float uRachisDissolve;
        uniform float uSectionDispersal;
        uniform float uPixelRatio;
        uniform vec3 uMomentumDir;

        varying float vParticleAlpha;
        varying float vColorSeed;
        varying float vReleasePhase;

        void main() {
          float s = aFeatherMeta.x;        // 0..1 along shaft (1 = tip)
          float b = aFeatherMeta.y;        // 0..1 from shaft to barb tip
          float vaneSign = aFeatherMeta.z; // -1 or +1
          float seed = aFeatherMeta.w;
          vColorSeed = seed;

          // Ambient golden dust particles (12% of particles float gently even during Phase 1-3)
          float isAmbientDust = step(0.88, seed);

          // Tip-to-shaft release order matching the feather mesh vertex detachment
          float tipToShaftOrder = (1.0 - s) * 0.68 + (1.0 - b) * 0.32;
          float activeThreshold = mix(uBarbDetach, uRachisDissolve, step(b, 0.07)) * 1.32;
          float release = clamp((activeThreshold - tipToShaftOrder) / 0.36, 0.0, 1.0);
          vReleasePhase = release;

          vec3 pos = position;

          if (isAmbientDust > 0.5) {
            // Fine golden dust & small ember particles accompanying the feather through the air
            float orbit = uTime * (0.9 + seed * 0.8) + s * 6.28;
            pos.x += cos(orbit) * 0.24 - uDisintegration * 0.35;
            pos.y += sin(orbit * 1.3) * 0.18 + (seed - 0.92) * 0.6;
            pos.z += sin(orbit * 0.8) * 0.16;
            vParticleAlpha = (0.38 + 0.32 * sin(uTime * 3.0 + seed * 25.0)) * (1.0 - uSectionDispersal * 0.75);
          } else {
            // Disintegration particles awaken right as their barb/rachis segment detaches
            float travel = release * release + uSectionDispersal * 0.85;
            vec3 curl = vec3(
              sin(s * 14.0 + uTime * 1.8 + seed * 6.28) * 0.28,
              vaneSign * (0.16 + seed * 0.26) + cos(b * 11.0 + uTime * 1.4) * 0.22,
              sin(seed * 19.0 + uTime * 1.6) * 0.32
            );
            // Follow the feather's momentum and scatter naturally into the incoming section
            pos += uMomentumDir * (travel * (0.65 + seed * 0.55)) + curl * travel;

            float fadeIn = smoothstep(0.02, 0.22, release);
            float fadeOut = 1.0 - smoothstep(0.68, 1.0, release * 0.62 + uSectionDispersal * 0.58);
            vParticleAlpha = fadeIn * fadeOut * (0.72 + 0.28 * sin(uTime * 4.2 + seed * 31.0));
          }

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          // Vary in size and brightness
          float baseSize = mix(2.2, 6.4, fract(seed * 7.13));
          float sizeBoost = 1.0 + sin(vReleasePhase * 3.14159) * 0.45;
          gl_PointSize = baseSize * sizeBoost * uPixelRatio * (2.6 / max(0.8, -mvPosition.z));
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying float vParticleAlpha;
        varying float vColorSeed;
        varying float vReleasePhase;

        void main() {
          float alpha = vParticleAlpha * uOpacity;
          if (alpha <= 0.01) discard;

          vec2 pt = gl_PointCoord - vec2(0.5);
          float r = length(pt) * 2.0;
          if (r > 1.0) discard;

          float softGlow = pow(1.0 - r, 1.85);
          float coreHot = pow(1.0 - r, 4.2);

          // Burnt orange (#A94312/#D95C18), amber (#F2A33A), molten gold (#FFC15A), champagne gold (#E8C98D)
          vec3 burntOrange   = vec3(0.851, 0.361, 0.094); // #D95C18
          vec3 warmAmber     = vec3(0.949, 0.639, 0.227); // #F2A33A
          vec3 moltenGold    = vec3(1.000, 0.757, 0.353); // #FFC15A
          vec3 champagneGold = vec3(0.910, 0.788, 0.553); // #E8C98D
          vec3 warmWhite     = vec3(1.000, 0.941, 0.839); // #FFF0D6

          vec3 emberCol = mix(burntOrange, warmAmber, smoothstep(0.0, 0.55, vColorSeed));
          emberCol = mix(emberCol, moltenGold, smoothstep(0.45, 0.85, vColorSeed));
          emberCol = mix(emberCol, champagneGold, smoothstep(0.75, 1.0, vColorSeed));
          vec3 col = mix(emberCol, warmWhite, coreHot * 0.62);

          gl_FragColor = vec4(col, alpha * softGlow);
        }
      `,
    })

    const particles = new THREE.Points(this.particleGeo, this.particleMat)
    particles.frustumCulled = false
    particles.renderOrder = 15
    this.particlePoints = particles
    this.featherPivot.add(particles)

    // 3. Subtle volumetric warm amber illumination halo behind the feather (controlled, never overwhelming)
    const haloCanvas = document.createElement('canvas')
    haloCanvas.width = 128
    haloCanvas.height = 128
    const hctx = haloCanvas.getContext('2d')
    if (hctx) {
      const g = hctx.createRadialGradient(64, 64, 0, 64, 64, 62)
      g.addColorStop(0, 'rgba(242, 163, 58, 0.32)')
      g.addColorStop(0.42, 'rgba(217, 92, 24, 0.16)')
      g.addColorStop(0.78, 'rgba(169, 67, 18, 0.05)')
      g.addColorStop(1, 'rgba(8, 6, 4, 0)')
      hctx.fillStyle = g
      hctx.fillRect(0, 0, 128, 128)
    }
    this.haloTex = new THREE.CanvasTexture(haloCanvas)
    this.haloTex.colorSpace = THREE.SRGBColorSpace
    this.haloMat = new THREE.SpriteMaterial({
      map: this.haloTex,
      color: new THREE.Color('#F2A33A'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.haloSprite = new THREE.Sprite(this.haloMat)
    this.haloSprite.scale.set(2.1, 1.15, 1)
    this.haloSprite.renderOrder = 13
    this.featherPivot.add(this.haloSprite)

    this.group.add(this.featherPivot)
  }

  public setPixelRatio(dpr: number): void {
    this.particleMat.uniforms.uPixelRatio.value = dpr
  }

  public getLastSample(): GoldenFeatherSample {
    return this.lastSample
  }

  /**
   * When unified Feather-to-Phoenix particle mode is active, `PhoenixParticleAssembly`
   * directly emits the detaching barb/rachis particles from the feather's world matrix
   * and curves them into the Phoenix, so we hide the standalone section-dispersal particles.
   */
  public setUnifiedParticleMode(enabled: boolean): void {
    this.unifiedParticleMode = enabled
    this.particlePoints.visible = !enabled
  }

  public isUnifiedParticleMode(): boolean {
    return this.unifiedParticleMode
  }

  /**
   * Returns the up-to-date 4x4 world matrix of `featherPivot` so `PhoenixParticleAssembly`
   * can transform local feather barb coordinates directly into the Phoenix's coordinate space.
   */
  public getFeatherPivotMatrixWorld(): THREE.Matrix4 {
    this.group.updateMatrixWorld(true)
    return this.featherPivot.matrixWorld
  }

  /**
   * Returns the feather's current momentum direction in world space.
   */
  public getFeatherWorldMomentum(out = new THREE.Vector3()): THREE.Vector3 {
    out.set(...this.lastSample.momentumDir).applyQuaternion(this.group.quaternion).normalize()
    return out
  }

  /**
   * Drives the 3D Golden Feather directly from the unified `FeatherToPhoenixTimelineSample`
   * so that the feather glides, rotates gently in 3D, and progressively erodes from tip to shaft
   * while `PhoenixParticleAssembly` sweeps its detached particles into the Phoenix silhouette.
   */
  public updateInFeatherToPhoenixMode(
    time: number,
    camera: THREE.Camera,
    timeline: FeatherToPhoenixTimelineSample,
    bridgeIndex = 0,
    prefersReducedMotion = false
  ): GoldenFeatherSample {
    this.setUnifiedParticleMode(true)
    if (prefersReducedMotion) {
      this.group.visible = false
      this.lastSample = sampleGoldenFeatherTransition(0, bridgeIndex, this.isMobile)
      return this.lastSample
    }

    const baseSample = sampleGoldenFeatherTransition(
      timeline.featherTrajectoryProgress,
      bridgeIndex,
      this.isMobile
    )

    // Always anchor group & pivot transform even after mesh finishes eroding so particles still in flight
    // have an exact, continuous featherPivot world matrix without any transform jump!
    this.group.position.copy(camera.position)
    this.group.quaternion.copy(camera.quaternion)

    const camAspect =
      (camera as THREE.PerspectiveCamera).isPerspectiveCamera &&
      Number.isFinite((camera as THREE.PerspectiveCamera).aspect) &&
      (camera as THREE.PerspectiveCamera).aspect > 0
        ? (camera as THREE.PerspectiveCamera).aspect
        : this.isMobile
          ? 0.48
          : 1.6
    // Keep the full elongated Golden Feather silhouette centered and unclipped on narrow portrait viewports (320px-768px)
    const portraitFit = THREE.MathUtils.clamp(camAspect / 1.15, 0.46, 1.0)

    const floatY = Math.sin(time * 1.35) * 0.032
    const floatRoll = Math.cos(time * 1.1) * 0.026

    this.featherPivot.position.set(
      baseSample.localPos[0] * 0.62 * portraitFit,
      baseSample.localPos[1] * 0.72 + floatY + 0.08,
      baseSample.localPos[2]
    )
    this.featherPivot.rotation.set(
      baseSample.rotation[0],
      baseSample.rotation[1],
      baseSample.rotation[2] + floatRoll
    )
    this.featherPivot.scale.setScalar(baseSample.scale * portraitFit)
    this.group.updateMatrixWorld(true)

    const unifiedSample: GoldenFeatherSample = {
      ...baseSample,
      progress: timeline.progress,
      active: timeline.featherActive,
      phase:
        timeline.barbDetachProgress > 0.01
          ? 'disintegration'
          : timeline.progress > 0.06
            ? 'rotation'
            : 'arrival',
      opacity: timeline.featherMeshOpacity,
      disintegration: timeline.featherDisintegration,
      barbDetachProgress: timeline.barbDetachProgress,
      rachisDissolveProgress: timeline.rachisDissolveProgress,
      sectionRevealDispersal: 0,
      lightCatchIntensity: timeline.lightCatchIntensity,
    }
    this.lastSample = unifiedSample

    this.group.visible = timeline.featherActive
    if (!timeline.featherActive) {
      return unifiedSample
    }

    this.featherMat.uniforms.uTime.value = time
    this.featherMat.uniforms.uOpacity.value = timeline.featherMeshOpacity
    this.featherMat.uniforms.uLightCatch.value = timeline.lightCatchIntensity
    this.featherMat.uniforms.uDisintegration.value = timeline.featherDisintegration
    this.featherMat.uniforms.uBarbDetach.value = timeline.barbDetachProgress
    this.featherMat.uniforms.uRachisDissolve.value = timeline.rachisDissolveProgress
    this.featherMat.uniforms.uMomentumDir.value.set(...baseSample.momentumDir)

    this.haloMat.opacity =
      timeline.featherMeshOpacity *
      (0.24 + timeline.lightCatchIntensity * 0.28) *
      (1.0 - timeline.rachisDissolveProgress * 0.85)

    return unifiedSample
  }

  /**
   * Updates the 3D Golden Feather in camera-synchronized foreground space.
   */
  public update(
    time: number,
    camera: THREE.Camera,
    progress: number,
    bridgeIndex: number,
    prefersReducedMotion = false
  ): GoldenFeatherSample {
    this.setUnifiedParticleMode(false)
    if (prefersReducedMotion) {
      this.group.visible = false
      this.lastSample = sampleGoldenFeatherTransition(0, bridgeIndex, this.isMobile)
      return this.lastSample
    }

    const sample = sampleGoldenFeatherTransition(progress, bridgeIndex, this.isMobile)
    this.lastSample = sample

    if (!sample.active || sample.opacity <= 0.005) {
      this.group.visible = false
      return sample
    }

    this.group.visible = true
    // Anchor group to live camera transform so the feather glides smoothly across the foreground
    this.group.position.copy(camera.position)
    this.group.quaternion.copy(camera.quaternion)

    const camAspect =
      (camera as THREE.PerspectiveCamera).isPerspectiveCamera &&
      Number.isFinite((camera as THREE.PerspectiveCamera).aspect) &&
      (camera as THREE.PerspectiveCamera).aspect > 0
        ? (camera as THREE.PerspectiveCamera).aspect
        : this.isMobile
          ? 0.48
          : 1.6
    const portraitFit = THREE.MathUtils.clamp(camAspect / 1.15, 0.48, 1.0)

    // Subtle weightless air-current float
    const floatY = Math.sin(time * 1.45) * 0.035
    const floatRoll = Math.cos(time * 1.15) * 0.03

    this.featherPivot.position.set(
      sample.localPos[0] * portraitFit,
      sample.localPos[1] + floatY,
      sample.localPos[2]
    )
    this.featherPivot.rotation.set(
      sample.rotation[0],
      sample.rotation[1],
      sample.rotation[2] + floatRoll
    )
    this.featherPivot.scale.setScalar(sample.scale * portraitFit)
    this.group.updateMatrixWorld(true)

    // Update feather mesh uniforms
    this.featherMat.uniforms.uTime.value = time
    this.featherMat.uniforms.uOpacity.value = sample.opacity
    this.featherMat.uniforms.uLightCatch.value = sample.lightCatchIntensity
    this.featherMat.uniforms.uDisintegration.value = sample.disintegration
    this.featherMat.uniforms.uBarbDetach.value = sample.barbDetachProgress
    this.featherMat.uniforms.uRachisDissolve.value = sample.rachisDissolveProgress
    this.featherMat.uniforms.uMomentumDir.value.set(...sample.momentumDir)

    // Update particle disintegration uniforms
    this.particleMat.uniforms.uTime.value = time
    this.particleMat.uniforms.uOpacity.value = sample.opacity
    this.particleMat.uniforms.uDisintegration.value = sample.disintegration
    this.particleMat.uniforms.uBarbDetach.value = sample.barbDetachProgress
    this.particleMat.uniforms.uRachisDissolve.value = sample.rachisDissolveProgress
    this.particleMat.uniforms.uSectionDispersal.value = sample.sectionRevealDispersal
    this.particleMat.uniforms.uMomentumDir.value.set(...sample.momentumDir)

    // Subtle volumetric warm illumination (never overwhelms feather detail)
    this.haloMat.opacity =
      sample.opacity * (0.22 + sample.lightCatchIntensity * 0.26) * (1 - sample.sectionRevealDispersal * 0.65)

    return sample
  }

  public dispose(): void {
    this.featherGeo.dispose()
    this.featherMat.dispose()
    this.particleGeo.dispose()
    this.particleMat.dispose()
    this.haloTex.dispose()
    this.haloMat.dispose()
  }
}
