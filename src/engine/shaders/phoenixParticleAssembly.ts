import * as THREE from 'three'
import type { ViewportTier } from '../types'
import { sampleFeatherSurfaceOrigin } from '../GoldenFeatherTransition'

interface TriangleRecord {
  ax: number
  ay: number
  az: number
  bx: number
  by: number
  bz: number
  cx: number
  cy: number
  cz: number
  area: number
  orderBias: number
  heatBias: number
  r: number
  g: number
  b: number
}

export interface PhoenixFormationSample {
  /** Normalized formation progress [0..1] */
  progress: number
  /** GPU particle convergence progress (0.04 scattered cosmos -> 1.0 locked on Phoenix surface) */
  assemblyProgress: number
  /** Particle-to-mesh handoff (0.0 pure particles -> 1.0 mesh fully revealed & residual embers released) */
  assemblyHandoff: number
  /** Particle cloud visibility (1.0 during scattered & forming stages -> 0.0 after mesh solidifies) */
  assemblyVisibility: number
  /** 3D Phoenix model burn-dissolve threshold (1.0 completely unformed/hidden -> 0.0 completely solid) */
  effectiveDissolve: number
  /** 1.0 = core/wings crystallization mode */
  dissolveMode: number
  /** Emissive awakening glow on Phoenix feathers, crest, and eyes */
  awakenGlow: number
}

/**
 * Deterministic Particle-to-Phoenix transformation evaluator used by the
 * MOKSHA X Homepage Opening sequence (`CinematicFlightStage` Chapters I–II, `uFeatherMode = 0.0`):
 *
 * Progression across `rawProgress` in [0..1]:
 * - Initial State (0.00): Thousands of individual orange, amber, and gold particles are distributed
 *   throughout the dark atmospheric environment and move subtly; the 3D Phoenix is completely unformed
 *   (`effectiveDissolve = 1.0`, `assemblyVisibility = 1.0`, `assemblyProgress = 0.04`).
 * - Wing Formation (0.05..0.42): Existing particles begin converging along curved vortex paths and
 *   gradually form the Phoenix's sweeping wings first (low `aOrder`).
 * - Body, Head & Tail Emergence (0.34..0.72): Particles converge into the torso, head, crown crest,
 *   and flowing tail streamers.
 * - Complete Phoenix & Mesh Integration (0.46..0.95): The actual 3D Phoenix model (`phoenix_v2.glb`)
 *   crystallizes smoothly from inside the particle silhouette (`effectiveDissolve: 1.0 -> 0.0`) while
 *   surface-locked particles integrate naturally into the plumage (`assemblyHandoff: 0.0 -> 1.0`).
 */
export function evaluatePhoenixReturnsFormation(rawProgress: number): PhoenixFormationSample {
  const u = THREE.MathUtils.clamp(rawProgress, 0, 1)
  const assemblyProgress = 0.04 + THREE.MathUtils.smoothstep(u, 0.0, 0.72) * 0.96
  const assemblyHandoff = THREE.MathUtils.smoothstep(u, 0.54, 0.88)
  const assemblyVisibility = 1.0 - THREE.MathUtils.smoothstep(u, 0.80, 0.96)
  const effectiveDissolve = 1.0 - THREE.MathUtils.smoothstep(u, 0.46, 0.82)
  const dissolveMode = 1.0
  const awakenGlow = 0.35 + THREE.MathUtils.smoothstep(u, 0.38, 0.92) * 0.85

  return {
    progress: u,
    assemblyProgress,
    assemblyHandoff,
    assemblyVisibility,
    effectiveDissolve,
    dissolveMode,
    awakenGlow,
  }
}

export const evaluateHomepageParticleFormation = evaluatePhoenixReturnsFormation

/**
 * Deterministic PRNG so the Phoenix Particle Assembly reconstruction silhouette is crisp,
 * repeatable, and never flickers across sessions.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Maps each Phoenix GLB material zone to its rich feather/anatomy target color
 * and progressive formation order:
 * 1. Wings form first as particles begin converging (RW_Feather, MKX_Wing_Plumes, RW_Feather_Fire: orderBias ~0.12..0.24)
 * 2. Body and chest emerge next (RW_Plumage, MKX_Phoenix_V2_Plumage: orderBias ~0.34..0.44)
 * 3. Head, neck, crest, and tail emerge to complete the Phoenix (RW_Face_Plumage, RW_Beak, RW_Eye_Orange, MKX_Imperial_Crest, MKX_Tail_Streamers: orderBias ~0.52..0.68)
 */
