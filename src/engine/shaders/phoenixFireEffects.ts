import * as THREE from 'three'
import type { SceneId, ViewportTier } from '../types'
import { shouldFireSystemSleep, shouldResetRibbonStream } from '../performanceBudget'

export interface FireProfileState {
  fireIntensity: number
  wingFireScale: number
  tailFireScale: number
  trailRate: number
  shimmerAlpha: number
  takeoffBurst: number
  wingEnergy: number
  /** Fires > 0 on peak wing downstrokes so SoundEngine can sync aerodynamic wingbeat whooshes */
  wingBeatTrigger: number
  /** Fires > 0 on rebirth/ignition surges so SoundEngine can play fire surge & harmonic resonance */
  ignitionTrigger: number
}

interface AnchorSlot {
  bone: THREE.Object3D
  prevWorld: THREE.Vector3
  kind: 'wing' | 'tail' | 'core'
  tipExtend: number
  seed: number
}

interface RibbonStream {
  bone: THREE.Object3D
  kind: 'wing' | 'tail'
  tipExtend: number
  baseWidth: number
  seed: number
  points: THREE.Vector3[]
  initialized: boolean
}

const RIBBON_VERTEX = /* glsl */ `
  attribute vec2 aRibbonUv;
  attribute float aSeed;
  attribute float aIntensity;

  varying vec2 vUv;
  varying float vSeed;
  varying float vIntensity;

  void main() {
    vUv = aRibbonUv;
    vSeed = aSeed;
    vIntensity = aIntensity;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RIBBON_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying float vSeed;
  varying float vIntensity;

  uniform float uTime;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbmFire(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * noise2(p);
      p = p * 2.08 + vec2(1.7, -3.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    if (vIntensity <= 0.006) discard;

    // vUv.x = 0 at feather tip, 1 at trailing tail end; vUv.y = 0..1 across ribbon width
    float along = vUv.x;
    float across = abs(vUv.y - 0.5) * 2.0; // 0 center -> 1 edge

    // Advected multi-octave fire turbulence flowing along ribbon trail
    float n1 = fbmFire(vec2(along * 4.4 - uTime * 3.8 + vSeed * 19.0, vUv.y * 2.6 + vSeed * 7.0));
    float n2 = noise2(vec2(along * 9.5 - uTime * 6.4, vUv.y * 5.0 - vSeed * 13.0));
    float turb = n1 * 0.68 + n2 * 0.32;

    // Sculpted flickering flame width envelope: tight at attachment -> delicate tapering ember wisp
    float headFade = smoothstep(0.0, 0.11, along);
    float tailFade = pow(max(0.0001, 1.0 - along), 2.35);
    float ribbonProfile = max(0.0, 1.0 - across - (turb - 0.42) * (0.42 + along * 0.78));
    float core = pow(max(0.0001, ribbonProfile), 2.15) * headFade * tailFade;

    if (core <= 0.012) discard;

    // Refined MOKSHA X ember spectrum: Deep Copper -> Phoenix Orange (#F36B2B) -> Restrained Molten Gold
    vec3 outerCopper = vec3(0.48, 0.09, 0.04);
    vec3 phoenixOrange = vec3(0.96, 0.30, 0.06);
    vec3 brightEmber = vec3(1.26, 0.56, 0.16);
    vec3 warmIvoryCore = vec3(1.42, 0.98, 0.48);

    float temp = clamp(core * (1.18 - along * 0.72) + (1.0 - across) * 0.24 * (1.0 - along), 0.0, 1.0);
    vec3 col = mix(outerCopper, phoenixOrange, smoothstep(0.16, 0.52, temp));
    col = mix(col, brightEmber, smoothstep(0.52, 0.84, temp));
    col = mix(col, warmIvoryCore, smoothstep(0.86, 0.99, temp) * (1.0 - along * 0.78));

    float alpha = clamp(core * vIntensity * 0.25, 0.0, 0.28);
    gl_FragColor = vec4(col, alpha);
  }
`

const WISP_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute float aIntensity;
  attribute vec2 aDir;

  varying float vSeed;
  varying float vIntensity;
  varying vec2 vDir;

  uniform float uPixelRatio;
  uniform float uTime;
  uniform float uMaxPointSize;

  void main() {
    vSeed = aSeed;
    vIntensity = aIntensity;
    vDir = aDir;

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float flicker = 0.84 + 0.16 * sin(uTime * 11.5 + aSeed * 37.0);
    float rawSize = aSize * flicker * uPixelRatio * (195.0 / max(-mvPos.z, 1.0));
    gl_PointSize = min(uMaxPointSize, rawSize);
  }
`

const WISP_FRAGMENT = /* glsl */ `
  varying float vSeed;
  varying float vIntensity;
  varying vec2 vDir;

  uniform float uTime;

  void main() {
    if (vIntensity <= 0.004) discard;
    vec2 uv = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);

    float len = length(vDir);
    vec2 dir = len > 0.01 ? vDir / len : vec2(0.0, 1.0);
    vec2 perp = vec2(-dir.y, dir.x);
    float along = dot(uv, dir);
    float across = dot(uv, perp);

    float normAlong = along + 0.34;
    float widthScale = mix(0.32, 0.055, clamp(normAlong * 1.25, 0.0, 1.0));
    float sway = sin(uTime * 14.5 + vSeed * 41.0 + along * 12.0) * 0.055 * max(normAlong, 0.0);
    float dist = length(vec2((across + sway) / max(widthScale, 0.03), (along - 0.02) * 1.15));
    if (dist > 1.0) discard;

    float wave = 0.68 + 0.32 * sin(uTime * 19.0 - along * 15.0 + vSeed * 29.0);
    float flame = pow(max(0.0001, 1.0 - dist), 1.65) * wave;

    // 3-layer flame tongue calibrated to Phoenix Orange without green/yellow blowout
    vec3 deepCopper = vec3(0.66, 0.12, 0.06);
    vec3 emberOrange = vec3(1.06, 0.34, 0.07);
    vec3 moltenCore = vec3(1.48, 0.84, 0.32);

    vec3 col = mix(deepCopper, emberOrange, smoothstep(0.14, 0.54, flame));
    col = mix(col, moltenCore, smoothstep(0.62, 0.95, flame));

    float alpha = flame * clamp(vIntensity, 0.0, 1.25) * 0.36;
    gl_FragColor = vec4(col, alpha);
  }
`

const TRAIL_VERTEX = /* glsl */ `
  attribute float aLifeNorm;
  attribute float aSize;
  attribute float aSeed;
  attribute float aHeat;
  attribute float aKind; // 0 = ember spark, 1 = tumbling burning feather fragment

  varying float vLifeNorm;
  varying float vSeed;
  varying float vHeat;
  varying float vKind;

  uniform float uPixelRatio;
  uniform float uMaxPointSize;

  void main() {
    vLifeNorm = aLifeNorm;
    vSeed = aSeed;
    vHeat = aHeat;
    vKind = aKind;

    if (aLifeNorm <= 0.001 || aLifeNorm >= 1.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      return;
    }

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float env = sin(aLifeNorm * 3.14159265);
    float sizeMul = mix(24.0, 42.0, aKind);
    float rawSize = aSize * (0.45 + 0.78 * env) * uPixelRatio * (sizeMul / max(-mvPos.z, 1.0));
    gl_PointSize = min(uMaxPointSize, rawSize);
  }
