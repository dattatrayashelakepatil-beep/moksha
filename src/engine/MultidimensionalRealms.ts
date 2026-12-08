import * as THREE from 'three'
import type { QualityTier, ViewportTier } from './performanceBudget'
import {
  buildCorridorSubCurve,
  getPhoenixSplinePoint,
  getPhoenixSplineTangent,
  type RealmWeights,
} from './CinematicFlightTimeline'

export interface RealmFrameLighting {
  /** 0..1 intensity of warm orange-amber-gold & final-light illumination hitting the Phoenix & crystals */
  shaftIntensity: number
  /** Normalized world direction of the dominant light source relative to Phoenix */
  shaftDirection: THREE.Vector3
}

function createRng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// ============================================================================
// MIDGROUND LAYER A — RADIAL MULTIDIMENSIONAL PHOENIX ORANGE, AMBER & GOLD TUNNEL
// Exact dedicated Phoenix tunnel palette (STRICTLY ZERO GREEN/CYAN/BLUE/PURPLE):
//   Deep Obsidian:  #080604
//   Dark Charcoal:  #15100C
//   Burnt Orange:   #A94312
//   Phoenix Orange: #D95C18
//   Flame Orange:   #F07822
//   Amber:          #F2A33A
//   Molten Gold:    #FFC15A
//   Champagne Gold: #E8C98D
//   Warm White:     #FFF0D6
// ============================================================================

