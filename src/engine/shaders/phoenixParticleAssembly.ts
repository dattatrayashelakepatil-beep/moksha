import * as THREE from 'three'
import type { ViewportTier } from '../types'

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
 * so particles seamlessly morph from incandescent cosmic embers into the exact
 * feather pigments right as the real Phoenix mesh materializes underneath.
 */
function resolveMaterialSamplingMeta(matName: string): {
  orderBias: number
  heatBias: number
  importance: number
  rgb: [number, number, number]
} {
  switch (matName) {
    case 'RW_Eye_Orange':
      return { orderBias: 0.12, heatBias: 1.0, importance: 3.4, rgb: [1.45, 0.95, 0.24] }
    case 'RW_Beak':
      return { orderBias: 0.16, heatBias: 0.72, importance: 2.8, rgb: [0.78, 0.46, 0.2] }
    case 'RW_Face_Plumage':
      return { orderBias: 0.14, heatBias: 0.76, importance: 2.6, rgb: [0.74, 0.16, 0.16] }
    case 'MKX_Imperial_Crest':
      return { orderBias: 0.22, heatBias: 0.94, importance: 2.5, rgb: [1.18, 0.56, 0.18] }
    case 'RW_Plumage':
      return { orderBias: 0.08, heatBias: 0.8, importance: 1.15, rgb: [0.62, 0.13, 0.15] }
    case 'RW_Feather':
    case 'MKX_Wing_Plumes':
      return { orderBias: 0.48, heatBias: 0.68, importance: 1.25, rgb: [0.88, 0.28, 0.14] }
    case 'RW_Feather_Fire':
      return { orderBias: 0.64, heatBias: 0.88, importance: 1.35, rgb: [1.18, 0.48, 0.14] }
    case 'MKX_Phoenix_V2_Plumage':
      return { orderBias: 0.28, heatBias: 0.82, importance: 1.35, rgb: [1.08, 0.42, 0.15] }
    case 'MKX_Tail_Streamers':
      return { orderBias: 0.72, heatBias: 0.92, importance: 1.85, rgb: [1.26, 0.62, 0.18] }
    default:
      return { orderBias: 0.34, heatBias: 0.58, importance: 1.0, rgb: [0.68, 0.22, 0.14] }
  }
}

/**
 * Pose-Accurate GPU Surface-Sampled Particle-to-Phoenix Transformation System.
 *
 * Samples thousands of luminous particles directly from the actual loaded Phoenix GLB
 * mesh surface (supporting SkinnedMesh bone evaluation in the exact initial assembly pose
 * so the particle silhouette matches the live Phoenix to the millimeter).
 *
 * Coordinated 7-Stage Handoff:
 * 1. Cosmic cloud drifts gently in deep space
 * 2. Progressive attraction builds Head/Beak/Eyes -> Neck & Chest -> Wings -> Individual Feathers -> Tail
 * 3. Precision deceleration damps particle motion smoothly as points lock onto surface coordinates
 * 4. Particle brightness & colour transition smoothly into exact feather material pigments
 * 5. Real Phoenix mesh materializes core-outward via synchronized shader dissolve
 * 6. Settled particles softly shrink into surface plumage & release delicate residual micro-embers
 * 7. Zero popping, zero double silhouettes, zero abrupt switch
 */
