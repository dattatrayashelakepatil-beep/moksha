import * as THREE from 'three'
import type { BurnUniformHandle } from './shaders/burnDissolveShader'
import { SIMPLEX_NOISE_3D_GLSL } from './shaders/burnDissolveShader'

interface FeatherPlumeSpec {
  points: THREE.Vector3[]
  baseWidth: number
  midWidth: number
  tipWidth: number
  arch: number
  phase: number
  glowBias: number
}

/**
 * Builds a single tapered, doubly-curved 3D sculpted feather vane with central rachis ridge
 * so crown crest, brow ridges, neck hackles, and trailing tail streamers catch light from every angle.
 */
function buildSculptedFeatherGeometry(spec: FeatherPlumeSpec, lengthSegs = 16): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(spec.points)
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const cols = 3 // left barb edge, central rachis ridge, right barb edge
  const upRef = new THREE.Vector3(0, 1, 0)
  const side = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const pt = new THREE.Vector3()

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs
    curve.getPoint(t, pt)
    curve.getTangent(t, tangent).normalize()

    // Compute stable perpendicular frame
    if (Math.abs(tangent.dot(upRef)) > 0.94) {
      side.crossVectors(tangent, new THREE.Vector3(0, 0, 1)).normalize()
    } else {
      side.crossVectors(tangent, upRef).normalize()
    }
    normal.crossVectors(side, tangent).normalize()

    // Smooth feather width silhouette: narrow quill -> fuller mid vane -> sharp flame-tip taper
    const midEnv = Math.sin(Math.pow(t, 0.72) * Math.PI)
    const width =
      spec.baseWidth * (1 - t) * (1 - t) +
      spec.midWidth * midEnv +
      spec.tipWidth * t * (1 - t)
    const ridgeHeight = spec.arch * Math.sin(t * Math.PI)

    // Left edge (-1), center rachis (0), right edge (+1)
    for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1) // 0, 0.5, 1
      const s = (u - 0.5) * 2 // -1, 0, +1
      const archOffset = c === 1 ? ridgeHeight : -ridgeHeight * 0.35

      const vx = pt.x + side.x * (s * width) + normal.x * archOffset
      const vy = pt.y + side.y * (s * width) + normal.y * archOffset
      const vz = pt.z + side.z * (s * width) + normal.z * archOffset
      positions.push(vx, vy, vz)

      const nx = normal.x + side.x * s * 0.32
      const ny = normal.y + side.y * s * 0.32
      const nz = normal.z + side.z * s * 0.32
      const nl = Math.hypot(nx, ny, nz) || 1
      normals.push(nx / nl, ny / nl, nz / nl)
      uvs.push(u, t)
    }
  }

  for (let i = 0; i < lengthSegs; i++) {
    const row0 = i * cols
    const row1 = (i + 1) * cols
    // Left quad (col 0..1)
    indices.push(row0, row1, row0 + 1)
    indices.push(row0 + 1, row1, row1 + 1)
    // Right quad (col 1..2)
    indices.push(row0 + 1, row1 + 1, row0 + 2)
    indices.push(row0 + 2, row1 + 1, row1 + 2)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  return geo
}

/**
 * Custom PBR-harmonized glowing crimson/bronze/gold feather shader for bone-attached anatomical plumes.
 * Synchronizes seamlessly with the main Phoenix dissolve & fire energy uniforms.
 */