const TUNNEL_CANOPY_VERTEX = /* glsl */ `
  uniform float uExitStretch;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    // Phase 3 (Entering the Light): gently expand outer tunnel rings outward toward frame edges
    vec3 displaced = position + normal * (-uExitStretch * 2.2);
    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const TUNNEL_CANOPY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uPassageBoost;
  uniform float uFinalLight;
  uniform float uExitStretch;
  uniform float uTunnelSpeed;
  uniform float uLayerIndex;
  uniform float uTwist;
  uniform float uFlowSpeed;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm3(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * noise2D(p);
      p = rot * p * 2.02 + vec2(1.7, 3.1);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    if (uIntensity <= 0.004) discard;

    // vUv.x = longitudinal progress down the corridor [0..1]
    // vUv.y = angular circumference [0..1]
    float axial = vUv.x;
    float theta = vUv.y * 6.2831853;

    // Nearly straight radial lines converging smoothly into the distant golden opening
    float dirSign = uLayerIndex == 1.0 ? -1.0 : 1.0;
    float radialAngle = vUv.y + axial * uTwist + uTime * 0.006 * dirSign;

    float flow = axial * (14.0 + uFinalLight * 6.5 + uExitStretch * 5.0) - uTime * uFlowSpeed * uTunnelSpeed;
    vec2 seamFree = vec2(cos(radialAngle * 6.2831853), sin(radialAngle * 6.2831853));
    float nBroad = fbm3(seamFree * 1.85 + vec2(flow * 0.24, -flow * 0.14));
    float nFine = fbm3(seamFree * 5.2 + vec2(flow * 0.65, nBroad * 0.7));

    // 1. Curved receding fiery-orange & amber spatial depth contours (black-hole perspective shells)
    float ringWave = pow(max(0.0, 0.5 + 0.5 * sin(axial * 44.0 - uTime * 1.85 * uTunnelSpeed + nBroad * 1.6)), 5.2);
    float ringMod = 0.48 + 0.52 * sin(theta * 2.0 + axial * 5.0 + nBroad * 2.2);
    float orangeContours = ringWave * ringMod * (0.74 + 0.36 * nBroad);

    // 2. Dense, razor-fine radial light rays streaming straight from the distant opening past camera edges
    float streakPhaseA = (radialAngle * 18.0 + nBroad * 0.14) * 6.2831853;
    float streakPhaseB = (radialAngle * 31.0 - nFine * 0.12) * 6.2831853;
    float fineRaysA = pow(max(0.0, 0.5 + 0.5 * sin(streakPhaseA)), 13.0);
    float fineRaysB = pow(max(0.0, 0.5 + 0.5 * sin(streakPhaseB)), 19.0);
    float pulse = 0.48 + 0.52 * sin(axial * 28.0 - uTime * (2.6 + uLayerIndex * 0.45) * uTunnelSpeed + radialAngle * 18.84);
    float radialStreaks = (fineRaysA * 0.82 + fineRaysB * 1.18) * (0.48 + 0.84 * pulse) * smoothstep(0.24, 0.86, nFine);

    // 3. Soft deep burnt-orange & dark-charcoal volumetric clouds preserving obsidian negative space
    float orangeCloud = smoothstep(0.28, 0.88, nBroad * 0.68 + nFine * 0.36) * 0.56;

    // Spatial distance & grazing envelope
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float distToCam = length(cameraPosition - vWorldPos);
    float nearClear = smoothstep(3.8, 12.2, distToCam);
    float farHorizon = 1.0 - smoothstep(92.0, 178.0, distToCam);
    float grazing = pow(1.0 - abs(dot(viewDir, vWorldNormal)), 0.56);

    float entryFade = smoothstep(0.0, 0.08, axial);
    float exitFade = 1.0 - smoothstep(0.92, 1.0, axial);
    float axialEnv = entryFade * exitFade;

    float layerGain = uLayerIndex < 0.5 ? 0.62 : (uLayerIndex < 1.5 ? 0.50 : 0.34);
    float passageLift = 1.0 + uPassageBoost * 0.38 + uFinalLight * 0.48;

    // EXACT DEDICATED PHOENIX TUNNEL PALETTE (ORANGE -> AMBER -> MOLTEN GOLD -> WARM WHITE)
    vec3 colBurntOrange   = vec3(0.420, 0.118, 0.022);   // Burnt Orange (#A94312)
    vec3 colPhoenixOrange = vec3(0.840, 0.285, 0.052);   // Phoenix Orange (#D95C18) — DOMINANT
    vec3 colFlameOrange   = vec3(0.955, 0.435, 0.095);   // Flame Orange (#F07822)
    vec3 colAmber         = vec3(0.955, 0.615, 0.185);   // Amber (#F2A33A) — SECONDARY
    vec3 colMoltenGold    = vec3(1.040, 0.755, 0.315);   // Molten Gold (#FFC15A) — HIGHLIGHTS
    vec3 colWarmWhite     = vec3(1.060, 0.945, 0.800);   // Warm White (#FFF0D6) — INTENSE RAYS

    // 1. Dominant Orange volumetric depth & curved ribs
    vec3 primaryOrange = mix(
      colBurntOrange,
      colPhoenixOrange,
      smoothstep(0.14, 0.72, orangeContours + orangeCloud * 0.55)
    );
    primaryOrange = mix(primaryOrange, colFlameOrange, smoothstep(0.55, 1.05, orangeContours * 1.1));

    // 2. Secondary Amber light streams & Molten Gold brightest curved highlights
    vec3 rayColor = mix(colAmber, colMoltenGold, smoothstep(0.18, 0.74, radialStreaks + uFinalLight * 0.28));
    // 3. Controlled Warm White on the hottest radial cores approaching the opening
    rayColor = mix(rayColor, colWarmWhite, smoothstep(0.72, 1.24, radialStreaks * 0.92 + uFinalLight * 0.42));

    float orangeEnergy = (orangeCloud * 0.66 + orangeContours * 1.12) * passageLift;
    float goldEnergy = (radialStreaks * 1.32 + orangeContours * 0.30 * (0.4 + uFinalLight * 0.6)) * passageLift;

    vec3 color = primaryOrange * orangeEnergy + rayColor * goldEnergy;
    float totalEnergy = orangeEnergy * 0.80 + goldEnergy;

    float alpha = totalEnergy * layerGain * nearClear * farHorizon * axialEnv * (0.52 + 0.48 * grazing) * uIntensity;
    alpha = clamp(alpha, 0.0, 0.76);
    if (alpha < 0.003) discard;

    gl_FragColor = vec4(color * alpha, alpha);
  }
`

// ============================================================================
// FOREGROUND LAYER — HIGH-VELOCITY ELONGATED RADIAL ORANGE/AMBER/GOLD STREAKS
// Rushing past the outer camera periphery strictly outside the central Phoenix lane.
// ============================================================================