export class PhoenixParticleAssembly {
  public readonly points: THREE.Points
  private geometry: THREE.BufferGeometry
  private material: THREE.ShaderMaterial
  private maxParticleCount: number
  private baseOffset: THREE.Vector3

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
        uPixelRatio: { value: pixelRatio },
        uMaxPointSize: { value: Math.min(maxPointSize, 38) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aScatter;
        attribute vec3 aTargetColor;
        attribute float aOrder;
        attribute float aHeat;
        attribute float aSize;
        attribute float aSeed;

        uniform float uTime;
        uniform float uProgress;
        uniform float uVisibility;
        uniform float uHandoff;
        uniform float uPixelRatio;
        uniform float uMaxPointSize;
        uniform float uMobileBoost;

        varying vec3 vTargetColor;
        varying float vHeat;
        varying float vSettle;
        varying float vAlpha;
        varying float vLockFlash;

        void main() {
          // Progressive anatomical assembly:
          // Core & Head/Beak/Eyes crystallize first (aOrder ~0.08..0.24),
          // then Neck/Chest, then Broad Wings, Individual Feathers, and Flowing Tail (aOrder ~0.48..0.85)
          float localStart = aOrder * 0.44;
          float localEnd = min(0.96, localStart + 0.48);
          float tRaw = clamp((uProgress - localStart) / max(localEnd - localStart, 0.001), 0.0, 1.0);

          // Quintic precision arrival damping: glides fast from space, slows cleanly onto exact surface point
          float invRaw = 1.0 - tRaw;
          float ease = 1.0 - invRaw * invRaw * invRaw * (1.0 + 0.35 * invRaw);
          ease = clamp(ease, 0.0, 1.0);
          float inv = 1.0 - ease;

          // Organic swirling cosmic vortex trajectory that resolves smoothly into the Phoenix mesh
          float swirlAngle = inv * (2.3 + aSeed * 2.1) + uTime * (0.36 + aSeed * 0.28) * inv;
          float cs = cos(swirlAngle);
          float sn = sin(swirlAngle);
          vec3 rotatedScatter = vec3(
            aScatter.x * cs - aScatter.z * sn,
            aScatter.y + sin(uTime * 1.15 + aSeed * 12.56) * 0.38 * inv,
            aScatter.x * sn + aScatter.z * cs
          );

          // Subtle gentle upward buoyancy when cosmic particles drift idle (uProgress near 0)
          vec3 driftOffset = vec3(
            sin(uTime * 0.55 + aSeed * 19.0) * 0.22,
            cos(uTime * 0.48 + aSeed * 14.0) * 0.18,
            sin(uTime * 0.42 + aSeed * 11.0) * 0.16
          ) * inv;

          // Graceful parabolic glide arc into feather tips
          vec3 arcOffset = vec3(0.0, sin(tRaw * 3.14159265) * 0.32 * (0.35 + aSeed * 0.65), 0.0) * inv;

          // Final 18% of particles softly detach as delicate atmospheric embers during handoff
          float isResidualEmber = step(0.82, aSeed);
          float releaseT = smoothstep(0.35, 1.0, uHandoff) * isResidualEmber;
          vec3 releaseDrift = vec3(
            (aSeed - 0.91) * 3.4,
            0.48 + (aSeed - 0.82) * 3.2,
            -0.35 * releaseT
          ) * releaseT * releaseT;

          vec3 assembledPos = position + rotatedScatter * pow(max(inv, 0.0001), 1.42) + driftOffset + arcOffset + releaseDrift;

          // Gentle golden lock shimmer as each particle settles onto the exact mesh surface
          float lockDelta = (tRaw - 0.88) * 7.2;
          float lockFlash = exp(-(lockDelta * lockDelta)) * (1.0 - uHandoff * 0.75);
          vLockFlash = lockFlash;
          vTargetColor = aTargetColor;
          vHeat = clamp(aHeat + lockFlash * 0.28, 0.0, 1.0);
          vSettle = smoothstep(0.62, 0.98, tRaw);

          // Coordinated dissolve: surface-locked particles dissolve smoothly into the emerging GLB
          // right after their zone solidifies, while residual micro-embers linger briefly into the cosmos
          float zoneFadeStart = clamp(aOrder * 0.36 + 0.08, 0.0, 0.55);
          float surfaceDissolve = 1.0 - smoothstep(zoneFadeStart, zoneFadeStart + 0.52, uHandoff);
          float emberDissolve = 1.0 - smoothstep(0.55, 1.0, uHandoff);
          float handoffAlpha = mix(surfaceDissolve, emberDissolve * 0.72, isResidualEmber);

          // Richly visible thousands of distinct drifting 3D particles from scroll = 0;
          // gently attenuate additive density as points lock together so plumage stays sculpted copper & gold (zero whiteout!)
          float basePresence = mix(0.82, 0.96, smoothstep(0.0, 0.22, uProgress));
          float settleDamp = mix(1.0, 0.36, vSettle);
          vAlpha = uVisibility * basePresence * handoffAlpha * settleDamp * (0.68 + 0.32 * tRaw + lockFlash * 0.22);

          vec4 mvPosition = modelViewMatrix * vec4(assembledPos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float dist = max(-mvPosition.z, 0.45);
          // Particles tighten seamlessly from soft cosmic sparks to fine feather-scale glints as they lock
          float settledScale = mix(1.30, 0.50, ease) * (1.0 - 0.28 * uHandoff * (1.0 - isResidualEmber));
          float basePt = aSize * settledScale * uMobileBoost * (1.0 + lockFlash * 0.35);
          gl_PointSize = clamp((basePt * uPixelRatio * 42.0) / dist, 1.35, uMaxPointSize);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vTargetColor;
        varying float vHeat;
        varying float vSettle;
        varying float vAlpha;
        varying float vLockFlash;

        void main() {
          if (vAlpha < 0.008) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;

          float core = exp(-d * d * 26.0);
          float halo = exp(-d * d * 6.8) * 0.48;
          float shape = core + halo;

          // Opening particle universe palette calibrated strictly to MOKSHA X:
          // Burnt Orange (#A94312), Phoenix Orange (#D95C18), Bright Amber (#F2A33A), Molten Gold (#FFC15A), Warm White (#FFF0D6)
          vec3 burntOrange = vec3(0.76, 0.28, 0.08);
          vec3 phoenixOrange = vec3(0.96, 0.44, 0.12);
          vec3 moltenAmber = vec3(1.18, 0.78, 0.34);
          vec3 warmWhiteHot = vec3(1.85, 1.66, 1.32);

          vec3 flightCol = mix(burntOrange, phoenixOrange, smoothstep(0.10, 0.52, vHeat));
          flightCol = mix(flightCol, moltenAmber, smoothstep(0.48, 0.92, vHeat));

          // Smoothly transition into the actual Phoenix feather material colors as particles lock onto the surface!
          vec3 col = mix(flightCol, vTargetColor * 1.24, vSettle * 0.82);
          col = mix(col, warmWhiteHot, clamp(core * 0.48 * (1.0 - vSettle * 0.54) + vLockFlash * 0.36, 0.0, 1.0));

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

  private populateFromModelPose(modelRoot: THREE.Object3D, chestCenter: THREE.Vector3): void {
    const triangles = this.collectSurfaceTriangles(modelRoot, chestCenter)
    const { positions, scatters, targetColors, orders, heats, sizes, seeds } = this.sampleParticles(
      triangles,
      this.maxParticleCount,
      chestCenter
    )

    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this.geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatters, 3))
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
        const rad = Math.hypot(mx - chestCenter.x, (my - chestCenter.y) * 0.72, mz - chestCenter.z)
        const radialOrder = THREE.MathUtils.clamp(rad / 3.05, 0, 1)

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
          orderBias: THREE.MathUtils.clamp(meta.orderBias * 0.58 + radialOrder * 0.42, 0, 1),
          heatBias: THREE.MathUtils.clamp(meta.heatBias * 0.65 + (1 - radialOrder) * 0.35, 0, 1),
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
    const targetColors = new Float32Array(count * 3)
    const orders = new Float32Array(count)
    const heats = new Float32Array(count)
    const sizes = new Float32Array(count)
    const seeds = new Float32Array(count)

    if (triangles.length === 0) {
      return { positions, scatters, targetColors, orders, heats, sizes, seeds }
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

      // Expansive cosmic cloud distribution surrounding the Phoenix in deep space
      const theta = rand() * Math.PI * 2
      const phi = Math.acos(2 * rand() - 1)
      const radius = 2.4 + Math.pow(rand(), 0.72) * 5.8
      const dirX = px - chestCenter.x
      const dirY = py - chestCenter.y
      const dirZ = pz - chestCenter.z
      const dLen = Math.hypot(dirX, dirY, dirZ) || 1

      scatters[i * 3] =
        Math.sin(phi) * Math.cos(theta) * radius * 0.74 + (dirX / dLen) * radius * 0.48
      scatters[i * 3 + 1] =
        Math.cos(phi) * radius * 0.56 + (dirY / dLen) * radius * 0.28 + (rand() - 0.35) * 1.45
      scatters[i * 3 + 2] =
        Math.sin(phi) * Math.sin(theta) * radius * 0.68 + (dirZ / dLen) * radius * 0.38

      const colorJitter = 0.92 + rand() * 0.16
      targetColors[i * 3] = tri.r * colorJitter
      targetColors[i * 3 + 1] = tri.g * colorJitter
      targetColors[i * 3 + 2] = tri.b * colorJitter

      orders[i] = THREE.MathUtils.clamp(tri.orderBias + (rand() - 0.5) * 0.12, 0, 1)
      heats[i] = THREE.MathUtils.clamp(tri.heatBias + (rand() - 0.5) * 0.18, 0, 1)
      sizes[i] = 0.68 + Math.pow(rand(), 1.65) * 1.75
      seeds[i] = rand()
    }

    return { positions, scatters, targetColors, orders, heats, sizes, seeds }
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
   * @param progress 0.0 (scattered cosmic embers) -> 1.0 (locked exact Phoenix surface)
   * @param visibility 0.0 (hidden) -> 1.0 (active)
   * @param handoff 0.0 (pure particles) -> 1.0 (solid mesh fully revealed & residual embers dispersed)
   */
  public update(time: number, progress: number, visibility: number, handoff = 0): void {
    const active = visibility > 0.008 && handoff < 0.995
    this.points.visible = active
    if (!active) return
    this.material.uniforms.uTime.value = time
    this.material.uniforms.uProgress.value = THREE.MathUtils.clamp(progress, 0, 1)
    this.material.uniforms.uVisibility.value = THREE.MathUtils.clamp(visibility, 0, 1)
    this.material.uniforms.uHandoff.value = THREE.MathUtils.clamp(handoff, 0, 1)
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