function createImperialPlumeMaterial(
  sharedUniforms: BurnUniformHandle,
  glowBias = 0.85,
  flutterAmp = 0.012
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'MokshaImperialPlume',
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uDissolve: sharedUniforms.uDissolve,
      uFireIntensity: sharedUniforms.uFireIntensity,
      uWingEnergy: sharedUniforms.uWingEnergy,
      uGlowBias: { value: glowBias },
      uFlutterAmp: { value: flutterAmp },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      uniform float uTime;
      uniform float uWingEnergy;
      uniform float uFlutterAmp;

      void main() {
        vUv = uv;
        vec3 pos = position;

        // Subtle aerodynamic flutter along outer half of plume (zero distortion at bone root)
        float flex = smoothstep(0.18, 1.0, uv.y);
        float speed = 4.6 + uWingEnergy * 3.8;
        float wave = sin(uTime * speed - uv.y * 5.2 + pos.x * 8.0) * uFlutterAmp * flex * (1.0 + uWingEnergy * 0.75);
        pos += normal * wave;

        vLocalPos = pos;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      uniform float uTime;
      uniform float uDissolve;
      uniform float uFireIntensity;
      uniform float uWingEnergy;
      uniform float uGlowBias;

      ${SIMPLEX_NOISE_3D_GLSL}

      void main() {
        // Tapered feather barb alpha cut with fine serrated edges (opaque depth via discard)
        float centerDist = abs(vUv.x - 0.5) * 2.0;
        float barbNotch = sin(vUv.y * 46.0 - centerDist * 6.0) * 0.055 * smoothstep(0.15, 0.9, vUv.y);
        float tipShape = smoothstep(1.0, 0.72, vUv.y);
        float silhouetteMask = (1.0 - centerDist) + barbNotch;
        if (silhouetteMask < mix(0.08, 0.22, 1.0 - tipShape) && vUv.y > 0.12) discard;

        // Dissolve sync (tips burn away first)
        if (uDissolve > 0.002) {
          float n = snoise3D(vLocalPos * 7.0 + vec3(0.0, -uTime * 0.5, 0.0)) * 0.5 + 0.5;
          float burnField = n * 0.52 + (1.0 - vUv.y) * 0.62;
          float threshold = uDissolve * 1.16;
          if (burnField < threshold) discard;
          float edge = threshold + 0.14 - burnField;
          if (edge > 0.0) {
            float tEdge = clamp(edge / 0.14, 0.0, 1.0);
            vec3 hot = mix(vec3(2.2, 0.38, 0.04), vec3(3.4, 1.85, 0.45), tEdge);
            gl_FragColor = vec4(hot, 1.0);
            return;
          }
        }

        // Fine angled feather barb striation + luminous central rachis shaft
        float barbLines = sin((vUv.y * 78.0 - centerDist * 22.0)) * 0.5 + 0.5;
        float rachisD = centerDist * 6.5;
        float rachis = exp(-(rachisD * rachisD)) * (1.0 - vUv.y * 0.35);

        // Rich Obsidian-Crimson-Gold Phoenix palette:
        // Root: Deep Burgundy #421421 -> Mid: Crimson #A62935 -> Outer: Ember #FF6029 -> Tip: Molten Gold #FFB84A
        vec3 deepBurgundy = vec3(0.18, 0.032, 0.055);
        vec3 crimson = vec3(0.56, 0.095, 0.11);
        vec3 antiqueCopper = vec3(0.58, 0.31, 0.11);
        vec3 emberOrange = vec3(1.18, 0.34, 0.06);
        vec3 moltenGold = vec3(1.65, 0.96, 0.34);

        vec3 baseCol = mix(deepBurgundy, crimson, smoothstep(0.0, 0.48, vUv.y));
        baseCol = mix(baseCol, antiqueCopper, barbLines * 0.34 * smoothstep(0.15, 0.72, vUv.y));
        baseCol = mix(baseCol, emberOrange, smoothstep(0.46, 0.86, vUv.y) * (0.55 + 0.45 * uGlowBias));

        // Key + rim directional shading matching PhoenixEngine lighting rig
        vec3 n = normalize(gl_FrontFacing ? vNormalView : -vNormalView);
        vec3 v = normalize(vViewPos);
        vec3 keyDir = normalize(vec3(0.52, 0.68, 0.52));
        float diff = max(dot(n, keyDir), 0.0) * 0.85 + 0.32;
        float fresnel = pow(max(0.0001, 1.0 - max(dot(n, v), 0.0)), 2.4);

        vec3 lit = baseCol * diff;
        // Incandescent rachis + fiery tip ignition
        float tipFire = smoothstep(0.54, 0.98, vUv.y) * uGlowBias;
        float pulse = 0.78 + 0.22 * sin(uTime * 6.4 - vUv.y * 7.0) + uWingEnergy * 0.38;
        lit += mix(emberOrange, moltenGold, smoothstep(0.68, 1.0, vUv.y)) *
               (tipFire * 0.82 + rachis * 0.35 + fresnel * 0.42) *
               (0.45 + 0.75 * uFireIntensity) * pulse;

        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  })
}

export interface PhoenixAnatomyUpgradeHandle {
  dispose: () => void
  setVisible: (visible: boolean) => void
}

/**
 * Non-destructively augments the existing phoenix.glb skeleton with sculpted 3D anatomical plumes:
 * - Sweeping 5-plume Imperial Phoenix Crown Crest anchored to Head bone
 * - Fierce swept Brow-Ridge plumage framing the eyes
 * - Layered crimson-copper Neck Hackle Collar plumes on Neck2 & Neck1
 * - Tapered glowing trailing Tail Streamer plumes extending from Tail_Ribbon_3
 *
 * Original phoenix.glb file remains 100% untouched.
 */