const SPEED_STREAK_VERTEX = /* glsl */ `
  attribute vec4 aStreakMeta; // x: speedMul, y: phase, z: colorMix (0=phoenixOrange, 0.5=amber/moltenGold, 1=warmWhite), w: lengthScale

  uniform float uTime;
  uniform float uTunnelSpeed;
  uniform float uFinalLight;
  uniform float uExitStretch;

  varying vec2 vUv;
  varying float vColorMix;
  varying float vFade;

  void main() {
    vUv = uv;
    vColorMix = aStreakMeta.z;

    vec3 localPos = position;
    float stretch = aStreakMeta.w * (1.0 + uFinalLight * 1.45 + uExitStretch * 1.35);
    localPos.z *= stretch;

    // High-velocity foreground parallax rush toward the camera
    float cycle = fract(aStreakMeta.y + uTime * aStreakMeta.x * 0.28 * uTunnelSpeed);
    localPos.z += (cycle - 0.5) * 28.0;

    float cycleEnv = sin(cycle * 3.14159265);

    vec4 worldPos = modelMatrix * instanceMatrix * vec4(localPos, 1.0);
    float distToCam = length(cameraPosition - worldPos.xyz);
    float distEnv = smoothstep(2.6, 8.2, distToCam) * (1.0 - smoothstep(68.0, 138.0, distToCam));
    vFade = cycleEnv * distEnv;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const SPEED_STREAK_FRAGMENT = /* glsl */ `
  uniform float uIntensity;
  uniform float uFinalLight;

  varying vec2 vUv;
  varying float vColorMix;
  varying float vFade;

  void main() {
    if (uIntensity <= 0.004 || vFade <= 0.004) discard;

    float across = abs(vUv.x - 0.5) * 2.0;
    float radialCore = exp(-across * across * 11.0);
    float alongFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
    float headGlow = exp(-pow((vUv.y - 0.74) * 4.8, 2.0)) * 0.62;

    vec3 colPhoenixOrange = vec3(0.92, 0.36, 0.08);   // Phoenix Orange (#D95C18)
    vec3 colAmber         = vec3(0.98, 0.64, 0.22);   // Amber (#F2A33A)
    vec3 colMoltenGold    = vec3(1.06, 0.78, 0.36);   // Molten Gold (#FFC15A)
    vec3 colWarmWhite     = vec3(1.14, 1.04, 0.88);   // Warm White (#FFF0D6)

    vec3 col = vColorMix < 0.42
      ? mix(colPhoenixOrange, colAmber, vColorMix / 0.42)
      : vColorMix < 0.80
        ? mix(colAmber, colMoltenGold, (vColorMix - 0.42) / 0.38)
        : mix(colMoltenGold, colWarmWhite, (vColorMix - 0.80) / 0.20);
    col = mix(col, colWarmWhite, uFinalLight * 0.32);

    float alpha = (radialCore * alongFade + radialCore * headGlow) * vFade * uIntensity * 0.84;
    alpha = clamp(alpha, 0.0, 0.88);
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(col * alpha, alpha);
  }
`

// ============================================================================
// BACKGROUND LAYER — CONTROLLED GOLDEN-WHITE & AMBER DESTINATION OPENING
// Refined, naturally scaled atmospheric opening (NEVER a massive blown-out sun!)
// radiating Warm White -> Molten Gold -> Amber -> Phoenix Orange corona.
// ============================================================================

const DESTINATION_PORTAL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const DESTINATION_PORTAL_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uFinalLight;

  varying vec2 vUv;

  void main() {
    if (uIntensity <= 0.004) discard;
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);

    // Subtle organic warm volumetric light shafts radiating smoothly from the distant opening
    float softShafts =
      0.56 +
      0.24 * sin(angle * 3.0 + uTime * 0.14) +
      0.20 * cos(angle * 5.0 - uTime * 0.10);
    float rayEnvelope = softShafts * exp(-r * 2.65) * smoothstep(1.0, 0.18, r);

    // Controlled luminous core — stays tight & cinematic so Phoenix silhouette stays crystal-clear!
    float coreSharpness = mix(13.5, 6.2, uFinalLight);
    float core = exp(-r * r * coreSharpness);
    float innerHalo = exp(-r * r * 3.8) * (0.42 + 0.32 * uFinalLight);
    float outerCorona = exp(-r * 2.25) * smoothstep(1.0, 0.20, r) * 0.50;

    // Restrained warm horizontal anamorphic lens shimmer across the horizon
    float anamorphic = exp(-abs(p.y) * 16.0) * exp(-abs(p.x) * 2.9) * (0.24 + 0.28 * uFinalLight);

    vec3 colPhoenixOrange = vec3(0.84, 0.30, 0.06);   // Phoenix Orange (#D95C18)
    vec3 colAmber         = vec3(0.95, 0.62, 0.20);   // Amber (#F2A33A)
    vec3 colMoltenGold    = vec3(1.02, 0.78, 0.38);   // Molten Gold (#FFC15A)
    vec3 colWarmWhite     = vec3(1.04, 0.95, 0.84);   // Controlled Warm White (#FFF0D6)

    vec3 col = colPhoenixOrange * outerCorona * (0.95 - uFinalLight * 0.22)
      + colAmber * (innerHalo * 0.62 + rayEnvelope * 0.34)
      + colMoltenGold * (anamorphic * 0.62 + innerHalo * 0.24)
      + colWarmWhite * (core * (0.58 + uFinalLight * 0.18) + anamorphic * 0.20);

    float alpha = clamp((core * 0.72 + innerHalo * 0.52 + rayEnvelope * 0.24 + outerCorona * 0.44 + anamorphic * 0.38) * uIntensity, 0.0, 0.78);
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(col * alpha, alpha);
  }
`