function resolveMaterialSamplingMeta(matName: string): {
  orderBias: number
  heatBias: number
  importance: number
  rgb: [number, number, number]
} {
  switch (matName) {
    case 'RW_Feather':
    case 'MKX_Wing_Plumes':
      return { orderBias: 0.14, heatBias: 0.78, importance: 1.5, rgb: [0.92, 0.34, 0.14] }
    case 'RW_Feather_Fire':
      return { orderBias: 0.22, heatBias: 0.92, importance: 1.55, rgb: [1.18, 0.52, 0.16] }
    case 'RW_Plumage':
      return { orderBias: 0.36, heatBias: 0.82, importance: 1.25, rgb: [0.76, 0.24, 0.14] }
    case 'MKX_Phoenix_V2_Plumage':
      return { orderBias: 0.40, heatBias: 0.86, importance: 1.4, rgb: [1.08, 0.44, 0.15] }
    case 'RW_Face_Plumage':
      return { orderBias: 0.52, heatBias: 0.84, importance: 2.5, rgb: [0.86, 0.28, 0.15] }
    case 'RW_Beak':
      return { orderBias: 0.56, heatBias: 0.78, importance: 2.7, rgb: [0.91, 0.62, 0.28] }
    case 'RW_Eye_Orange':
      return { orderBias: 0.58, heatBias: 1.0, importance: 3.4, rgb: [1.45, 0.95, 0.24] }
    case 'MKX_Imperial_Crest':
      return { orderBias: 0.62, heatBias: 0.95, importance: 2.5, rgb: [1.22, 0.64, 0.22] }
    case 'MKX_Tail_Streamers':
      return { orderBias: 0.66, heatBias: 0.94, importance: 1.95, rgb: [1.26, 0.64, 0.20] }
    default:
      return { orderBias: 0.34, heatBias: 0.74, importance: 1.1, rgb: [0.82, 0.32, 0.14] }
  }
}

/**
 * Dual-Mode GPU Surface-Sampled Phoenix Transformation System:
 *
 * - Mode 0 (`uFeatherMode = 0.0` — MOKSHA X HOMEPAGE: PARTICLES TO PHOENIX):
 *   Thousands of independent particles distributed across the dark atmospheric environment (`aScatter`)
 *   converge along spiral vortex trajectories onto the exact surface triangles of the 3D Phoenix model
 *   (`phoenix_v2.glb`), forming wings first, then body, head, and tail, with zero feather animation.
 *
 * - Mode 1 (`uFeatherMode = 1.0` — PHOENIX RETURNS PAGE (`#rebirth` & Replay): FEATHER TO PHOENIX):
 *   Particles detach progressively from the 3D Golden Feather (`aFeatherOrigin` transformed by
 *   `uFeatherToPhoenixMatrix`) in tip-to-shaft order (`aFeatherOrder`) and flow along curved
 *   vortex trajectories into the Phoenix silhouette, wings, body, head, neck, and tail (`position`).
 */
export class PhoenixParticleAssembly {
  public readonly points: THREE.Points
  private geometry: THREE.BufferGeometry
  private material: THREE.ShaderMaterial
  private maxParticleCount: number
  private baseOffset: THREE.Vector3
  private invPointsWorldMat = new THREE.Matrix4()
  private featherToPhoenixMat = new THREE.Matrix4()
  private localMomentum = new THREE.Vector3(0.82, -0.28, 0.18)