export function attachPhoenixAnatomyUpgrade(
  modelRoot: THREE.Object3D,
  sharedUniforms: BurnUniformHandle,
  isMobile: boolean
): PhoenixAnatomyUpgradeHandle {
  const attachedGroups: THREE.Group[] = []
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []

  const headBone = modelRoot.getObjectByName('Head')
  const neck2Bone = modelRoot.getObjectByName('Neck2')
  const neck1Bone = modelRoot.getObjectByName('Neck1')
  const tailRibbon3 = modelRoot.getObjectByName('Tail_Ribbon_3')

  const crestMat = createImperialPlumeMaterial(sharedUniforms, 1.0, 0.011)
  const collarMat = createImperialPlumeMaterial(sharedUniforms, 0.62, 0.008)
  const streamerMat = createImperialPlumeMaterial(sharedUniforms, 1.15, 0.022)
  materials.push(crestMat, collarMat, streamerMat)

  const segs = isMobile ? 10 : 16

  // 1. HEAD: Imperial Crown Crest Plumes + Fierce Swept Brow Ridges
  // Calibrated from phoenix.glb binary bounds: Head bindPos=(0, 0.956, 0.281),
  // crown top y=+0.095, eyes=(±0.07, +0.048, +0.077), beak tip=(0, +0.02, +0.214).
  if (headBone) {
    const headGroup = new THREE.Group()
    headGroup.name = 'MokshaImperialHeadCrest'

    const crestSpecs: FeatherPlumeSpec[] = [
      // Central tall regal crown plume sweeping dramatically back
      {
        points: [
          new THREE.Vector3(0, 0.078, 0.055),
          new THREE.Vector3(0, 0.145, -0.025),
          new THREE.Vector3(0, 0.215, -0.175),
          new THREE.Vector3(0, 0.255, -0.355),
        ],
        baseWidth: 0.018,
        midWidth: 0.036,
        tipWidth: 0.006,
        arch: 0.012,
        phase: 0.0,
        glowBias: 1.0,
      },
      // Inner paired flanking crown plumes (L/R)
      ...([-1, 1] as const).map((s) => ({
        points: [
          new THREE.Vector3(s * 0.022, 0.074, 0.042),
          new THREE.Vector3(s * 0.052, 0.132, -0.04),
          new THREE.Vector3(s * 0.088, 0.184, -0.175),
          new THREE.Vector3(s * 0.118, 0.208, -0.31),
        ],
        baseWidth: 0.015,
        midWidth: 0.03,
        tipWidth: 0.005,
        arch: 0.01,
        phase: s * 0.4,
        glowBias: 0.95,
      })),
      // Fierce swept brow-ridge / ear-tuft plumes right above the eyes (L/R)
      ...([-1, 1] as const).map((s) => ({
        points: [
          new THREE.Vector3(s * 0.052, 0.06, 0.092),
          new THREE.Vector3(s * 0.088, 0.088, 0.012),
          new THREE.Vector3(s * 0.118, 0.114, -0.115),
          new THREE.Vector3(s * 0.142, 0.125, -0.23),
        ],
        baseWidth: 0.012,
        midWidth: 0.024,
        tipWidth: 0.004,
        arch: 0.008,
        phase: s * 0.8,
        glowBias: 0.9,
      })),
    ]

    for (const spec of crestSpecs) {
      const geo = buildSculptedFeatherGeometry(spec, segs)
      geometries.push(geo)
      const mesh = new THREE.Mesh(geo, crestMat)
      mesh.frustumCulled = false
      headGroup.add(mesh)
    }

    // Subtle burnished obsidian-bronze raptor beak ridge & hooked tip accent
    const beakShape = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.068, 0.095),
      new THREE.Vector3(0, 0.056, 0.165),
      new THREE.Vector3(0, 0.028, 0.222),
      new THREE.Vector3(0, -0.004, 0.236),
    ])
    const beakGeo = new THREE.TubeGeometry(beakShape, 12, 0.012, 6, false)
    // Taper tube radius cleanly toward the hooked raptor tip
    const bPos = beakGeo.attributes.position
    const ptTmp = new THREE.Vector3()
    for (let i = 0; i < bPos.count; i++) {
      const ringIdx = Math.floor(i / 7)
      const t = THREE.MathUtils.clamp(ringIdx / 12, 0, 1)
      beakShape.getPoint(t, ptTmp)
      const taper = 1.0 - t * 0.86
      bPos.setXYZ(
        i,
        ptTmp.x + (bPos.getX(i) - ptTmp.x) * taper * 0.72,
        ptTmp.y + (bPos.getY(i) - ptTmp.y) * taper,
        ptTmp.z + (bPos.getZ(i) - ptTmp.z) * taper
      )
    }
    beakGeo.computeVertexNormals()
    geometries.push(beakGeo)

    const beakMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2a1812'),
      emissive: new THREE.Color('#4a1c08'),
      emissiveIntensity: 0.24,
      roughness: 0.28,
      metalness: 0.62,
    })
    materials.push(beakMat)
    const beakRidge = new THREE.Mesh(beakGeo, beakMat)
    beakRidge.frustumCulled = false
    headGroup.add(beakRidge)

    headBone.add(headGroup)
    attachedGroups.push(headGroup)
  }

  // 2. NECK2 & NECK1: Swept Crimson-Bronze Hackle Collar Plumes (streamlines head -> chest silhouette)
  const neckBones = [
    { bone: neck2Bone, count: isMobile ? 4 : 6, scale: 1.0, yOff: 0.015 },
    { bone: neck1Bone, count: isMobile ? 4 : 6, scale: 1.25, yOff: 0.01 },
  ]
  for (const { bone, count, scale, yOff } of neckBones) {
    if (!bone) continue
    const neckGroup = new THREE.Group()
    neckGroup.name = `MokshaNeckHackles_${bone.name}`

    for (let i = 0; i < count; i++) {
      const frac = i / Math.max(count - 1, 1) // 0..1 across upper arc
      const angle = THREE.MathUtils.lerp(-Math.PI * 0.62, Math.PI * 0.62, frac)
      const sx = Math.sin(angle)
      const sy = Math.cos(angle)
      const r0 = 0.088 * scale
      const len = (0.2 + (1 - Math.abs(sx) * 0.25) * 0.08) * scale

      const spec: FeatherPlumeSpec = {
        points: [
          new THREE.Vector3(sx * r0, yOff + sy * r0 * 0.72, 0.02),
          new THREE.Vector3(sx * (r0 + 0.045 * scale), yOff + sy * (r0 + 0.04 * scale) * 0.75, -len * 0.45),
          new THREE.Vector3(sx * (r0 + 0.07 * scale), yOff + sy * (r0 + 0.05 * scale) * 0.65, -len),
        ],
        baseWidth: 0.02 * scale,
        midWidth: 0.036 * scale,
        tipWidth: 0.005,
        arch: 0.008 * scale,
        phase: i * 0.7,
        glowBias: 0.65,
      }

      const geo = buildSculptedFeatherGeometry(spec, isMobile ? 8 : 12)
      geometries.push(geo)
      const mesh = new THREE.Mesh(geo, collarMat)
      mesh.frustumCulled = false
      neckGroup.add(mesh)
    }

    bone.add(neckGroup)
    attachedGroups.push(neckGroup)
  }

  // 3. TAIL_RIBBON_3: Sculpted Molten Flowing Tail Streamers extending gracefully past the tip
  if (tailRibbon3) {
    const tailGroup = new THREE.Group()
    tailGroup.name = 'MokshaImperialTailStreamers'

    const streamerSpecs: FeatherPlumeSpec[] = [
      // Central extended molten tail ribbon (note: Tail_Ribbon_3 local +Y points down the tail length)
      {
        points: [
          new THREE.Vector3(0, 0.02, 0),
          new THREE.Vector3(0, 0.28, 0.03),
          new THREE.Vector3(0, 0.58, -0.02),
          new THREE.Vector3(0, 0.88, 0.04),
        ],
        baseWidth: 0.034,
        midWidth: 0.056,
        tipWidth: 0.008,
        arch: 0.012,
        phase: 0.2,
        glowBias: 1.15,
      },
      // Flanking graceful split streamers (L/R)
      ...([-1, 1] as const).map((s) => ({
        points: [
          new THREE.Vector3(s * 0.03, 0.0, 0),
          new THREE.Vector3(s * 0.11, 0.24, 0.02),
          new THREE.Vector3(s * 0.18, 0.5, -0.03),
          new THREE.Vector3(s * 0.22, 0.74, 0.03),
        ],
        baseWidth: 0.024,
        midWidth: 0.042,
        tipWidth: 0.006,
        arch: 0.009,
        phase: s * 0.6,
        glowBias: 1.05,
      })),
    ]

    for (const spec of streamerSpecs) {
      const geo = buildSculptedFeatherGeometry(spec, segs)
      geometries.push(geo)
      const mesh = new THREE.Mesh(geo, streamerMat)
      mesh.frustumCulled = false
      tailGroup.add(mesh)
    }

    tailRibbon3.add(tailGroup)
    attachedGroups.push(tailGroup)
  }

  return {
    setVisible(visible: boolean) {
      for (const g of attachedGroups) g.visible = visible
    },
    dispose() {
      for (const g of attachedGroups) {
        g.parent?.remove(g)
      }
      for (const geo of geometries) geo.dispose()
      for (const mat of materials) mat.dispose()
    },
  }
}