// ============================================================================
// STREAM-ILLUMINATED WARM AMBER DUST & PHOENIX EMBERS
// ============================================================================

const STREAM_DUST_VERTEX = /* glsl */ `
  attribute float aSeed;
  attribute float aSize;
  attribute float aAngle;
  attribute float aAxial;
  attribute float aKind;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uIntensity;
  uniform float uTunnelSpeed;

  varying float vAlpha;
  varying float vKind;
  varying float vStreamLit;

  void main() {
    vec3 pos = position;

    float drift = sin(uTime * (0.35 + aSeed * 0.45) + aSeed * 19.0);
    pos.x += cos(aAngle + uTime * 0.14) * 0.35 * drift;
    pos.y += sin(aAngle + uTime * 0.12) * 0.28 * drift;
    pos.z += mod(uTime * (1.5 + aSeed * 1.7) * uTunnelSpeed, 16.0) - 8.0;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float depth = -mvPos.z;
    float depthFade = smoothstep(3.5, 11.0, depth) * (1.0 - smoothstep(55.0, 108.0, depth));

    float streamAlign = 0.5 + 0.5 * sin((aAngle / 6.2831853 + aAxial * 1.4) * 18.8495 - uTime * 0.65);
    float lit = pow(streamAlign, 3.0);
    vStreamLit = lit;
    vKind = aKind;

    float baseVis = aKind > 0.5 ? 0.52 : 0.14;
    vAlpha = clamp((baseVis + lit * 0.82) * depthFade * uIntensity, 0.0, 0.86);

    float sizeScale = aSize * (0.75 + lit * 0.55);
    gl_PointSize = clamp(sizeScale * uPixelRatio * (18.0 / max(depth, 1.0)), 1.0, 11.5);
  }
`

const STREAM_DUST_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying float vKind;
  varying float vStreamLit;

  void main() {
    if (vAlpha < 0.01) discard;
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;

    float core = exp(-d * 9.5);
    float halo = smoothstep(0.5, 0.0, d) * 0.26;

    // Strictly warm Amber, Champagne Gold & Phoenix Orange dust/embers — zero green!
    vec3 dustCol = mix(vec3(0.84, 0.44, 0.16), vec3(1.05, 0.82, 0.48), vStreamLit);
    vec3 emberCol = mix(vec3(0.92, 0.38, 0.10), vec3(1.16, 0.88, 0.46), core);
    vec3 col = mix(dustCol, emberCol, vKind);

    gl_FragColor = vec4(col, (core + halo) * vAlpha);
  }