`

const TRAIL_FRAGMENT = /* glsl */ `
  varying float vLifeNorm;
  varying float vSeed;
  varying float vHeat;
  varying float vKind;

  uniform float uTime;

  void main() {
    if (vLifeNorm <= 0.001 || vLifeNorm >= 1.0) discard;
    vec2 p = gl_PointCoord - 0.5;
    float fade = (1.0 - vLifeNorm) * smoothstep(0.0, 0.08, vLifeNorm);

    vec3 hotCore = vec3(1.85, 1.38, 0.68);
    vec3 emberOrange = vec3(1.22, 0.4, 0.09);
    vec3 deepCrimson = vec3(0.76, 0.14, 0.15);

    if (vKind > 0.5) {
      // Tumbling burning feather fragment silhouette (elongated quill/diamond, never a sphere)
      float ang = uTime * (2.6 + vSeed * 4.0) + vSeed * 19.0;
      float cs = cos(ang);
      float sn = sin(ang);
      vec2 rp = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);
      float quill = abs(rp.x) * 3.8 + abs(rp.y) * 1.15;
      if (quill > 0.48) discard;
      float edgeGlow = smoothstep(0.48, 0.14, quill);
      float burnRim = smoothstep(0.24, 0.44, quill);
      vec3 col = mix(deepCrimson * 0.7, emberOrange, edgeGlow);
      col = mix(col, hotCore, burnRim * (1.0 - vLifeNorm * 0.7));
      gl_FragColor = vec4(col, edgeGlow * fade * 0.82);
      return;
    }

    // Crisp hot spark & glowing ember particle
    float d = length(p);
    if (d > 0.5) discard;
    float sparkCore = exp(-d * 8.5);
    float cooling = clamp(vLifeNorm * 1.12 - vHeat * 0.28, 0.0, 1.0);
    vec3 col = mix(hotCore, emberOrange, smoothstep(0.0, 0.46, cooling));
    col = mix(col, deepCrimson, smoothstep(0.44, 0.94, cooling));

    float alpha = sparkCore * fade * (0.78 + 0.32 * vHeat);
    gl_FragColor = vec4(col, alpha);
  }
`

const SHIMMER_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute float aAlpha;

  varying float vSeed;
  varying float vAlpha;

  uniform float uPixelRatio;
  uniform float uMaxPointSize;

  void main() {
    vSeed = aSeed;
    vAlpha = aAlpha;

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float rawSize = aSize * uPixelRatio * (58.0 / max(-mvPos.z, 1.0));
    gl_PointSize = min(uMaxPointSize, rawSize);
  }
`

const SHIMMER_FRAGMENT = /* glsl */ `
  varying float vSeed;
  varying float vAlpha;

  uniform float uTime;

  void main() {
    if (vAlpha <= 0.002) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float r = length(uv);
    if (r > 0.5) discard;

    float ripple = 0.82 + 0.18 * sin(uv.y * 24.0 + uTime * 9.5 + sin(uv.x * 14.0 + vSeed * 20.0));
    float aura = pow(max(0.0001, 1.0 - r * 2.0), 3.1) * ripple;

    vec3 haloCol = mix(vec3(0.58, 0.12, 0.05), vec3(0.96, 0.34, 0.08), aura);
    gl_FragColor = vec4(haloCol, aura * vAlpha);
  }
`