  constructor(
    modelRoot: THREE.Object3D,
    baseOffset: THREE.Vector3,
    chestCenter: THREE.Vector3,
    viewportTier: ViewportTier,
    pixelRatio: number,
    maxPointSize = 96
  ) {
    this.maxParticleCount =
      viewportTier === 'mobile' ? 2400 : viewportTier === 'tablet' ? 4200 : 7600
    this.baseOffset = baseOffset.clone()
    this.geometry = new THREE.BufferGeometry()

    this.populateFromModelPose(modelRoot, chestCenter)

    this.material = new THREE.ShaderMaterial({
      name: 'MokshaParticleAssembly',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uVisibility: { value: 0 },
        uHandoff: { value: 0 },
        uFeatherMode: { value: 0 },
        uFeatherToPhoenixMatrix: { value: new THREE.Matrix4() },
        uFeatherMomentum: { value: new THREE.Vector3(0.82, -0.28, 0.18) },
        uGroundYOffset: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uMaxPointSize: { value: Math.min(maxPointSize, 38) },
        uMobileBoost: { value: viewportTier === 'mobile' ? 1.18 : 1.0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aScatter;
        attribute vec3 aFeatherOrigin;
        attribute float aFeatherOrder;
        attribute vec3 aRubbleOrigin;
        attribute vec3 aRubbleCurve;
        attribute vec3 aTargetColor;
        attribute float aOrder;
        attribute float aHeat;
        attribute float aSize;
        attribute float aSeed;

        uniform float uTime;
        uniform float uProgress;
        uniform float uVisibility;
        uniform float uHandoff;
        uniform float uFeatherMode;
        uniform mat4 uFeatherToPhoenixMatrix;
        uniform vec3 uFeatherMomentum;
        uniform float uGroundYOffset;
        uniform float uPixelRatio;
        uniform float uMaxPointSize;
        uniform float uMobileBoost;

        varying vec3 vTargetColor;
        varying float vHeat;
        varying float vSettle;
        varying float vAlpha;
        varying float vLockFlash;
        varying float vRubbleMode;
        varying float vAshIgnition;

        void main() {
          // ============================================================================
          // MODE A (uFeatherMode = 0.0): HOMEPAGE PARTICLES-TO-PHOENIX
          // ============================================================================
          float scatterStart = aOrder * 0.44;
          float scatterEnd = min(0.98, scatterStart + 0.54);
          float tScatterRaw = clamp((uProgress - scatterStart) / max(scatterEnd - scatterStart, 0.001), 0.0, 1.0);
          float invScatterRaw = 1.0 - tScatterRaw;
          float easeScatter = clamp(1.0 - invScatterRaw * invScatterRaw * invScatterRaw * (1.0 + 0.35 * invScatterRaw), 0.0, 1.0);
          float invScatter = 1.0 - easeScatter;

          float swirlAngle = invScatter * (2.15 + aSeed * 1.85) + uTime * (0.36 + aSeed * 0.22) * invScatter;
          float cs = cos(swirlAngle);
          float sn = sin(swirlAngle);
          vec3 rotatedScatter = vec3(
            aScatter.x * cs - aScatter.z * sn + cos(uTime * 0.85 + aSeed * 9.42) * 0.18 * invScatter,
            aScatter.y + sin(uTime * 1.12 + aSeed * 12.56) * 0.36 * invScatter,
            aScatter.x * sn + aScatter.z * cs
          );
          vec3 homepageScatterPos = position + rotatedScatter * pow(max(invScatter, 0.0001), 1.42);

          // ============================================================================
          // MODE B (uFeatherMode = 1.0): PHOENIX RETURNS FEATHER-TO-PHOENIX
          // ============================================================================
          // Particles detach in strict tip-to-shaft order (aFeatherOrder) and arrive
          // in anatomical formation order (aOrder: silhouette -> wings -> body -> head, neck & tail)
          float detachStart = aFeatherOrder * 0.38;
          float arriveEnd = clamp(0.36 + aOrder * 0.58 + aFeatherOrder * 0.12, detachStart + 0.32, 0.99);
          float tFeatherRaw = clamp((uProgress - detachStart) / max(arriveEnd - detachStart, 0.001), 0.0, 1.0);
          float invFeatherRaw = 1.0 - tFeatherRaw;
          float easeFeather = clamp(1.0 - invFeatherRaw * invFeatherRaw * invFeatherRaw * (1.0 + 0.40 * invFeatherRaw), 0.0, 1.0);

          vec3 featherStartLocal = (uFeatherToPhoenixMatrix * vec4(aFeatherOrigin, 1.0)).xyz;
          float flightArc = sin(easeFeather * 3.14159265);
          float vScale = 0.78 + aSeed * 0.48;
          float vortexPhase = (1.0 - easeFeather) * (3.1 + aSeed * 2.2) + uTime * (1.05 + aSeed * 0.45);
          vec3 curvedFlowOffset = vec3(
            uFeatherMomentum.x * 0.65 * flightArc * vScale + cos(vortexPhase) * 0.42 * flightArc,
            uFeatherMomentum.y * 0.52 * flightArc + sin(vortexPhase * 1.15) * 0.34 * flightArc + 0.22 * flightArc,
            uFeatherMomentum.z * 0.48 * flightArc + sin(vortexPhase) * 0.38 * flightArc
          );
          vec3 featherFlowPos = mix(featherStartLocal, position, easeFeather) + curvedFlowOffset;

          // ============================================================================
          // MODE C (uFeatherMode = 2.0): RISES FROM THE ASHES — ONE UNIFIED GPU SYSTEM
          // ============================================================================
          // Each particle begins in the ruined city ground rubble, departs with its own
          // random delay, rises along a curved spiral (quintic ease in & out), and lands
          // on its exact skinned Phoenix surface vertex.
          float rubbleDelay = aRubbleCurve.x;
          float rubbleArrive = clamp(rubbleDelay + 0.50 + aOrder * 0.18, rubbleDelay + 0.38, 0.99);
          float tRubbleRaw = clamp((uProgress - rubbleDelay) / max(rubbleArrive - rubbleDelay, 0.001), 0.0, 1.0);
          float easeRubble = tRubbleRaw * tRubbleRaw * tRubbleRaw * (tRubbleRaw * (tRubbleRaw * 6.0 - 15.0) + 10.0);

          float groundIdleDrift = 1.0 - easeRubble;
          vec3 rubbleGroundPos = vec3(
            aRubbleOrigin.x + sin(uTime * 0.48 + aSeed * 12.56) * 0.28 * groundIdleDrift,
            uGroundYOffset + aRubbleOrigin.y + (0.5 + 0.5 * sin(uTime * 0.72 + aSeed * 9.42)) * 0.22 * groundIdleDrift,
            aRubbleOrigin.z + cos(uTime * 0.42 + aSeed * 10.18) * 0.28 * groundIdleDrift
          );
          float rubbleArc = sin(easeRubble * 3.14159265);
          float rubbleSwirlAngle = aRubbleCurve.z + easeRubble * (3.8 + aSeed * 2.4) + uTime * (0.48 + aSeed * 0.32);
          float rubbleSpiralR = aRubbleCurve.y * rubbleArc * (1.0 - easeRubble * 0.48);
          vec3 rubbleSpiralOffset = vec3(
            cos(rubbleSwirlAngle) * rubbleSpiralR,
            rubbleArc * (1.15 + aSeed * 1.65),
            sin(rubbleSwirlAngle) * rubbleSpiralR
          );
          vec3 rubbleFlowPos = mix(rubbleGroundPos, position, easeRubble) + rubbleSpiralOffset;

          // Select active mode cleanly: 0 = Homepage Scatter, 1 = Feather-to-Phoenix, 2 = Rises From The Ashes
          float isRubbleMode = step(1.5, uFeatherMode);
          float isFeatherMode = clamp(uFeatherMode, 0.0, 1.0) * (1.0 - isRubbleMode);

          float tRaw = mix(mix(tScatterRaw, tFeatherRaw, isFeatherMode), tRubbleRaw, isRubbleMode);
          float ease = mix(mix(easeScatter, easeFeather, isFeatherMode), easeRubble, isRubbleMode);
          vec3 baseFlowPos = mix(mix(homepageScatterPos, featherFlowPos, isFeatherMode), rubbleFlowPos, isRubbleMode);

          // Final ~15% of particles softly release as trailing golden embers during mesh solidification & lift-off
          float isResidualEmber = step(0.85, aSeed);
          float releaseT = smoothstep(0.32, 1.0, uHandoff) * isResidualEmber;
          vec3 standardDrift = vec3(
            (aSeed - 0.91) * 2.8,
            0.42 + (aSeed - 0.85) * 2.6,
            -0.30 * releaseT
          ) * releaseT * releaseT;
          // In Mode 2 (Rises From The Ashes), trailing embers stream gracefully behind/below the climbing Phoenix (-Z is aft)
          vec3 climbTrailDrift = vec3(
            sin(uTime * 1.4 + aSeed * 31.4) * 1.6 * releaseT + (aSeed - 0.925) * 4.2 * releaseT,
            -1.45 * releaseT * releaseT - (aSeed - 0.85) * 2.4 * releaseT,
            -(1.8 + (aSeed - 0.85) * 16.0) * releaseT * releaseT
          );
          vec3 releaseDrift = mix(standardDrift, climbTrailDrift, isRubbleMode);

          vec3 assembledPos = baseFlowPos + releaseDrift;

          // Gentle golden lock shimmer as each particle settles onto the exact mesh surface
          float lockDelta = (tRaw - 0.88) * 7.2;
          float lockFlash = exp(-(lockDelta * lockDelta)) * (1.0 - uHandoff * 0.78);
          vLockFlash = lockFlash;
          vTargetColor = aTargetColor;
          vHeat = clamp(aHeat + lockFlash * 0.28, 0.0, 1.0);
          vSettle = smoothstep(0.62, 0.98, tRaw);
          vRubbleMode = isRubbleMode;
          vAshIgnition = smoothstep(0.04, 0.74, easeRubble);

          // Coordinated spatial dissolve: surface-locked particles fade out as each corresponding area of the Phoenix appears
          float zoneFadeStart = clamp(aOrder * 0.36 + 0.08, 0.0, 0.55);
          float surfaceDissolve = 1.0 - smoothstep(zoneFadeStart, zoneFadeStart + 0.46, uHandoff);
          float emberDissolve = 1.0 - smoothstep(mix(0.58, 0.64, isRubbleMode), 1.0, uHandoff);
          float handoffAlpha = mix(surfaceDissolve, emberDissolve * mix(0.72, 0.86, isRubbleMode), isResidualEmber);

          // Mode-specific arrival presence
          float featherDetachGate = smoothstep(0.0, 0.08, tFeatherRaw);
          float scatterPresence = mix(0.84, 0.96, smoothstep(0.0, 0.22, uProgress));
          float rubblePresence = mix(0.36, 0.96, smoothstep(0.0, 0.28, uProgress) * 0.55 + vAshIgnition * 0.45);
          float modePresence = mix(mix(scatterPresence, featherDetachGate * 0.96, isFeatherMode), rubblePresence, isRubbleMode);

          float settleDamp = mix(0.88, 0.34, vSettle);
          vAlpha = uVisibility * modePresence * handoffAlpha * settleDamp * (0.72 + 0.28 * tRaw + lockFlash * 0.20);

          vec4 mvPosition = modelViewMatrix * vec4(assembledPos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float dist = max(-mvPosition.z, 0.45);
          float settledScale = mix(1.24, 0.46, ease) * (1.0 - 0.28 * uHandoff * (1.0 - isResidualEmber));
          float rubbleSizeBoost = mix(1.0, mix(1.18, 0.62, easeRubble), isRubbleMode);
          float basePt = aSize * settledScale * rubbleSizeBoost * uMobileBoost * (1.0 + lockFlash * 0.30);
          gl_PointSize = clamp((basePt * uPixelRatio * 32.0) / dist, 1.35, uMaxPointSize * 0.85);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vTargetColor;
        varying float vHeat;
        varying float vSettle;
        varying float vAlpha;
        varying float vLockFlash;
        varying float vRubbleMode;
        varying float vAshIgnition;

        void main() {
          if (vAlpha < 0.008) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;

          float core = exp(-d * d * 32.0);
          float halo = exp(-d * d * 8.2) * 0.36;
          float shape = core + halo;

          // Established MOKSHA X orange, amber, and champagne-gold particle palette
          vec3 burntOrange   = vec3(0.72, 0.28, 0.08);
          vec3 phoenixOrange = vec3(0.90, 0.42, 0.11);
          vec3 moltenAmber   = vec3(1.04, 0.68, 0.25);
          vec3 champagneGold = vec3(0.98, 0.82, 0.56);
          vec3 warmWhiteHot  = vec3(1.28, 1.12, 0.88);

          vec3 flightCol = mix(burntOrange, phoenixOrange, smoothstep(0.08, 0.48, vHeat));
          flightCol = mix(flightCol, moltenAmber, smoothstep(0.42, 0.82, vHeat));
          flightCol = mix(flightCol, champagneGold, smoothstep(0.76, 1.0, vHeat));

          vec3 standardCol = mix(flightCol, vTargetColor * 1.10, vSettle * 0.82);
          standardCol = mix(standardCol, warmWhiteHot, clamp(core * 0.30 * (1.0 - vSettle * 0.58) + vLockFlash * 0.24, 0.0, 1.0));

          // Mode 2 (Rises From The Ashes): smoldering warm obsidian ash -> glowing orange ember -> Phoenix's own materials
          vec3 greyAsh = vec3(0.30, 0.21, 0.15);
          vec3 ashGlow = mix(greyAsh, phoenixOrange * 1.08, smoothstep(0.05, 0.50, vAshIgnition));
          ashGlow = mix(ashGlow, moltenAmber, smoothstep(0.44, 0.86, vAshIgnition) * (0.48 + 0.52 * vHeat));
          vec3 rubbleCol = mix(ashGlow, vTargetColor * 1.12, vSettle * 0.86);
          rubbleCol = mix(rubbleCol, warmWhiteHot, clamp(core * 0.26 * vAshIgnition * (1.0 - vSettle * 0.58) + vLockFlash * 0.26, 0.0, 1.0));

          vec3 col = mix(standardCol, rubbleCol, vRubbleMode);
          gl_FragColor = vec4(col, shape * vAlpha);
        }
      `,
    })

    this.points = new THREE.Points(this.geometry, this.material)
    this.points.name = 'MokshaPhoenixParticleAssembly'
    this.points.position.copy(this.baseOffset)
    this.points.frustumCulled = false
    this.points.renderOrder = 6
    this.points.visible = false
  }

  /**
   * Re-samples particle destination positions directly from the currently evaluated
   * skinned pose of `modelRoot` so particle destinations match the live Phoenix pose exactly.
   */
  public syncToCurrentPose(modelRoot: THREE.Object3D, chestCenter: THREE.Vector3): void {
    this.populateFromModelPose(modelRoot, chestCenter)
  }

  /**
   * Synchronizes the 3D Golden Feather pivot transform into `this.points` local space
   * for Phoenix Returns (`#rebirth`) Feather-to-Phoenix mode.
   */
  public syncFeatherTransform(
    featherPivotMatrixWorld: THREE.Matrix4,
    featherWorldMomentum: THREE.Vector3
  ): void {
    this.points.updateMatrixWorld(true)
    this.invPointsWorldMat.copy(this.points.matrixWorld).invert()
    this.featherToPhoenixMat.multiplyMatrices(this.invPointsWorldMat, featherPivotMatrixWorld)
    this.material.uniforms.uFeatherToPhoenixMatrix.value.copy(this.featherToPhoenixMat)

    this.localMomentum
      .copy(featherWorldMomentum)
      .transformDirection(this.invPointsWorldMat)
      .normalize()
    this.material.uniforms.uFeatherMomentum.value.copy(this.localMomentum)
  }

  private populateFromModelPose(modelRoot: THREE.Object3D, chestCenter: THREE.Vector3): void {
    const triangles = this.collectSurfaceTriangles(modelRoot, chestCenter)
    const {
      positions,
      scatters,
      featherOrigins,
      featherOrders,
      rubbleOrigins,
      rubbleCurves,
      targetColors,
      orders,
      heats,
      sizes,
      seeds,
    } = this.sampleParticles(triangles, this.maxParticleCount, chestCenter)

    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this.geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatters, 3))
    this.geometry.setAttribute('aFeatherOrigin', new THREE.BufferAttribute(featherOrigins, 3))
    this.geometry.setAttribute('aFeatherOrder', new THREE.BufferAttribute(featherOrders, 1))
    this.geometry.setAttribute('aRubbleOrigin', new THREE.BufferAttribute(rubbleOrigins, 3))
    this.geometry.setAttribute('aRubbleCurve', new THREE.BufferAttribute(rubbleCurves, 3))
    this.geometry.setAttribute('aTargetColor', new THREE.BufferAttribute(targetColors, 3))
    this.geometry.setAttribute('aOrder', new THREE.BufferAttribute(orders, 1))
    this.geometry.setAttribute('aHeat', new THREE.BufferAttribute(heats, 1))
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    this.geometry.setDrawRange(0, this.maxParticleCount)
  }

  private collectSurfaceTriangles(
    modelRoot: THREE.Object3D,
    chestCenter: THREE.Vector3
  ): TriangleRecord[] {
    const records: TriangleRecord[] = []
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    const c = new THREE.Vector3()
    const ab = new THREE.Vector3()
    const ac = new THREE.Vector3()
    const cross = new THREE.Vector3()

    modelRoot.updateMatrixWorld(true)
    const rootInvMat = new THREE.Matrix4().copy(modelRoot.matrixWorld).invert()
    const meshToRoot = new THREE.Matrix4()

    modelRoot.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return
      const mesh = obj as THREE.Mesh
      const geo = mesh.geometry
      const posAttr = geo.attributes.position
      if (!posAttr) return

      const skinnedMesh = (mesh as THREE.SkinnedMesh).isSkinnedMesh
        ? (mesh as THREE.SkinnedMesh)
        : null
      if (skinnedMesh && skinnedMesh.skeleton) {
        skinnedMesh.skeleton.update()
      }
      meshToRoot.multiplyMatrices(rootInvMat, mesh.matrixWorld)

      const matName = Array.isArray(mesh.material)
        ? mesh.material[0]?.name || ''
        : mesh.material?.name || ''
      const meta = resolveMaterialSamplingMeta(matName)

      const indexAttr = geo.index
      const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(posAttr.count / 3)
      const step = triCount > 14000 ? 2 : 1

      for (let t = 0; t < triCount; t += step) {
        const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3
        const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1
        const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2

        a.fromBufferAttribute(posAttr, i0)
        b.fromBufferAttribute(posAttr, i1)
        c.fromBufferAttribute(posAttr, i2)

        const canSkin = Boolean(
          skinnedMesh && skinnedMesh.skeleton && geo.attributes.skinIndex && geo.attributes.skinWeight
        )
        if (canSkin && skinnedMesh) {
          skinnedMesh.applyBoneTransform(i0, a)
          skinnedMesh.applyBoneTransform(i1, b)
          skinnedMesh.applyBoneTransform(i2, c)
        }
        a.applyMatrix4(meshToRoot)
        b.applyMatrix4(meshToRoot)
        c.applyMatrix4(meshToRoot)

        ab.subVectors(b, a)
        ac.subVectors(c, a)
        cross.crossVectors(ab, ac)
        const area = cross.length() * 0.5
        if (area < 1e-6) continue

        const mx = (a.x + b.x + c.x) / 3
        const my = (a.y + b.y + c.y) / 3
        const mz = (a.z + b.z + c.z) / 3
        const dx = mx - chestCenter.x
        const dy = my - chestCenter.y
        const dz = mz - chestCenter.z
        const rad = Math.hypot(dx, dy * 0.72, dz)
        const radialOrder = THREE.MathUtils.clamp(rad / 3.05, 0, 1)

        // Progressive Anatomical Formation Order:
        // 1. Wings converge first (lateral span |dx| > 0.32 -> low orderBias 0.08..0.28)
        // 2. Body & chest emerge next (0.30..0.52)
        // 3. Head, crown crest & tail streamers complete the Phoenix (0.50..0.78)
        const lateralWingFactor = THREE.MathUtils.clamp((Math.abs(dx) - 0.28) / 1.45, 0, 1)
        const wingFirstBias =
          lateralWingFactor > 0.12 ? 0.10 + (1.0 - lateralWingFactor) * 0.16 : meta.orderBias
        const combinedOrder = THREE.MathUtils.clamp(
          meta.orderBias * 0.62 + wingFirstBias * 0.26 + radialOrder * 0.12,
          0.03,
          0.90
        )

        records.push({
          ax: a.x,
          ay: a.y,
          az: a.z,
          bx: b.x,
          by: b.y,
          bz: b.z,
          cx: c.x,
          cy: c.y,
          cz: c.z,
          area: area * meta.importance,
          orderBias: combinedOrder,
          heatBias: THREE.MathUtils.clamp(meta.heatBias * 0.68 + (1 - radialOrder) * 0.32, 0, 1),
          r: meta.rgb[0],
          g: meta.rgb[1],
          b: meta.rgb[2],
        })
      }
    })

    return records
  }

  private sampleParticles(
    triangles: TriangleRecord[],
    count: number,
    chestCenter: THREE.Vector3
  ) {
    const positions = new Float32Array(count * 3)
    const scatters = new Float32Array(count * 3)
    const featherOrigins = new Float32Array(count * 3)
    const featherOrders = new Float32Array(count)
    const rubbleOrigins = new Float32Array(count * 3)
    const rubbleCurves = new Float32Array(count * 3)
    const targetColors = new Float32Array(count * 3)
    const orders = new Float32Array(count)
    const heats = new Float32Array(count)
    const sizes = new Float32Array(count)
    const seeds = new Float32Array(count)

    if (triangles.length === 0) {
      return {
        positions,
        scatters,
        featherOrigins,
        featherOrders,
        rubbleOrigins,
        rubbleCurves,
        targetColors,
        orders,
        heats,
        sizes,
        seeds,
      }
    }

    const cdf = new Float32Array(triangles.length)
    let totalArea = 0
    for (let i = 0; i < triangles.length; i++) {
      totalArea += triangles[i].area
      cdf[i] = totalArea
    }

    const rand = mulberry32(202610)
    for (let i = 0; i < count; i++) {
      const target = rand() * totalArea
      let lo = 0
      let hi = triangles.length - 1
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        if (cdf[mid] < target) lo = mid + 1
        else hi = mid
      }
      const tri = triangles[lo]

      let r1 = rand()
      let r2 = rand()
      if (r1 + r2 > 1) {
        r1 = 1 - r1
        r2 = 1 - r2
      }
      const r0 = 1 - r1 - r2

      const px = r0 * tri.ax + r1 * tri.bx + r2 * tri.cx
      const py = r0 * tri.ay + r1 * tri.by + r2 * tri.cy
      const pz = r0 * tri.az + r1 * tri.bz + r2 * tri.cz

      positions[i * 3] = px
      positions[i * 3 + 1] = py
      positions[i * 3 + 2] = pz

      // Mode 0 (Homepage): Expansive 3D atmospheric particle cloud distribution across the dark environment
      const theta = rand() * Math.PI * 2
      const phi = Math.acos(2 * rand() - 1)
      const radius = 2.6 + Math.pow(rand(), 0.70) * 6.2
      const dirX = px - chestCenter.x
      const dirY = py - chestCenter.y
      const dirZ = pz - chestCenter.z
      const dLen = Math.hypot(dirX, dirY, dirZ) || 1

      scatters[i * 3] =
        (Math.sin(phi) * Math.cos(theta) * radius * 0.78 + (dirX / dLen) * radius * 0.46) * 1.14
      scatters[i * 3 + 1] =
        Math.cos(phi) * radius * 0.58 + (dirY / dLen) * radius * 0.28 + (rand() - 0.38) * 1.45
      scatters[i * 3 + 2] =
        Math.sin(phi) * Math.sin(theta) * radius * 0.68 + (dirZ / dLen) * radius * 0.38

      // Mode 1 (Phoenix Returns): Exact 3D surface point on Golden Feather barbs & rachis shaft
      const featherSample = sampleFeatherSurfaceOrigin(i, count)
      featherOrigins[i * 3] = featherSample.position[0]
      featherOrigins[i * 3 + 1] = featherSample.position[1]
      featherOrigins[i * 3 + 2] = featherSample.position[2]
      featherOrders[i] = featherSample.tipToShaftOrder

      // Mode 2 (Rises From The Ashes): Ground rubble start point + staggered curved spiral path
      const rubbleAngle = rand() * Math.PI * 2
      const rubbleRadius = 1.8 + Math.pow(rand(), 0.72) * 15.5
      rubbleOrigins[i * 3] = Math.cos(rubbleAngle) * rubbleRadius
      rubbleOrigins[i * 3 + 1] = 0.25 + Math.pow(rand(), 1.4) * 2.1
      rubbleOrigins[i * 3 + 2] = Math.sin(rubbleAngle) * rubbleRadius

      // x: staggered departure delay (0..0.34), y: spiral radius (1.8..7.2), z: spiral phase
      rubbleCurves[i * 3] = THREE.MathUtils.clamp(tri.orderBias * 0.14 + rand() * 0.24, 0, 0.36)
      rubbleCurves[i * 3 + 1] = 1.8 + Math.pow(rand(), 0.85) * 5.4
      rubbleCurves[i * 3 + 2] = rubbleAngle + (rand() - 0.5) * 1.4

      orders[i] = THREE.MathUtils.clamp(tri.orderBias + (rand() - 0.5) * 0.10, 0, 1)

      const colorJitter = 0.92 + rand() * 0.16
      targetColors[i * 3] = tri.r * colorJitter
      targetColors[i * 3 + 1] = tri.g * colorJitter
      targetColors[i * 3 + 2] = tri.b * colorJitter

      heats[i] = THREE.MathUtils.clamp(tri.heatBias + (rand() - 0.5) * 0.18, 0, 1)
      sizes[i] = 0.68 + Math.pow(rand(), 1.65) * 1.75
      seeds[i] = rand()
    }

    return {
      positions,
      scatters,
      featherOrigins,
      featherOrders,
      rubbleOrigins,
      rubbleCurves,
      targetColors,
      orders,
      heats,
      sizes,
      seeds,
    }
  }

  public setPixelRatio(dpr: number): void {
    this.material.uniforms.uPixelRatio.value = dpr
  }

  public setQualityScale(scale: number): void {
    const clamped = THREE.MathUtils.clamp(scale, 0.45, 1.0)
    this.geometry.setDrawRange(0, Math.round(this.maxParticleCount * clamped))
  }

  /**
   * Updates GPU assembly progress & seamless mesh handoff.
   * @param time Elapsed seconds
   * @param progress 0.0 -> 1.0
   * @param visibility 0.0 (hidden) -> 1.0 (active)
   * @param handoff 0.0 (pure particles) -> 1.0 (solid mesh fully revealed & trailing embers dispersed)
   * @param featherMode 0.0 Homepage Scatter, 1.0 Phoenix Returns Feather-to-Phoenix, 2.0 Rises From The Ashes
   * @param groundYOffset Local-space ground Y level for Mode 2 ground-rubble anchors
   */
  public update(
    time: number,
    progress: number,
    visibility: number,
    handoff = 0,
    featherMode = 0,
    groundYOffset = 0
  ): void {
    const active = visibility > 0.008 && handoff < 0.995
    this.points.visible = active
    if (!active) return
    this.material.uniforms.uTime.value = time
    this.material.uniforms.uProgress.value = THREE.MathUtils.clamp(progress, 0, 1)
    this.material.uniforms.uVisibility.value = THREE.MathUtils.clamp(visibility, 0, 1)
    this.material.uniforms.uHandoff.value = THREE.MathUtils.clamp(handoff, 0, 1)
    this.material.uniforms.uFeatherMode.value = THREE.MathUtils.clamp(featherMode, 0, 2)
    this.material.uniforms.uGroundYOffset.value = groundYOffset
  }

  public getParticleCount(): number {
    return this.maxParticleCount
  }

  public dispose(): void {
    this.points.parent?.remove(this.points)
    this.geometry.dispose()
    this.material.dispose()
  }
}