`

interface ArchEntry {
  mesh: THREE.Mesh
  mat: THREE.MeshBasicMaterial
  baseOpacity: number
  baseScale: number
  spinSpeed: number
}

/**
 * MOKSHA X — 3-Layer Parallax Multidimensional Phoenix Tunnel (Orange, Amber & Gold)
 *
 * Strictly calibrated to the dedicated Phoenix fire-and-light palette:
 * Deep Obsidian (#080604), Dark Charcoal (#15100C), Burnt Orange (#A94312),
 * Phoenix Orange (#D95C18), Flame Orange (#F07822), Amber (#F2A33A),
 * Molten Gold (#FFC15A), Champagne Gold (#E8C98D), and Warm White (#FFF0D6).
 */
export class MultidimensionalRealms {
  public readonly group = new THREE.Group()

  private readonly canopyMaterials: THREE.ShaderMaterial[] = []
  private readonly speedStreakMaterial: THREE.ShaderMaterial
  private readonly portalMaterial: THREE.ShaderMaterial
  private readonly portalMesh: THREE.Mesh
  private readonly archEntries: ArchEntry[] = []
  private readonly dustMaterial: THREE.ShaderMaterial
  private readonly dustPoints: THREE.Points
  private readonly disposables: Array<{ dispose: () => void }> = []
  private qualityScale = 1.0

  private readonly _frameLighting: RealmFrameLighting = {
    shaftIntensity: 0,
    shaftDirection: new THREE.Vector3(0.35, 0.62, -0.7).normalize(),
  }

  constructor(viewportTier: ViewportTier, qualityTier: QualityTier) {
    this.group.name = 'MokshaPhoenixOrangeGoldTunnel'
    const isCompact = viewportTier === 'mobile' || qualityTier === 'performance'
    const rng = createRng(51823)

    const tunnelCurve = buildCorridorSubCurve(0.35, 0.935, 96)

    // =========================================================================
    // 1. MIDGROUND LAYER A: 3 NESTED RADIAL ORANGE, AMBER & MOLTEN GOLD CANOPIES
    // =========================================================================
    const canopyConfigs = [
      {
        radius: 9.8,
        tubularSegments: isCompact ? 104 : 144,
        radialSegments: isCompact ? 32 : 44,
        layerIndex: 0.0,
        twist: 0.14,
        flowSpeed: 0.85,
      },
      {
        radius: 15.2,
        tubularSegments: isCompact ? 88 : 118,
        radialSegments: isCompact ? 28 : 36,
        layerIndex: 1.0,
        twist: -0.1,
        flowSpeed: 0.56,
      },
      {
        radius: 22.8,
        tubularSegments: isCompact ? 72 : 96,
        radialSegments: isCompact ? 24 : 32,
        layerIndex: 2.0,
        twist: 0.06,
        flowSpeed: 0.34,
      },
    ]

    for (const cfg of canopyConfigs) {
      const tubeGeo = new THREE.TubeGeometry(
        tunnelCurve,
        cfg.tubularSegments,
        cfg.radius,
        cfg.radialSegments,
        false
      )
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0 },
          uPassageBoost: { value: 0 },
          uFinalLight: { value: 0 },
          uExitStretch: { value: 0 },
          uTunnelSpeed: { value: 1.0 },
          uLayerIndex: { value: cfg.layerIndex },
          uTwist: { value: cfg.twist },
          uFlowSpeed: { value: cfg.flowSpeed },
        },
        vertexShader: TUNNEL_CANOPY_VERTEX,
        fragmentShader: TUNNEL_CANOPY_FRAGMENT,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })

      const mesh = new THREE.Mesh(tubeGeo, mat)
      mesh.frustumCulled = false
      mesh.renderOrder = 1
      this.group.add(mesh)
      this.canopyMaterials.push(mat)
      this.disposables.push(tubeGeo, mat)
    }

    // =========================================================================
    // 2. MIDGROUND LAYER B: CURVED PHOENIX ORANGE, AMBER & MOLTEN GOLD SPATIAL ARCS
    // =========================================================================
    const archCount = isCompact ? 12 : 22
    const archPt = new THREE.Vector3()
    const archTan = new THREE.Vector3()
    const archQuat = new THREE.Quaternion()
    const zAxis = new THREE.Vector3(0, 0, 1)

    for (let i = 0; i < archCount; i++) {
      const frac = i / Math.max(archCount - 1, 1)
      const t = 0.4 + frac * 0.51
      getPhoenixSplinePoint(t, archPt)
      getPhoenixSplineTangent(t, archTan)

      const isGoldHairline = i % 3 === 0
      const isAmberMid = i % 3 === 1
      const arcRadius = 9.4 + (i % 3) * 1.85 + rng() * 0.7
      const arcSpan = Math.PI * (0.58 + rng() * 0.48)
      const tubeThickness = isGoldHairline ? 0.044 : isAmberMid ? 0.11 : 0.15

      const geo = new THREE.TorusGeometry(arcRadius, tubeThickness, 8, isCompact ? 32 : 48, arcSpan)
      const mat = new THREE.MeshBasicMaterial({
        color: isGoldHairline ? '#FFC15A' : isAmberMid ? '#F2A33A' : '#D95C18',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })

      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.copy(archPt)
      archQuat.setFromUnitVectors(zAxis, archTan)
      mesh.quaternion.copy(archQuat)
      mesh.rotateZ(rng() * Math.PI * 2)
      mesh.frustumCulled = false
      mesh.renderOrder = 2

      this.group.add(mesh)
      this.archEntries.push({
        mesh,
        mat,
        baseOpacity: isGoldHairline ? 0.34 : isAmberMid ? 0.30 : 0.36,
        baseScale: 1.0,
        spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.04 + rng() * 0.05),
      })
      this.disposables.push(geo, mat)
    }

    // =========================================================================
    // 3. FOREGROUND LAYER: 320 CRISP HIGH-VELOCITY RADIAL ORANGE/AMBER/GOLD STREAKS
    // =========================================================================
    const streakCount = isCompact ? 140 : 320
    const streakGeo = new THREE.PlaneGeometry(0.14, 13.5, 1, 1)
    streakGeo.rotateX(Math.PI * 0.5)

    const streakMeta = new Float32Array(streakCount * 4)
    this.speedStreakMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uTunnelSpeed: { value: 1.0 },
        uFinalLight: { value: 0 },
        uExitStretch: { value: 0 },
      },
      vertexShader: SPEED_STREAK_VERTEX,
      fragmentShader: SPEED_STREAK_FRAGMENT,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    const instancedStreaks = new THREE.InstancedMesh(streakGeo, this.speedStreakMaterial, streakCount)
    instancedStreaks.frustumCulled = false
    instancedStreaks.renderOrder = 3

    const p = new THREE.Vector3()
    const tan = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0)
    const altUp = new THREE.Vector3(0, 0, -1)
    const right = new THREE.Vector3()
    const normal = new THREE.Vector3()
    const basis = new THREE.Matrix4()
    const instPos = new THREE.Vector3()
    const instQuat = new THREE.Quaternion()
    const instScale = new THREE.Vector3()
    const instMat = new THREE.Matrix4()
    const radialDir = new THREE.Vector3()
    const tangDir = new THREE.Vector3()

    for (let i = 0; i < streakCount; i++) {
      const t = 0.37 + rng() * 0.555
      getPhoenixSplinePoint(t, p)
      getPhoenixSplineTangent(t, tan)
      const upRef = Math.abs(tan.y) > 0.9 ? altUp : up
      right.crossVectors(upRef, tan).normalize()
      normal.crossVectors(tan, right).normalize()

      const theta = rng() * Math.PI * 2
      const radius = 5.8 + Math.pow(rng(), 0.8) * 9.8
      radialDir
        .copy(right)
        .multiplyScalar(Math.cos(theta))
        .addScaledVector(normal, Math.sin(theta))
        .normalize()
      tangDir.crossVectors(tan, radialDir).normalize()

      instPos.copy(p).addScaledVector(radialDir, radius)
      basis.makeBasis(tangDir, radialDir, tan)
      instQuat.setFromRotationMatrix(basis)
      instScale.set(0.7 + rng() * 1.15, 1.0, 0.75 + rng() * 1.2)
      instMat.compose(instPos, instQuat, instScale)
      instancedStreaks.setMatrixAt(i, instMat)

      streakMeta[i * 4] = 1.2 + rng() * 1.55
      streakMeta[i * 4 + 1] = rng()
      streakMeta[i * 4 + 2] = rng()
      streakMeta[i * 4 + 3] = 0.75 + rng() * 1.05
    }
    instancedStreaks.instanceMatrix.needsUpdate = true
    streakGeo.setAttribute('aStreakMeta', new THREE.InstancedBufferAttribute(streakMeta, 4))

    this.group.add(instancedStreaks)
    this.disposables.push(streakGeo, this.speedStreakMaterial)

    // =========================================================================
    // 4. BACKGROUND LAYER: CONTROLLED GOLDEN-WHITE & AMBER DESTINATION OPENING
    // =========================================================================
    const portalGeo = new THREE.PlaneGeometry(1, 1)
    this.portalMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uFinalLight: { value: 0 },
      },
      vertexShader: DESTINATION_PORTAL_VERTEX,
      fragmentShader: DESTINATION_PORTAL_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    })
    this.portalMesh = new THREE.Mesh(portalGeo, this.portalMaterial)
    const endPoint = getPhoenixSplinePoint(0.935, new THREE.Vector3())
    const endTan = getPhoenixSplineTangent(0.935, new THREE.Vector3())
    this.portalMesh.position.copy(endPoint).addScaledVector(endTan, 24.0)
    this.portalMesh.scale.setScalar(18)
    this.portalMesh.frustumCulled = false
    this.portalMesh.renderOrder = 0
    this.group.add(this.portalMesh)
    this.disposables.push(portalGeo, this.portalMaterial)

    // =========================================================================
    // 5. FINE STREAM-ILLUMINATED AMBER DUST & PHOENIX EMBERS
    // =========================================================================
    const dustCount = isCompact ? 150 : 340
    const positions = new Float32Array(dustCount * 3)
    const seeds = new Float32Array(dustCount)
    const sizes = new Float32Array(dustCount)
    const angles = new Float32Array(dustCount)
    const axials = new Float32Array(dustCount)
    const kinds = new Float32Array(dustCount)

    for (let i = 0; i < dustCount; i++) {
      const t = 0.37 + rng() * 0.555
      getPhoenixSplinePoint(t, p)
      getPhoenixSplineTangent(t, tan)
      const upRef = Math.abs(tan.y) > 0.9 ? altUp : up
      right.crossVectors(upRef, tan).normalize()
      normal.crossVectors(tan, right).normalize()

      const theta = rng() * Math.PI * 2
      const r = 6.2 + Math.pow(rng(), 0.72) * 15.6

      positions[i * 3] = p.x + (right.x * Math.cos(theta) + normal.x * Math.sin(theta)) * r
      positions[i * 3 + 1] = p.y + (right.y * Math.cos(theta) + normal.y * Math.sin(theta)) * r
      positions[i * 3 + 2] = p.z + (right.z * Math.cos(theta) + normal.z * Math.sin(theta)) * r

      seeds[i] = rng()
      const isEmber = rng() > 0.78 ? 1.0 : 0.0
      kinds[i] = isEmber
      sizes[i] = isEmber > 0.5 ? 2.4 + rng() * 2.2 : 1.15 + rng() * 1.75
      angles[i] = theta
      axials[i] = t
    }

    const dustGeo = new THREE.BufferGeometry()
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    dustGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    dustGeo.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1))
    dustGeo.setAttribute('aAxial', new THREE.BufferAttribute(axials, 1))
    dustGeo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1))

    this.dustMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uIntensity: { value: 0 },
        uTunnelSpeed: { value: 1.0 },
      },
      vertexShader: STREAM_DUST_VERTEX,
      fragmentShader: STREAM_DUST_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    this.dustPoints = new THREE.Points(dustGeo, this.dustMaterial)
    this.dustPoints.frustumCulled = false
    this.dustPoints.renderOrder = 4
    this.group.add(this.dustPoints)
    this.disposables.push(dustGeo, this.dustMaterial)
  }

  public setPixelRatio(dpr: number): void {
    this.dustMaterial.uniforms.uPixelRatio.value = Math.min(dpr, 2)
  }

  public setQualityScale(scale: number): void {
    this.qualityScale = THREE.MathUtils.clamp(scale, 0.5, 1.0)
  }

  public update(
    time: number,
    weights: RealmWeights,
    inJourneyZone: boolean,
    phoenixWorldPos?: THREE.Vector3,
    journeyProgress = 0,
    finalLightProgress = 0,
    tunnelSpeedFactor = 1.0,
    camera?: THREE.PerspectiveCamera,
    tunnelExitFade = 1.0,
    tunnelExitStretch = 0.0
  ): RealmFrameLighting {
    if (!inJourneyZone || tunnelExitFade <= 0.008) {
      this.group.visible = false
      this._frameLighting.shaftIntensity = 0
      return this._frameLighting
    }

    const basePresence = THREE.MathUtils.clamp(
      weights.emberCorridor * 0.98 +
        weights.spatialPassage * 1.15 +
        finalLightProgress * 0.90,
      0,
      1.18
    )
    const tunnelPresence = basePresence * tunnelExitFade

    this.group.visible = tunnelPresence > 0.012
    if (!this.group.visible) {
      this._frameLighting.shaftIntensity = 0
      return this._frameLighting
    }

    const q = this.qualityScale
    for (let i = 0; i < this.canopyMaterials.length; i++) {
      const u = this.canopyMaterials[i].uniforms
      u.uTime.value = time
      u.uIntensity.value = tunnelPresence * q
      u.uPassageBoost.value = weights.spatialPassage
      u.uFinalLight.value = finalLightProgress
      u.uExitStretch.value = tunnelExitStretch
      u.uTunnelSpeed.value = tunnelSpeedFactor
    }

    // Phase 3: gently expand rings toward periphery & soften smoothly rather than popping out
    const archPresence = tunnelPresence * (1.0 - tunnelExitStretch * 0.55)
    const archExpand = 1.0 + tunnelExitStretch * 0.34
    for (let i = 0; i < this.archEntries.length; i++) {
      const entry = this.archEntries[i]
      entry.mat.opacity = entry.baseOpacity * archPresence * q
      entry.mesh.scale.setScalar(entry.baseScale * archExpand)
      entry.mesh.rotation.z += entry.spinSpeed * 0.016
    }

    this.speedStreakMaterial.uniforms.uTime.value = time
    this.speedStreakMaterial.uniforms.uIntensity.value =
      THREE.MathUtils.clamp(tunnelPresence * (0.90 + finalLightProgress * 0.45), 0, 1.25) * q
    this.speedStreakMaterial.uniforms.uTunnelSpeed.value = tunnelSpeedFactor
    this.speedStreakMaterial.uniforms.uFinalLight.value = finalLightProgress
    this.speedStreakMaterial.uniforms.uExitStretch.value = tunnelExitStretch

    // Controlled distant golden-white opening (grows gracefully from 17 -> 36, NEVER giant whiteout!)
    const portalVis =
      THREE.MathUtils.smoothstep(journeyProgress, 0.38, 0.52) *
      (0.52 + finalLightProgress * 0.48) *
      tunnelExitFade
    this.portalMesh.visible = portalVis > 0.01
    if (this.portalMesh.visible) {
      if (camera) {
        this.portalMesh.quaternion.copy(camera.quaternion)
      }
      const portalScale = THREE.MathUtils.lerp(17, 36, finalLightProgress)
      this.portalMesh.scale.setScalar(portalScale)
      this.portalMaterial.uniforms.uTime.value = time
      this.portalMaterial.uniforms.uIntensity.value = Math.min(0.86, portalVis)
      this.portalMaterial.uniforms.uFinalLight.value = finalLightProgress
    }

    this.dustMaterial.uniforms.uTime.value = time
    this.dustMaterial.uniforms.uIntensity.value = tunnelPresence * 0.90 * q
    this.dustMaterial.uniforms.uTunnelSpeed.value = tunnelSpeedFactor

    const zPhase = phoenixWorldPos ? phoenixWorldPos.z * 0.085 : 0
    const streamPulse = 0.5 + 0.5 * Math.sin(zPhase - time * 0.9)
    const rimAngle = zPhase * 0.7 + time * 0.22
    this._frameLighting.shaftDirection
      .set(
        Math.cos(rimAngle) * 0.58 * (1.0 - finalLightProgress * 0.80),
        0.50 + 0.18 * Math.sin(rimAngle) * (1.0 - finalLightProgress * 0.65),
        THREE.MathUtils.lerp(0.28, -0.94, finalLightProgress)
      )
      .normalize()
    this._frameLighting.shaftIntensity = THREE.MathUtils.clamp(
      tunnelPresence * (0.34 + 0.40 * streamPulse) + finalLightProgress * 0.44 * tunnelExitFade,
      0,
      0.86
    )

    return this._frameLighting
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose()
    }
    this.disposables.length = 0
  }
}