const SHOCKWAVE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SHOCKWAVE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform float uProgress;
  uniform float uStrength;

  void main() {
    if (uStrength <= 0.005) discard;
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float ringRadius = mix(0.18, 0.96, uProgress);
    float ringWidth = mix(0.08, 0.035, uProgress);
    float ringDelta = (r - ringRadius) / max(ringWidth, 0.01);
    float ring = exp(-(ringDelta * ringDelta));
    float fade = (1.0 - uProgress) * smoothstep(0.0, 0.16, uProgress);

    vec3 col = mix(vec3(0.86, 0.24, 0.06), vec3(1.24, 0.54, 0.14), ring);
    float alpha = ring * fade * uStrength * 0.14;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

// Refined asymmetric calligraphic ember streams — delicate tapering wisps, never a bright cage
const RIBBON_SPECS_DESKTOP = [
  { bone: 'Prim5_L', kind: 'wing' as const, tipExtend: 0.2, width: 0.042 },
  { bone: 'Prim5_R', kind: 'wing' as const, tipExtend: 0.2, width: 0.042 },
  { bone: 'Tail_Ribbon_3', kind: 'tail' as const, tipExtend: 0.34, width: 0.058 },
  { bone: 'Tail_L3', kind: 'tail' as const, tipExtend: 0.2, width: 0.036 },
  { bone: 'Tail_R3', kind: 'tail' as const, tipExtend: 0.2, width: 0.036 },
]

const RIBBON_SPECS_MOBILE = [
  { bone: 'Prim5_L', kind: 'wing' as const, tipExtend: 0.18, width: 0.038 },
  { bone: 'Prim5_R', kind: 'wing' as const, tipExtend: 0.18, width: 0.038 },
  { bone: 'Tail_Ribbon_3', kind: 'tail' as const, tipExtend: 0.28, width: 0.052 },
]

const WING_ANCHORS_DESKTOP = [
  ['Prim5_L', 0.24],
  ['Prim4_L', 0.22],
  ['Prim3_L', 0.2],
  ['Prim2_L', 0.16],
  ['Prim1_L', 0.12],
  ['Sec5_L', 0.1],
  ['Sec3_L', 0.08],
  ['Prim5_R', 0.24],
  ['Prim4_R', 0.22],
  ['Prim3_R', 0.2],
  ['Prim2_R', 0.16],
  ['Prim1_R', 0.12],
  ['Sec5_R', 0.1],
  ['Sec3_R', 0.08],
] as const

const WING_ANCHORS_MOBILE = [
  ['Prim5_L', 0.22],
  ['Prim3_L', 0.18],
  ['Prim2_L', 0.14],
  ['Prim5_R', 0.22],
  ['Prim3_R', 0.18],
  ['Prim2_R', 0.14],
] as const

const TAIL_ANCHORS_DESKTOP = [
  ['Tail_Ribbon_3', 0.38],
  ['Tail_Ribbon_2', 0.22],
  ['Tail_Ribbon_1', 0.1],
  ['Tail_L3', 0.24],
  ['Tail_L2', 0.16],
  ['Tail_L1', 0.1],
  ['Tail_R3', 0.24],
  ['Tail_R2', 0.16],
  ['Tail_R1', 0.1],
] as const

const TAIL_ANCHORS_MOBILE = [
  ['Tail_Ribbon_3', 0.34],
  ['Tail_Ribbon_2', 0.2],
  ['Tail_L3', 0.2],
  ['Tail_R3', 0.2],
] as const

const SHIMMER_ANCHORS_DESKTOP = ['Chest', 'Wing_Hand_L', 'Wing_Hand_R', 'Tail_Ribbon_2', 'Tail_Ribbon_3']
const SHIMMER_ANCHORS_MOBILE = ['Chest', 'Wing_Hand_L', 'Wing_Hand_R']

const RIBBON_SEGMENTS = 18

/**
 * Integrated Multi-Layer Procedural Phoenix Fire System:
 * 1. Real 3D flowing volumetric flame ribbons anchored to wingtips & tail streamers
 * 2. Bone-anchored multi-temperature flame wisps along primary/secondary wings & tail
 * 3. Wingbeat-reactive sparks, embers & tumbling burning feather fragments
 * 4. Localized heat shimmer corona & expanding solar ignition shockwave ring
 * 5. Real-time wingbeat & ignition audio triggers synchronized directly to bone motion
 */
export class PhoenixFireEffects {
  private viewportTier: ViewportTier
  private maxPointSize: number
  private group = new THREE.Group()
  private boundRoot: THREE.Object3D | null = null
  private chestBone: THREE.Object3D | null = null
  private tailRootBone: THREE.Object3D | null = null
  private wingTipLeftBone: THREE.Object3D | null = null
  private wingTipRightBone: THREE.Object3D | null = null

  private wingAndTailAnchors: AnchorSlot[] = []
  private shimmerAnchors: AnchorSlot[] = []

  // Layer 1: Continuous 3D Flowing Volumetric Flame Ribbons
  private ribbonStreams: RibbonStream[] = []
  private ribbonGeo!: THREE.BufferGeometry
  private ribbonMat!: THREE.ShaderMaterial
  private ribbonPositions!: Float32Array
  private ribbonUvs!: Float32Array
  private ribbonSeeds!: Float32Array
  private ribbonIntensities!: Float32Array
  private ribbonMesh!: THREE.Mesh

  // Layer 2: Multi-layer bone-anchored licking flame tongues
  private wispGeo!: THREE.BufferGeometry
  private wispMat!: THREE.ShaderMaterial
  private wispPositions!: Float32Array
  private wispSizes!: Float32Array
  private wispSeeds!: Float32Array
  private wispIntensities!: Float32Array
  private wispDirs!: Float32Array

  // Layer 3: World-space recycled sparks, embers & burning feather fragments
  private maxTrails: number
  private trailCursor = 0
  private trailSpawnAccum = 0
  private trailGeo!: THREE.BufferGeometry
  private trailMat!: THREE.ShaderMaterial
  private trailPos!: Float32Array
  private trailVel!: Float32Array
  private trailAge!: Float32Array
  private trailLifetime!: Float32Array
  private trailLifeNorm!: Float32Array
  private trailSizes!: Float32Array
  private trailSeeds!: Float32Array
  private trailHeat!: Float32Array
  private trailKind!: Float32Array

  // Layer 4: Localized Heat Shimmer & Corona Halos
  private shimmerGeo!: THREE.BufferGeometry
  private shimmerMat!: THREE.ShaderMaterial
  private shimmerPos!: Float32Array
  private shimmerSizes!: Float32Array
  private shimmerSeeds!: Float32Array
  private shimmerAlphas!: Float32Array

  // Layer 5: Rebirth / Takeoff Solar Shockwave Ring
  private shockwaveGeo!: THREE.PlaneGeometry
  private shockwaveMat!: THREE.ShaderMaterial
  private shockwaveMesh!: THREE.Mesh
  private shockwaveProgress = 1.0
  private shockwaveStrength = 0.0

  // Pre-allocated scratch vectors (zero per-frame GC allocation)
  private tmpChest = new THREE.Vector3()
  private tmpTail = new THREE.Vector3()
  private tmpForward = new THREE.Vector3(0, 0, 1)
  private tmpAnchorPos = new THREE.Vector3()
  private tmpDirOut = new THREE.Vector3()
  private tmpDirWorld = new THREE.Vector3()
  private tmpVel = new THREE.Vector3()
  private tmpLeft = new THREE.Vector3()
  private tmpRight = new THREE.Vector3()
  private prevLeftPos = new THREE.Vector3()
  private prevRightPos = new THREE.Vector3()
  private tmpSegTangent = new THREE.Vector3()
  private tmpToCam = new THREE.Vector3()
  private tmpSide = new THREE.Vector3()
  private tmpCamWorld = new THREE.Vector3()
  private hasPrevSamples = false

  private smoothWingEnergy = 0
  private smoothFireIntensity = 0.72
  private smoothWingFireScale = 0.78
  private smoothTailFireScale = 0.82
  private smoothTrailRate = 0.72
  private smoothShimmer = 0.42
  private takeoffBurst = 0
  private prevWingDownVel = 0
  private wingBeatCooldown = 0
  private pendingIgnitionTrigger = 0
  private lastClipName: string | null = null
  private lastSceneId: SceneId = 'hero'
  private fireEnabled = true
  private qualityScale = 1.0
  private activeTrailCount = 0
  private buffersZeroed = false
  private readonly fireOutput: FireProfileState = {
    fireIntensity: 0,
    wingFireScale: 0,
    tailFireScale: 0,
    trailRate: 0,
    shimmerAlpha: 0,
    takeoffBurst: 0,
    wingEnergy: 0,
    wingBeatTrigger: 0,
    ignitionTrigger: 0,
  }

  constructor(
    scene: THREE.Scene,
    pixelRatio: number,
    viewportTier: ViewportTier,
    maxPointSize = 112
  ) {
    this.viewportTier = viewportTier
    this.maxPointSize = Math.max(36, Math.min(maxPointSize, 128))
    this.maxTrails = viewportTier === 'mobile' ? 120 : 280
    this.group.frustumCulled = false
    scene.add(this.group)

    this.initRibbonBuffers(RIBBON_SPECS_DESKTOP.length)
    this.initTrailBuffers(pixelRatio)
    this.initShimmerBuffers(pixelRatio)
    this.initWispBuffers(pixelRatio, WING_ANCHORS_DESKTOP.length + TAIL_ANCHORS_DESKTOP.length)
    this.initShockwave()
  }

  private get isCompact(): boolean {
    return this.viewportTier === 'mobile'
  }

  private initRibbonBuffers(maxRibbons: number): void {
    const vertsPerRibbon = RIBBON_SEGMENTS * 2
    const totalVerts = maxRibbons * vertsPerRibbon
    const quadsPerRibbon = RIBBON_SEGMENTS - 1
    const indices = new Uint16Array(maxRibbons * quadsPerRibbon * 6)

    let idxPtr = 0
    for (let r = 0; r < maxRibbons; r++) {
      const baseV = r * vertsPerRibbon
      for (let s = 0; s < quadsPerRibbon; s++) {
        const v0 = baseV + s * 2
        const v1 = v0 + 1
        const v2 = v0 + 2
        const v3 = v0 + 3
        indices[idxPtr++] = v0
        indices[idxPtr++] = v2
        indices[idxPtr++] = v1
        indices[idxPtr++] = v1
        indices[idxPtr++] = v2
        indices[idxPtr++] = v3
      }
    }

    this.ribbonPositions = new Float32Array(totalVerts * 3)
    this.ribbonUvs = new Float32Array(totalVerts * 2)
    this.ribbonSeeds = new Float32Array(totalVerts)
    this.ribbonIntensities = new Float32Array(totalVerts)

    for (let r = 0; r < maxRibbons; r++) {
      const seed = (r * 0.271 + 0.13) % 1
      for (let s = 0; s < RIBBON_SEGMENTS; s++) {
        const u = s / (RIBBON_SEGMENTS - 1)
        const vBase = (r * RIBBON_SEGMENTS + s) * 2
        this.ribbonUvs[vBase * 2] = u
        this.ribbonUvs[vBase * 2 + 1] = 0
        this.ribbonUvs[(vBase + 1) * 2] = u
        this.ribbonUvs[(vBase + 1) * 2 + 1] = 1
        this.ribbonSeeds[vBase] = seed
        this.ribbonSeeds[vBase + 1] = seed
      }
    }

    this.ribbonGeo = new THREE.BufferGeometry()
    const ribbonPosAttr = new THREE.BufferAttribute(this.ribbonPositions, 3)
    ribbonPosAttr.setUsage(THREE.DynamicDrawUsage)
    const ribbonIntAttr = new THREE.BufferAttribute(this.ribbonIntensities, 1)
    ribbonIntAttr.setUsage(THREE.DynamicDrawUsage)
    this.ribbonGeo.setAttribute('position', ribbonPosAttr)
    this.ribbonGeo.setAttribute('aRibbonUv', new THREE.BufferAttribute(this.ribbonUvs, 2))
    this.ribbonGeo.setAttribute('aSeed', new THREE.BufferAttribute(this.ribbonSeeds, 1))
    this.ribbonGeo.setAttribute('aIntensity', ribbonIntAttr)
    this.ribbonGeo.setIndex(new THREE.BufferAttribute(indices, 1))

    this.ribbonMat = new THREE.ShaderMaterial({
      name: 'MokshaFireRibbon',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: RIBBON_VERTEX,
      fragmentShader: RIBBON_FRAGMENT,
    })

    this.ribbonMesh = new THREE.Mesh(this.ribbonGeo, this.ribbonMat)
    this.ribbonMesh.frustumCulled = false
    this.ribbonMesh.renderOrder = 2
    this.group.add(this.ribbonMesh)
  }

  private initWispBuffers(pixelRatio: number, maxCount: number): void {
    this.wispPositions = new Float32Array(maxCount * 3)
    this.wispSizes = new Float32Array(maxCount)
    this.wispSeeds = new Float32Array(maxCount)
    this.wispIntensities = new Float32Array(maxCount)
    this.wispDirs = new Float32Array(maxCount * 2)

    this.wispGeo = new THREE.BufferGeometry()
    const wispPosAttr = new THREE.BufferAttribute(this.wispPositions, 3).setUsage(THREE.DynamicDrawUsage)
    const wispSizeAttr = new THREE.BufferAttribute(this.wispSizes, 1).setUsage(THREE.DynamicDrawUsage)
    const wispIntAttr = new THREE.BufferAttribute(this.wispIntensities, 1).setUsage(THREE.DynamicDrawUsage)
    const wispDirAttr = new THREE.BufferAttribute(this.wispDirs, 2).setUsage(THREE.DynamicDrawUsage)
    this.wispGeo.setAttribute('position', wispPosAttr)
    this.wispGeo.setAttribute('aSize', wispSizeAttr)
    this.wispGeo.setAttribute('aSeed', new THREE.BufferAttribute(this.wispSeeds, 1))
    this.wispGeo.setAttribute('aIntensity', wispIntAttr)
    this.wispGeo.setAttribute('aDir', wispDirAttr)

    this.wispMat = new THREE.ShaderMaterial({
      name: 'MokshaFireWisp',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uMaxPointSize: { value: this.maxPointSize },
      },
      vertexShader: WISP_VERTEX,
      fragmentShader: WISP_FRAGMENT,
    })

    const pts = new THREE.Points(this.wispGeo, this.wispMat)
    pts.frustumCulled = false
    pts.renderOrder = 3
    this.group.add(pts)
  }

  private initTrailBuffers(pixelRatio: number): void {
    const n = this.maxTrails
    this.trailPos = new Float32Array(n * 3)
    this.trailVel = new Float32Array(n * 3)
    this.trailAge = new Float32Array(n).fill(10)
    this.trailLifetime = new Float32Array(n).fill(1)
    this.trailLifeNorm = new Float32Array(n).fill(1.0)
    this.trailSizes = new Float32Array(n)
    this.trailSeeds = new Float32Array(n)
    this.trailHeat = new Float32Array(n)
    this.trailKind = new Float32Array(n)

    for (let i = 0; i < n; i++) {
      this.trailSeeds[i] = ((i * 73.17) % 100) / 100
      // ~22% of particles are tumbling burning feather fragments; ~78% are incandescent sparks/embers
      this.trailKind[i] = i % 9 === 0 || i % 9 === 4 ? 1.0 : 0.0
    }

    this.trailGeo = new THREE.BufferGeometry()
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3).setUsage(THREE.DynamicDrawUsage))
    this.trailGeo.setAttribute('aLifeNorm', new THREE.BufferAttribute(this.trailLifeNorm, 1).setUsage(THREE.DynamicDrawUsage))
    this.trailGeo.setAttribute('aSize', new THREE.BufferAttribute(this.trailSizes, 1).setUsage(THREE.DynamicDrawUsage))
    this.trailGeo.setAttribute('aSeed', new THREE.BufferAttribute(this.trailSeeds, 1))
    this.trailGeo.setAttribute('aHeat', new THREE.BufferAttribute(this.trailHeat, 1).setUsage(THREE.DynamicDrawUsage))
    this.trailGeo.setAttribute('aKind', new THREE.BufferAttribute(this.trailKind, 1))

    this.trailMat = new THREE.ShaderMaterial({
      name: 'MokshaFireTrail',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uMaxPointSize: { value: Math.min(this.maxPointSize, 48) },
      },
      vertexShader: TRAIL_VERTEX,
      fragmentShader: TRAIL_FRAGMENT,
    })

    const pts = new THREE.Points(this.trailGeo, this.trailMat)
    pts.frustumCulled = false
    pts.renderOrder = 4
    this.group.add(pts)
  }

  private initShimmerBuffers(pixelRatio: number): void {
    const maxS = SHIMMER_ANCHORS_DESKTOP.length
    this.shimmerPos = new Float32Array(maxS * 3)
    this.shimmerSizes = new Float32Array(maxS)
    this.shimmerSeeds = new Float32Array(maxS)
    this.shimmerAlphas = new Float32Array(maxS)

    this.shimmerGeo = new THREE.BufferGeometry()
    this.shimmerGeo.setAttribute('position', new THREE.BufferAttribute(this.shimmerPos, 3).setUsage(THREE.DynamicDrawUsage))
    this.shimmerGeo.setAttribute('aSize', new THREE.BufferAttribute(this.shimmerSizes, 1).setUsage(THREE.DynamicDrawUsage))
    this.shimmerGeo.setAttribute('aSeed', new THREE.BufferAttribute(this.shimmerSeeds, 1))
    this.shimmerGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.shimmerAlphas, 1).setUsage(THREE.DynamicDrawUsage))

    this.shimmerMat = new THREE.ShaderMaterial({
      name: 'MokshaFireShimmer',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uMaxPointSize: { value: this.maxPointSize },
      },
      vertexShader: SHIMMER_VERTEX,
      fragmentShader: SHIMMER_FRAGMENT,
    })

    const pts = new THREE.Points(this.shimmerGeo, this.shimmerMat)
    pts.frustumCulled = false
    pts.renderOrder = 1
    this.group.add(pts)
  }

  private initShockwave(): void {
    this.shockwaveGeo = new THREE.PlaneGeometry(4.8, 4.8)
    this.shockwaveMat = new THREE.ShaderMaterial({
      name: 'MokshaFireShockwave',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uProgress: { value: 1.0 },
        uStrength: { value: 0.0 },
      },
      vertexShader: SHOCKWAVE_VERTEX,
      fragmentShader: SHOCKWAVE_FRAGMENT,
    })
    this.shockwaveMesh = new THREE.Mesh(this.shockwaveGeo, this.shockwaveMat)
    this.shockwaveMesh.visible = false
    this.shockwaveMesh.renderOrder = 0
    this.group.add(this.shockwaveMesh)
  }

  public bindToPhoenix(modelRoot: THREE.Object3D): void {
    this.boundRoot = modelRoot
    this.wingAndTailAnchors = []
    this.shimmerAnchors = []
    this.ribbonStreams = []
    this.chestBone = modelRoot.getObjectByName('Chest') || modelRoot
    this.tailRootBone = modelRoot.getObjectByName('Tail') || modelRoot
    this.wingTipLeftBone = modelRoot.getObjectByName('Prim4_L') || null
    this.wingTipRightBone = modelRoot.getObjectByName('Prim4_R') || null
    this.hasPrevSamples = false

    const ribbonSpecs = this.isCompact ? RIBBON_SPECS_MOBILE : RIBBON_SPECS_DESKTOP
    ribbonSpecs.forEach((spec, idx) => {
      const b = modelRoot.getObjectByName(spec.bone)
      if (b) {
        const pts: THREE.Vector3[] = []
        for (let s = 0; s < RIBBON_SEGMENTS; s++) pts.push(new THREE.Vector3())
        this.ribbonStreams.push({
          bone: b,
          kind: spec.kind,
          tipExtend: spec.tipExtend,
          baseWidth: spec.width,
          seed: (idx * 0.217 + 0.09) % 1,
          points: pts,
          initialized: false,
        })
      }
    })

    const wingSpecs = this.isCompact ? WING_ANCHORS_MOBILE : WING_ANCHORS_DESKTOP
    const tailSpecs = this.isCompact ? TAIL_ANCHORS_MOBILE : TAIL_ANCHORS_DESKTOP

    let seedIdx = 0
    for (const [name, tipExtend] of wingSpecs) {
      const b = modelRoot.getObjectByName(name)
      if (b) {
        this.wingAndTailAnchors.push({
          bone: b,
          prevWorld: new THREE.Vector3(),
          kind: 'wing',
          tipExtend,
          seed: (seedIdx++ * 0.137) % 1,
        })
      }
    }
    for (const [name, tipExtend] of tailSpecs) {
      const b = modelRoot.getObjectByName(name)
      if (b) {
        this.wingAndTailAnchors.push({
          bone: b,
          prevWorld: new THREE.Vector3(),
          kind: 'tail',
          tipExtend,
          seed: (seedIdx++ * 0.193) % 1,
        })
      }
    }

    const shimmerList = this.isCompact ? SHIMMER_ANCHORS_MOBILE : SHIMMER_ANCHORS_DESKTOP
    shimmerList.forEach((name, idx) => {
      const b = modelRoot.getObjectByName(name)
      if (b) {
        this.shimmerAnchors.push({
          bone: b,
          prevWorld: new THREE.Vector3(),
          kind: 'core',
          tipExtend: 0.08,
          seed: (idx * 0.31) % 1,
        })
      }
    })

    // Upload static per-anchor seeds ONCE on bind instead of every frame
    for (let i = 0; i < this.wispSeeds.length; i++) {
      this.wispSeeds[i] = i < this.wingAndTailAnchors.length ? this.wingAndTailAnchors[i].seed : 0
    }
    this.wispGeo.attributes.aSeed.needsUpdate = true
    for (let i = 0; i < this.shimmerSeeds.length; i++) {
      this.shimmerSeeds[i] = i < this.shimmerAnchors.length ? this.shimmerAnchors[i].seed : 0
    }
    this.shimmerGeo.attributes.aSeed.needsUpdate = true
  }

  public setViewportTier(tier: ViewportTier, pixelRatio: number): void {
    const changed = this.viewportTier !== tier
    this.viewportTier = tier
    this.setPixelRatio(pixelRatio)
    if (changed && this.boundRoot) {
      this.bindToPhoenix(this.boundRoot)
    }
  }

  public setQualityScale(scale: number): void {
    this.qualityScale = THREE.MathUtils.clamp(scale, 0.5, 1.0)
  }

  public setPixelRatio(pixelRatio: number): void {
    this.wispMat.uniforms.uPixelRatio.value = pixelRatio
    this.trailMat.uniforms.uPixelRatio.value = pixelRatio
    this.shimmerMat.uniforms.uPixelRatio.value = pixelRatio
  }

  public setEnabled(enabled: boolean): void {
    this.fireEnabled = enabled
    if (!enabled) {
      this.group.visible = false
    }
  }

  public isEnabled(): boolean {
    return this.fireEnabled
  }

  /** Copies the cached chest world position computed during update() to avoid redundant matrix traversals */
  public getChestWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    return target.copy(this.tmpChest)
  }

  public triggerTakeoffBurst(strength = 1.0): void {
    const clamped = THREE.MathUtils.clamp(strength, 0, 1.4)
    this.takeoffBurst = Math.max(this.takeoffBurst, clamped)
    this.pendingIgnitionTrigger = Math.max(this.pendingIgnitionTrigger, clamped)
    if (clamped >= 0.65) {
      this.shockwaveProgress = 0.0
      this.shockwaveStrength = Math.min(1.0, clamped * 0.92)
    }
  }

  private updateFlameRibbons(
    dt: number,
    elapsed: number,
    camera: THREE.Camera,
    scale: number,
    visibleNow: boolean,
    isGlide: boolean,
    flightThrust = 0,
    flightVel?: THREE.Vector3
  ): void {
    camera.getWorldPosition(this.tmpCamWorld)
    const maxRibbons = RIBBON_SPECS_DESKTOP.length
    const activeCount = visibleNow ? Math.min(this.ribbonStreams.length, maxRibbons) : 0

    // Velocity-responsive trail advection: follows true curved 3D flight trajectory without rigid rods
    const thrustFactor = THREE.MathUtils.clamp(flightThrust, 0, 1)
    const speedMag = flightVel ? Math.min(flightVel.length(), 14.0) : 0
    const speedRatio = THREE.MathUtils.clamp(speedMag / 8.5, 0, 1)
    const trailAdvect =
      (isGlide ? 1.45 : 1.15) * scale +
      this.smoothWingEnergy * 0.72 * scale +
      thrustFactor * 0.65 * scale
    const followRate = 1.0 - Math.exp(-dt * (26.0 + thrustFactor * 6.0 + speedRatio * 5.0))
    const fvx = flightVel ? THREE.MathUtils.clamp(flightVel.x, -8.5, 8.5) : 0
    const fvy = flightVel ? THREE.MathUtils.clamp(flightVel.y, -8.5, 8.5) : 0
    const fvz = flightVel ? THREE.MathUtils.clamp(flightVel.z, -10.0, 10.0) : 0
    // Prevent steep pitched poses in Hero/Rebirth from pulling flame ribbons straight down like vertical wires;
    // fire curls backward along the wake and lifts gently with thermal buoyancy.
    const aftX = -this.tmpForward.x
    const aftY = Math.max(-0.14, -this.tmpForward.y * 0.45)
    const aftZ = -Math.abs(this.tmpForward.z) * 0.65 - 0.35

    for (let r = 0; r < maxRibbons; r++) {
      const baseV = r * RIBBON_SEGMENTS * 2
      if (r >= activeCount) {
        for (let s = 0; s < RIBBON_SEGMENTS * 2; s++) {
          this.ribbonIntensities[baseV + s] = 0
        }
        continue
      }

      const stream = this.ribbonStreams[r]
      stream.bone.getWorldPosition(this.tmpAnchorPos)

      if (stream.kind === 'wing') {
        this.tmpDirOut.subVectors(this.tmpAnchorPos, this.tmpChest)
      } else {
        this.tmpDirOut.subVectors(this.tmpAnchorPos, this.tmpTail)
      }
      if (this.tmpDirOut.lengthSq() > 1e-5) this.tmpDirOut.normalize()
      else this.tmpDirOut.copy(this.tmpForward).negate()

      this.tmpAnchorPos.addScaledVector(this.tmpDirOut, stream.tipExtend * scale)

      const headJumpDistSq = stream.initialized
        ? stream.points[0].distanceToSquared(this.tmpAnchorPos)
        : 0

      if (!stream.initialized || shouldResetRibbonStream(headJumpDistSq, scale)) {
        for (let s = 0; s < RIBBON_SEGMENTS; s++) {
          stream.points[s]
            .copy(this.tmpAnchorPos)
            .addScaledVector(this.tmpForward, -s * 0.042 * scale)
        }
        stream.initialized = true
      } else {
        // Head segment stays welded directly to the live animated feather tip
        stream.points[0].copy(this.tmpAnchorPos)

        // Trailing segments naturally inherit the curved 3D path of the bone + delicate thermal curl
        for (let s = RIBBON_SEGMENTS - 1; s >= 1; s--) {
          const prev = stream.points[s - 1]
          const cur = stream.points[s]
          cur.lerp(prev, followRate)
          const tFrac = s / (RIBBON_SEGMENTS - 1)
          const wakeMul = (0.14 + tFrac * 0.24) * (0.35 + speedRatio * 0.55)
          const swirlX = Math.sin(elapsed * 5.6 - s * 0.56 + stream.seed * 18.0) * 0.28 * tFrac * scale
          const swirlY =
            (0.42 + Math.cos(elapsed * 4.6 - s * 0.48 + stream.seed * 11.0) * 0.18) * tFrac * scale
          const swirlZ = Math.cos(elapsed * 4.2 - s * 0.52 + stream.seed * 14.0) * 0.2 * tFrac * scale
          cur.x += (aftX * trailAdvect * (1.0 - speedRatio * 0.45) - fvx * wakeMul + swirlX) * dt
          cur.y += (aftY * trailAdvect * (1.0 - speedRatio * 0.45) - fvy * wakeMul + swirlY) * dt
          cur.z += (aftZ * trailAdvect * (1.0 - speedRatio * 0.45) - fvz * wakeMul + swirlZ) * dt
        }
      }

      const kindIntensity =
        (stream.kind === 'wing' ? this.smoothWingFireScale * 0.86 : this.smoothTailFireScale * 0.96) *
        (isGlide ? 0.88 : 0.96) *
        (0.76 + thrustFactor * 0.22 + speedRatio * 0.26)

      for (let s = 0; s < RIBBON_SEGMENTS; s++) {
        const pt = stream.points[s]
        if (s < RIBBON_SEGMENTS - 1) {
          this.tmpSegTangent.subVectors(stream.points[s + 1], pt)
        } else {
          this.tmpSegTangent.subVectors(pt, stream.points[s - 1])
        }
        if (this.tmpSegTangent.lengthSq() < 1e-6) {
          this.tmpSegTangent.copy(this.tmpForward).negate()
        } else {
          this.tmpSegTangent.normalize()
        }

        // Camera-aligned ribbon billboarding around the 3D trail spine
        this.tmpToCam.subVectors(this.tmpCamWorld, pt).normalize()
        this.tmpSide.crossVectors(this.tmpSegTangent, this.tmpToCam)
        if (this.tmpSide.lengthSq() < 1e-5) {
          this.tmpSide.set(0, 1, 0)
        } else {
          this.tmpSide.normalize()
        }

        const u = s / (RIBBON_SEGMENTS - 1)
        // Delicate tapered calligraphy profile: fine tip -> graceful belly -> dissolving point
        const leadIn = Math.min(1.0, u / 0.16)
        const widthProfile = leadIn * Math.pow(Math.max(0.0, 1.0 - u), 1.48)
        const halfW = stream.baseWidth * scale * (0.64 + 0.44 * kindIntensity) * widthProfile

        const vIdx = (r * RIBBON_SEGMENTS + s) * 2
        const p0 = vIdx * 3
        const p1 = (vIdx + 1) * 3

        this.ribbonPositions[p0] = pt.x - this.tmpSide.x * halfW
        this.ribbonPositions[p0 + 1] = pt.y - this.tmpSide.y * halfW
        this.ribbonPositions[p0 + 2] = pt.z - this.tmpSide.z * halfW

        this.ribbonPositions[p1] = pt.x + this.tmpSide.x * halfW
        this.ribbonPositions[p1 + 1] = pt.y + this.tmpSide.y * halfW
        this.ribbonPositions[p1 + 2] = pt.z + this.tmpSide.z * halfW

        this.ribbonIntensities[vIdx] = kindIntensity
        this.ribbonIntensities[vIdx + 1] = kindIntensity
      }
    }

    this.ribbonGeo.attributes.position.needsUpdate = true
    this.ribbonGeo.attributes.aIntensity.needsUpdate = true
    this.ribbonMat.uniforms.uTime.value = elapsed
  }

  public update(
    dt: number,
    elapsed: number,
    phoenixGroup: THREE.Group,
    camera: THREE.Camera,
    sceneId: SceneId,
    activeClip: string | null,
    dissolve: number,
    rebirthProgress: number,
    flightThrust = 0,
    flightVel?: THREE.Vector3
  ): FireProfileState {
    if (!this.fireEnabled) {
      this.fireOutput.fireIntensity = 0
      this.fireOutput.wingFireScale = 0
      this.fireOutput.tailFireScale = 0
      this.fireOutput.trailRate = 0
      this.fireOutput.shimmerAlpha = 0
      this.fireOutput.takeoffBurst = 0
      this.fireOutput.wingEnergy = 0
      this.fireOutput.wingBeatTrigger = 0
      this.fireOutput.ignitionTrigger = 0
      return this.fireOutput
    }

    const visibleNow = dissolve < 0.92
    this.wingBeatCooldown = Math.max(0, this.wingBeatCooldown - dt)

    if (sceneId !== this.lastSceneId) {
      if (sceneId === 'rebirth' || sceneId === 'excited') {
        this.triggerTakeoffBurst(0.78)
      }
      this.lastSceneId = sceneId
    }
    if (activeClip !== this.lastClipName) {
      if (activeClip === 'Fly' && (this.lastClipName === 'Call' || this.lastClipName === 'Glide')) {
        this.triggerTakeoffBurst(0.85)
      } else if (activeClip === 'Call' && sceneId === 'rebirth') {
        this.triggerTakeoffBurst(0.75)
      }
      this.lastClipName = activeClip
    }
    this.takeoffBurst = Math.max(0, this.takeoffBurst - dt * 0.72)

    const sleepState = shouldFireSystemSleep(visibleNow, this.activeTrailCount, this.buffersZeroed)
    if (sleepState.skipDynamicUpdates) {
      this.group.visible = false
      this.shockwaveMesh.visible = false
      this.smoothFireIntensity = 0
      this.smoothWingFireScale = 0
      this.smoothTailFireScale = 0
      this.smoothTrailRate = 0
      this.smoothShimmer = 0
      this.fireOutput.fireIntensity = 0
      this.fireOutput.wingFireScale = 0
      this.fireOutput.tailFireScale = 0
      this.fireOutput.trailRate = 0
      this.fireOutput.shimmerAlpha = 0
      this.fireOutput.takeoffBurst = 0
      this.fireOutput.wingEnergy = 0
      this.fireOutput.wingBeatTrigger = 0
      this.fireOutput.ignitionTrigger = 0
      return this.fireOutput
    }

    this.group.visible = visibleNow || this.activeTrailCount > 0
    if (visibleNow) {
      this.buffersZeroed = false
    } else if (sleepState.needsFinalZeroPass) {
      this.buffersZeroed = true
    }

    // Only update dirty matrices along phoenixGroup (avoids redundant full-tree traversal after AnimationMixer)
    phoenixGroup.updateMatrixWorld(false)

    if (this.chestBone) this.chestBone.getWorldPosition(this.tmpChest)
    else phoenixGroup.getWorldPosition(this.tmpChest)
    if (this.tailRootBone) {
      this.tailRootBone.getWorldPosition(this.tmpTail)
    } else {
      this.tmpTail.copy(this.tmpChest)
      this.tmpTail.z -= 0.5
    }

    this.tmpForward.subVectors(this.tmpChest, this.tmpTail)
    if (this.tmpForward.lengthSq() > 1e-5) this.tmpForward.normalize()
    else this.tmpForward.set(0, 0, 1)

    // Measure live wingtip speed & detect downward power-stroke peaks for fire bursts + audio sync
    let rawWingSpeed = 0
    let wingBeatTrigger = 0
    if (this.wingTipLeftBone && this.wingTipRightBone) {
      this.wingTipLeftBone.getWorldPosition(this.tmpLeft)
      this.wingTipRightBone.getWorldPosition(this.tmpRight)
      if (this.hasPrevSamples && dt > 1e-4) {
        const vl = this.tmpLeft.distanceTo(this.prevLeftPos) / dt
        const vr = this.tmpRight.distanceTo(this.prevRightPos) / dt
        rawWingSpeed = (vl + vr) * 0.5

        const downVel =
          ((this.prevLeftPos.y - this.tmpLeft.y) + (this.prevRightPos.y - this.tmpRight.y)) *
          0.5 /
          dt
        if (
          visibleNow &&
          activeClip === 'Fly' &&
          downVel > 1.35 &&
          this.prevWingDownVel <= 1.35 &&
          this.wingBeatCooldown <= 0
        ) {
          wingBeatTrigger = THREE.MathUtils.clamp(downVel / 3.8, 0.35, 1.0)
          this.wingBeatCooldown = 0.52
        }
        this.prevWingDownVel = downVel
      }
      this.prevLeftPos.copy(this.tmpLeft)
      this.prevRightPos.copy(this.tmpRight)
      this.hasPrevSamples = true
    }

    const wingNorm = THREE.MathUtils.clamp(rawWingSpeed / 5.8, 0, 1)
    this.smoothWingEnergy = THREE.MathUtils.lerp(
      this.smoothWingEnergy,
      wingNorm,
      1.0 - Math.exp(-dt * 8.5)
    )

    let tgtFire = 0.78
    let tgtWing = 0.8
    let tgtTail = 0.88
    let tgtTrail = 0.72
    let tgtShimmer = 0.44

    if (activeClip === 'Idle' || sceneId === 'chairman') {
      tgtFire = 0.38
      tgtWing = 0.26
      tgtTail = 0.48
      tgtTrail = 0.22
      tgtShimmer = 0.24
    } else if (activeClip === 'Call') {
      tgtFire = 1.04 + rebirthProgress * 0.22
      tgtWing = 0.84
      tgtTail = 1.05
      tgtTrail = 0.92
      tgtShimmer = 0.68
    } else if (activeClip === 'Glide') {
      tgtFire = 0.74
      tgtWing = 0.62
      tgtTail = 0.88
      tgtTrail = 0.56
      tgtShimmer = 0.38
    } else if (activeClip === 'Fly') {
      tgtFire = 0.96 + this.smoothWingEnergy * 0.36
      tgtWing = 0.94 + this.smoothWingEnergy * 0.44
      tgtTail = 0.98 + this.smoothWingEnergy * 0.3
      tgtTrail = 0.96 + this.smoothWingEnergy * 0.58
      tgtShimmer = 0.58 + this.smoothWingEnergy * 0.28
    }

    const visFadeRaw = 1.0 - THREE.MathUtils.smoothstep(dissolve, 0.35, 0.90)
    const visFade = visFadeRaw * visFadeRaw
    const burst = this.takeoffBurst + wingBeatTrigger * 0.28
    const thrustBoost = THREE.MathUtils.clamp(flightThrust, 0, 1) * 0.30
    const damp = 1.0 - Math.exp(-dt * 6.4)

    this.smoothFireIntensity = THREE.MathUtils.lerp(
      this.smoothFireIntensity,
      (tgtFire + burst * 0.42 + thrustBoost * 0.58) * visFade,
      damp
    )
    this.smoothWingFireScale = THREE.MathUtils.lerp(
      this.smoothWingFireScale,
      (tgtWing + burst * 0.46 + thrustBoost * 0.72) * visFade,
      damp
    )
    this.smoothTailFireScale = THREE.MathUtils.lerp(
      this.smoothTailFireScale,
      (tgtTail + burst * 0.42 + thrustBoost * 0.64) * visFade,
      damp
    )
    this.smoothTrailRate = THREE.MathUtils.lerp(
      this.smoothTrailRate,
      (tgtTrail + burst * 0.92 + thrustBoost * 0.85) * visFade,
      damp
    )
    this.smoothShimmer = THREE.MathUtils.lerp(
      this.smoothShimmer,
      (tgtShimmer + burst * 0.3 + thrustBoost * 0.35) * visFade,
      damp
    )

    const scale = phoenixGroup.scale.x

    // Layer 1: Continuous 3D Flowing Volumetric Flame Ribbons
    this.updateFlameRibbons(
      dt,
      elapsed,
      camera,
      scale,
      visibleNow,
      activeClip === 'Glide',
      flightThrust,
      flightVel
    )

    // Layer 2: Bone-Anchored Flame Tongues
    const maxWispSlots = this.wispSizes.length
    const wispCount = Math.min(this.wingAndTailAnchors.length, maxWispSlots)
    for (let i = 0; i < maxWispSlots; i++) {
      if (i >= wispCount || !visibleNow) {
        this.wispIntensities[i] = 0
        continue
      }
      const a = this.wingAndTailAnchors[i]
      a.bone.getWorldPosition(this.tmpAnchorPos)

      if (a.kind === 'wing') {
        this.tmpDirOut.subVectors(this.tmpAnchorPos, this.tmpChest)
      } else {
        this.tmpDirOut.subVectors(this.tmpAnchorPos, this.tmpTail)
      }
      if (this.tmpDirOut.lengthSq() > 1e-5) this.tmpDirOut.normalize()
      else this.tmpDirOut.copy(this.tmpForward).negate()

      this.tmpAnchorPos.addScaledVector(this.tmpDirOut, a.tipExtend * scale)

      if (dt > 1e-4 && a.prevWorld.lengthSq() > 1e-5) {
        this.tmpVel.subVectors(this.tmpAnchorPos, a.prevWorld).divideScalar(dt)
      } else {
        this.tmpVel.set(0, 0, 0)
      }
      a.prevWorld.copy(this.tmpAnchorPos)

      this.wispPositions[i * 3] = this.tmpAnchorPos.x
      this.wispPositions[i * 3 + 1] = this.tmpAnchorPos.y
      this.wispPositions[i * 3 + 2] = this.tmpAnchorPos.z

      this.tmpDirWorld.set(
        this.tmpDirOut.x * 0.5 - this.tmpForward.x * 0.52 - this.tmpVel.x * 0.045,
        this.tmpDirOut.y * 0.4 - this.tmpForward.y * 0.35 + 0.42 - this.tmpVel.y * 0.045,
        this.tmpDirOut.z * 0.42 - this.tmpForward.z * 0.5 - this.tmpVel.z * 0.045
      )
      this.tmpDirWorld.transformDirection(camera.matrixWorldInverse)
      this.wispDirs[i * 2] = this.tmpDirWorld.x
      this.wispDirs[i * 2 + 1] = this.tmpDirWorld.y

      const kindScale = a.kind === 'wing' ? this.smoothWingFireScale : this.smoothTailFireScale
      this.wispSizes[i] = (a.kind === 'wing' ? 0.56 : 0.68) * (0.65 + 0.54 * kindScale) * scale
      this.wispIntensities[i] = kindScale
    }

    this.wispGeo.attributes.position.needsUpdate = true
    this.wispGeo.attributes.aSize.needsUpdate = true
    this.wispGeo.attributes.aIntensity.needsUpdate = true
    this.wispGeo.attributes.aDir.needsUpdate = true
    this.wispMat.uniforms.uTime.value = elapsed

    // Layer 3: World-Space Recycled Embers, Sparks & Tumbling Burning Feather Fragments
    // Hoist exponential drag factors outside loop (3 Math.exp calls instead of 840 per frame!)
    const dragHeavy = Math.exp(-dt * 1.85)
    const dragLight = Math.exp(-dt * 1.45)
    const dragY = Math.exp(-dt * 1.3)
    let liveTrails = 0
    for (let i = 0; i < this.maxTrails; i++) {
      let age = this.trailAge[i]
      const life = this.trailLifetime[i]
      if (age < life) {
        age += dt
        this.trailAge[i] = age
        const norm = Math.min(1, age / life)
        this.trailLifeNorm[i] = norm
        if (norm < 1.0) liveTrails++

        const idx3 = i * 3
        const drag = this.trailKind[i] > 0.5 ? dragHeavy : dragLight
        this.trailVel[idx3] *= drag
        this.trailVel[idx3 + 1] = this.trailVel[idx3 + 1] * dragY + dt * 0.42
        this.trailVel[idx3 + 2] *= drag

        const swirl = Math.sin(elapsed * 5.2 + this.trailSeeds[i] * 30.0) * 0.2
        this.trailPos[idx3] += (this.trailVel[idx3] + swirl) * dt
        this.trailPos[idx3 + 1] += this.trailVel[idx3 + 1] * dt
        this.trailPos[idx3 + 2] += this.trailVel[idx3 + 2] * dt
      } else {
        this.trailLifeNorm[i] = 1.0
      }
    }

    if (visibleNow && wispCount > 0 && this.smoothTrailRate > 0.04) {
      const spawnsPerSec = (this.isCompact ? 42 : 96) * this.smoothTrailRate * this.qualityScale
      this.trailSpawnAccum += dt * spawnsPerSec + wingBeatTrigger * (this.isCompact ? 4 : 9) * this.qualityScale
      const spawnTotal = Math.min(14, Math.floor(this.trailSpawnAccum))
      this.trailSpawnAccum -= spawnTotal

      for (let s = 0; s < spawnTotal; s++) {
        const anchorIdx = Math.floor(Math.random() * wispCount)
        const a = this.wingAndTailAnchors[anchorIdx]
        const pIdx = this.trailCursor
        this.trailCursor = (this.trailCursor + 1) % this.maxTrails

        const bx = this.wispPositions[anchorIdx * 3]
        const by = this.wispPositions[anchorIdx * 3 + 1]
        const bz = this.wispPositions[anchorIdx * 3 + 2]

        const idx3 = pIdx * 3
        this.trailPos[idx3] = bx + (Math.random() - 0.5) * 0.09 * scale
        this.trailPos[idx3 + 1] = by + (Math.random() - 0.5) * 0.09 * scale
        this.trailPos[idx3 + 2] = bz + (Math.random() - 0.5) * 0.09 * scale

        const backSpeed =
          (a.kind === 'tail' ? 1.25 : 0.85) +
          this.smoothWingEnergy * 0.8 +
          burst * 1.05 +
          thrustBoost * 0.85
        const spread = 0.28 + burst * 0.48 + this.smoothWingEnergy * 0.18 + thrustBoost * 0.22
        const fvx = flightVel ? THREE.MathUtils.clamp(flightVel.x, -4.5, 4.5) : 0
        const fvy = flightVel ? THREE.MathUtils.clamp(flightVel.y, -4.5, 4.5) : 0
        const fvz = flightVel ? THREE.MathUtils.clamp(flightVel.z, -3.5, 3.5) : 0
        // Sparks shed strictly from wingtips/tail inherit inverse 3D flight wake momentum
        this.trailVel[idx3] =
          -this.tmpForward.x * backSpeed -
          fvx * 0.48 +
          (Math.random() - 0.5) * spread
        this.trailVel[idx3 + 1] =
          -this.tmpForward.y * backSpeed -
          fvy * 0.44 +
          0.22 +
          (Math.random() - 0.5) * spread
        this.trailVel[idx3 + 2] =
          -this.tmpForward.z * backSpeed -
          fvz * 0.42 +
          (Math.random() - 0.5) * spread

        this.trailAge[pIdx] = 0
        this.trailLifetime[pIdx] = 0.76 + Math.random() * 0.92 + thrustBoost * 0.28
        this.trailLifeNorm[pIdx] = 0.002
        this.trailSizes[pIdx] = (0.38 + Math.random() * 0.56 + burst * 0.26 + thrustBoost * 0.14) * scale
        this.trailHeat[pIdx] = THREE.MathUtils.clamp(
          0.48 + this.smoothWingEnergy * 0.42 + burst * 0.35 + thrustBoost * 0.25,
          0,
          1
        )
        liveTrails++
      }
    }
    this.activeTrailCount = liveTrails

    this.trailGeo.attributes.position.needsUpdate = true
    this.trailGeo.attributes.aLifeNorm.needsUpdate = true
    this.trailGeo.attributes.aSize.needsUpdate = true
    this.trailGeo.attributes.aHeat.needsUpdate = true
    this.trailMat.uniforms.uTime.value = elapsed

    // Layer 4: Subtle Localized Heat Shimmer (restrained Phoenix Orange aura — zero chest disk washout)
    const maxS = this.shimmerSizes.length
    const sCount = Math.min(this.shimmerAnchors.length, maxS)
    for (let i = 0; i < maxS; i++) {
      if (i >= sCount || !visibleNow) {
        this.shimmerAlphas[i] = 0
        continue
      }
      const sa = this.shimmerAnchors[i]
      sa.bone.getWorldPosition(this.tmpAnchorPos)
      this.shimmerPos[i * 3] = this.tmpAnchorPos.x
      this.shimmerPos[i * 3 + 1] = this.tmpAnchorPos.y
      this.shimmerPos[i * 3 + 2] = this.tmpAnchorPos.z
      this.shimmerSizes[i] = (i === 0 ? 1.05 : 0.72) * scale
      this.shimmerAlphas[i] = (i === 0 ? 0.052 : 0.042) * this.smoothShimmer
    }

    this.shimmerGeo.attributes.position.needsUpdate = true
    this.shimmerGeo.attributes.aSize.needsUpdate = true
    this.shimmerGeo.attributes.aAlpha.needsUpdate = true
    this.shimmerMat.uniforms.uTime.value = elapsed

    // Layer 5: Solar Shockwave Ring
    if (this.shockwaveProgress < 1.0 && visibleNow) {
      this.shockwaveProgress = Math.min(1.0, this.shockwaveProgress + dt * 0.68)
      this.shockwaveMesh.visible = true
      this.shockwaveMesh.position.copy(this.tmpChest)
      this.shockwaveMesh.quaternion.copy(camera.quaternion)
      this.shockwaveMesh.scale.setScalar(scale * (0.9 + this.shockwaveProgress * 0.72))
      this.shockwaveMat.uniforms.uProgress.value = this.shockwaveProgress
      this.shockwaveMat.uniforms.uStrength.value = this.shockwaveStrength * visFade
    } else {
      this.shockwaveMesh.visible = false
    }

    const ignitionTrigger = this.pendingIgnitionTrigger
    this.pendingIgnitionTrigger = 0

    this.fireOutput.fireIntensity = this.smoothFireIntensity
    this.fireOutput.wingFireScale = this.smoothWingFireScale
    this.fireOutput.tailFireScale = this.smoothTailFireScale
    this.fireOutput.trailRate = this.smoothTrailRate
    this.fireOutput.shimmerAlpha = this.smoothShimmer
    this.fireOutput.takeoffBurst = this.takeoffBurst
    this.fireOutput.wingEnergy = this.smoothWingEnergy
    this.fireOutput.wingBeatTrigger = wingBeatTrigger
    this.fireOutput.ignitionTrigger = ignitionTrigger

    return this.fireOutput
  }

  public dispose(): void {
    this.ribbonGeo.dispose()
    this.ribbonMat.dispose()
    this.wispGeo.dispose()
    this.wispMat.dispose()
    this.trailGeo.dispose()
    this.trailMat.dispose()
    this.shimmerGeo.dispose()
    this.shimmerMat.dispose()
    this.shockwaveGeo.dispose()
    this.shockwaveMat.dispose()
    this.group.clear()
  }
}
