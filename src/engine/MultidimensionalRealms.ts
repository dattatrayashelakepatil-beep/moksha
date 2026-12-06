import * as THREE from 'three'
import { getPhoenixSplinePoint, type RealmWeights } from './CinematicFlightTimeline'
import type { QualityTier, ViewportTier } from './types'

interface FeatherMonolithRecord {
  basePos: THREE.Vector3
  baseRot: THREE.Euler
  scale: THREE.Vector3
  spinSpeed: number
  bobPhase: number
  bobAmp: number
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

/**
 * Builds a sculptural, tapered, gently curved 3D Phoenix Feather Monolith geometry.
 * Designed for InstancedMesh rendering during Env B (The Vertical Ascension).
 */
function createFeatherMonolithGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(0, -1.6)
  shape.bezierCurveTo(0.36, -1.05, 0.56, -0.1, 0.34, 1.05)
  shape.bezierCurveTo(0.22, 1.55, 0.08, 1.95, 0, 2.25)
  shape.bezierCurveTo(-0.08, 1.95, -0.22, 1.55, -0.34, 1.05)
  shape.bezierCurveTo(-0.56, -0.1, -0.36, -1.05, 0, -1.6)

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 2,
    curveSegments: 10,
  })
  geo.center()

  // Subtle organic feather camber along Z so light catches sculptural bevels as monoliths rotate
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const camber = Math.sin((y / 2.25) * 1.15) * 0.16 - x * x * 0.24
    pos.setZ(i, z + camber)
  }
  geo.computeVertexNormals()
  return geo
}

/**
 * MOKSHA X — Multidimensional 3D Flight Realms
 *
 * Renders the 5 continuous spatial environments along the deterministic 3D spline:
 * - Env A: Ember Corridor (depth-layered drifting ember & forest-gold filaments)
 * - Env B: Vertical Ascension (rotating sculptural 3D Phoenix feather monoliths via InstancedMesh)
 * - Env C: Spatial Passage (curved multidimensional golden meridian rings & light streaks)
 * - Env D: The Descent (drifting volcanic ash veil + rising molten-gold updraft)
 * - Env E: The Final Expanse (expansive golden horizon disc & Midnight Forest reflection plane)
 * Plus subtle physical 3D anchor halos marking each floating festival card's world position.
 */
export class MultidimensionalRealms {
  public readonly group = new THREE.Group()

  // Env B: Vertical Ascension sculptural feather monoliths
  private readonly featherMesh: THREE.InstancedMesh
  private readonly featherGeo: THREE.BufferGeometry
  private readonly featherMat: THREE.MeshStandardMaterial
  private readonly featherRecords: FeatherMonolithRecord[] = []
  private readonly featherCount: number

  // Env C: Spatial Passage multidimensional rings & light streaks
  private readonly ringMesh: THREE.InstancedMesh
  private readonly ringGeo: THREE.BufferGeometry
  private readonly ringMat: THREE.MeshStandardMaterial
  private readonly streakMesh: THREE.InstancedMesh
  private readonly streakGeo: THREE.BufferGeometry
  private readonly streakMat: THREE.MeshBasicMaterial

  // Env A & D: Corridor ember & ash particle streams
  private readonly corridorPoints: THREE.Points
  private readonly corridorGeo: THREE.BufferGeometry
  private readonly corridorMat: THREE.ShaderMaterial
  private readonly corridorMaxCount: number

  // Env E: Final Expanse golden horizon
  private readonly horizonDisc: THREE.Mesh
  private readonly horizonGeo: THREE.BufferGeometry
  private readonly horizonMat: THREE.ShaderMaterial

  // Pre-allocated scratch math objects (zero per-frame heap allocations)
  private readonly dummy = new THREE.Object3D()
  private readonly tmpPos = new THREE.Vector3()
  private readonly tmpNext = new THREE.Vector3()
  private readonly tmpTan = new THREE.Vector3()
  private readonly tmpQuat = new THREE.Quaternion()
  private readonly tmpAxisZ = new THREE.Vector3(0, 0, 1)

  constructor(viewportTier: ViewportTier, qualityTier: QualityTier) {
    this.group.name = 'MokshaMultidimensionalRealms'
    const isReduced = viewportTier !== 'desktop' || qualityTier === 'performance'

    // =========================================================================
    // 1. ENV B — VERTICAL ASCENSION: Sculptural 3D Feather Monoliths (InstancedMesh)
    // =========================================================================
    this.featherCount = isReduced ? 24 : 42
    this.featherGeo = createFeatherMonolithGeometry()
    this.featherMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#071A0F'), // Charred Midnight Forest obsidian-emerald
      emissive: new THREE.Color('#5A3A18'), // Subtle antique bronze rim warmth
      emissiveIntensity: 0.18,
      metalness: 0.82,
      roughness: 0.28,
      transparent: true,
      opacity: 0.94,
    })
    this.featherMesh = new THREE.InstancedMesh(this.featherGeo, this.featherMat, this.featherCount)
    this.featherMesh.frustumCulled = false

    const tintColor = new THREE.Color()
    const forestCol = new THREE.Color('#092715')
    const emeraldCol = new THREE.Color('#10532B')
    const goldCol = new THREE.Color('#A98743')
    const copperCol = new THREE.Color('#914B2C')

    for (let i = 0; i < this.featherCount; i++) {
      const frac = i / Math.max(this.featherCount - 1, 1)
      // Placed along the Vertical Ascension segment [0.575 .. 0.725]
      const splineT = 0.575 + frac * 0.15
      getPhoenixSplinePoint(splineT, this.tmpPos)

      const spiralAngle = i * 1.18 + seededRand(i * 3.1) * 0.45
      const radius = 5.4 + seededRand(i * 7.3) * 8.2
      const bx = this.tmpPos.x + Math.cos(spiralAngle) * radius
      const by = this.tmpPos.y + (seededRand(i * 5.7) - 0.5) * 6.5
      const bz = this.tmpPos.z + Math.sin(spiralAngle) * radius * 0.72

      const sY = 0.95 + seededRand(i * 11.9) * 1.65
      const sXZ = 0.72 + seededRand(i * 13.7) * 0.85

      const rec: FeatherMonolithRecord = {
        basePos: new THREE.Vector3(bx, by, bz),
        baseRot: new THREE.Euler(
          (seededRand(i * 17.1) - 0.5) * 0.45,
          spiralAngle + Math.PI * 0.5,
          (seededRand(i * 19.3) - 0.5) * 0.35
        ),
        scale: new THREE.Vector3(sXZ, sY, sXZ),
        spinSpeed: (seededRand(i * 23.1) > 0.5 ? 1 : -1) * (0.14 + seededRand(i * 29.7) * 0.24),
        bobPhase: seededRand(i * 31.3) * Math.PI * 2,
        bobAmp: 0.25 + seededRand(i * 37.9) * 0.45,
      }
      this.featherRecords.push(rec)

      // Palette blend: Midnight Forest, Deep Emerald, Antique Gold, Burnt Copper
      const rCol = seededRand(i * 41.7)
      if (rCol < 0.36) {
        tintColor.copy(forestCol).lerp(emeraldCol, seededRand(i * 43.1))
      } else if (rCol < 0.74) {
        tintColor.copy(emeraldCol).lerp(goldCol, 0.45 + seededRand(i * 47.3) * 0.45)
      } else {
        tintColor.copy(copperCol).lerp(goldCol, seededRand(i * 53.9) * 0.65)
      }
      this.featherMesh.setColorAt(i, tintColor)
    }
    if (this.featherMesh.instanceColor) {
      this.featherMesh.instanceColor.needsUpdate = true
    }
    this.group.add(this.featherMesh)

    // =========================================================================
    // 2. ENV C — SPATIAL PASSAGE: Multidimensional Meridian Rings & Light Streaks
    // =========================================================================
    const ringCount = isReduced ? 10 : 16
    this.ringGeo = new THREE.TorusGeometry(6.8, 0.042, 8, 56)
    this.ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D3BA7A'),
      emissive: new THREE.Color('#A98743'),
      emissiveIntensity: 0.56,
      metalness: 0.88,
      roughness: 0.22,
      transparent: true,
      opacity: 0.56,
    })
    this.ringMesh = new THREE.InstancedMesh(this.ringGeo, this.ringMat, ringCount)
    this.ringMesh.frustumCulled = false

    for (let i = 0; i < ringCount; i++) {
      const frac = i / Math.max(ringCount - 1, 1)
      const t0 = 0.695 + frac * 0.135
      getPhoenixSplinePoint(t0, this.tmpPos)
      getPhoenixSplinePoint(Math.min(1, t0 + 0.008), this.tmpNext)
      this.tmpTan.subVectors(this.tmpNext, this.tmpPos).normalize()
      this.tmpQuat.setFromUnitVectors(this.tmpAxisZ, this.tmpTan)

      const ringScale = 0.82 + Math.sin(frac * Math.PI) * 0.58 + (i % 2 === 0 ? 0.12 : -0.08)
      this.dummy.position.copy(this.tmpPos)
      this.dummy.quaternion.copy(this.tmpQuat)
      this.dummy.scale.set(ringScale, ringScale * 0.88, 1.0)
      this.dummy.updateMatrix()
      this.ringMesh.setMatrixAt(i, this.dummy.matrix)
    }
    this.ringMesh.instanceMatrix.needsUpdate = true
    this.group.add(this.ringMesh)

    // Longitudinal golden light streaks along the Spatial Passage curve
    const streakCount = isReduced ? 28 : 54
    this.streakGeo = new THREE.CylinderGeometry(0.016, 0.016, 5.2, 5, 1, true)
    this.streakGeo.rotateX(Math.PI * 0.5)
    this.streakMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#D3BA7A'),
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.streakMesh = new THREE.InstancedMesh(this.streakGeo, this.streakMat, streakCount)
    this.streakMesh.frustumCulled = false

    for (let i = 0; i < streakCount; i++) {
      const frac = seededRand(i * 61.3)
      const t0 = 0.68 + frac * 0.165
      getPhoenixSplinePoint(t0, this.tmpPos)
      getPhoenixSplinePoint(Math.min(1, t0 + 0.01), this.tmpNext)
      this.tmpTan.subVectors(this.tmpNext, this.tmpPos).normalize()
      this.tmpQuat.setFromUnitVectors(this.tmpAxisZ, this.tmpTan)

      const ang = seededRand(i * 67.1) * Math.PI * 2
      const rad = 4.6 + seededRand(i * 71.9) * 5.8
      this.dummy.position.set(
        this.tmpPos.x + Math.cos(ang) * rad,
        this.tmpPos.y + Math.sin(ang) * rad * 0.78,
        this.tmpPos.z
      )
      this.dummy.quaternion.copy(this.tmpQuat)
      this.dummy.scale.set(1, 1, 0.7 + seededRand(i * 73.7) * 1.4)
      this.dummy.updateMatrix()
      this.streakMesh.setMatrixAt(i, this.dummy.matrix)
    }
    this.streakMesh.instanceMatrix.needsUpdate = true
    this.group.add(this.streakMesh)

    // =========================================================================
    // 3. ENV A & D — CORRIDOR EMBER & VOLCANIC ASH STREAMS ALONG ENTIRE SPLINE
    // =========================================================================
    this.corridorMaxCount = isReduced ? 420 : 880
    this.corridorGeo = new THREE.BufferGeometry()
    const positions = new Float32Array(this.corridorMaxCount * 3)
    const seeds = new Float32Array(this.corridorMaxCount)
    const sizes = new Float32Array(this.corridorMaxCount)
    const modes = new Float32Array(this.corridorMaxCount) // 0 = ember, 1 = ash/forest gold

    for (let i = 0; i < this.corridorMaxCount; i++) {
      const frac = seededRand(i * 83.1 + 1.7)
      const splineT = 0.04 + frac * 0.94
      getPhoenixSplinePoint(splineT, this.tmpPos)

      const ang = seededRand(i * 89.7) * Math.PI * 2
      const rad = 2.6 + Math.pow(seededRand(i * 97.3), 0.72) * 14.5
      positions[i * 3 + 0] = this.tmpPos.x + Math.cos(ang) * rad
      positions[i * 3 + 1] = this.tmpPos.y + Math.sin(ang) * rad * 0.74
      positions[i * 3 + 2] = this.tmpPos.z + (seededRand(i * 101.9) - 0.5) * 9.0

      seeds[i] = seededRand(i * 107.3)
      sizes[i] = 1.6 + seededRand(i * 113.1) * 4.4
      modes[i] = splineT > 0.78 && splineT < 0.92 ? (seededRand(i * 127.7) > 0.42 ? 1.0 : 0.0) : seededRand(i * 131.9) > 0.72 ? 1.0 : 0.0
    }

    this.corridorGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this.corridorGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    this.corridorGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    this.corridorGeo.setAttribute('aMode', new THREE.BufferAttribute(modes, 1))

    this.corridorMat = new THREE.ShaderMaterial({
      name: 'MokshaCorridorEmbers',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uIntensity: { value: 0.85 },
        uDescentWeight: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        attribute float aSize;
        attribute float aMode;

        varying float vAlpha;
        varying float vMode;
        varying float vSeed;

        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uIntensity;
        uniform float uDescentWeight;

        void main() {
          vec3 pos = position;
          float t = uTime * (0.35 + aSeed * 0.55) + aSeed * 31.4;
          pos.x += sin(t) * 0.55;
          pos.y += cos(t * 0.82) * 0.42 + mix(0.35, -0.85, aMode) * sin(uTime * 0.28 + aSeed * 12.0);
          pos.z += sin(t * 0.45) * 0.35;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          float dist = -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;

          float nearFade = smoothstep(1.2, 4.5, dist);
          float farFade = 1.0 - smoothstep(26.0, 62.0, dist);
          float flicker = 0.55 + 0.45 * sin(uTime * (1.8 + aSeed * 2.6) + aSeed * 41.0);
          vAlpha = nearFade * farFade * flicker * uIntensity * (1.0 + uDescentWeight * 0.35);
          vMode = aMode;
          vSeed = aSeed;

          gl_PointSize = min(28.0, aSize * uPixelRatio * (22.0 / max(dist, 1.2)));
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vMode;
        varying float vSeed;

        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float soft = exp(-d * 6.8);

          vec3 burntCopper = vec3(0.76, 0.32, 0.14);
          vec3 antiqueGold = vec3(0.95, 0.72, 0.34);
          vec3 champagne = vec3(1.18, 0.96, 0.62);
          vec3 emeraldAsh = vec3(0.18, 0.42, 0.24);

          vec3 emberCol = mix(burntCopper, antiqueGold, smoothstep(0.15, 0.7, vSeed));
          emberCol = mix(emberCol, champagne, smoothstep(0.65, 0.96, soft));
          vec3 ashCol = mix(emeraldAsh, antiqueGold * 0.72, smoothstep(0.2, 0.85, vSeed));

          vec3 col = mix(emberCol, ashCol, vMode * 0.78);
          gl_FragColor = vec4(col, soft * vAlpha);
        }
      `,
    })

    this.corridorPoints = new THREE.Points(this.corridorGeo, this.corridorMat)
    this.corridorPoints.frustumCulled = false
    this.group.add(this.corridorPoints)

    // =========================================================================
    // 4. ENV E — FINAL EXPANSE: Golden Horizon Celestial Arc
    // =========================================================================
    this.horizonGeo = new THREE.PlaneGeometry(115, 58, 1, 1)
    this.horizonMat = new THREE.ShaderMaterial({
      name: 'MokshaFinalHorizon',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uReveal;

        void main() {
          // Center the majestic golden crescent arc behind/above the Phoenix, keeping the lower typography band deep & high-contrast
          vec2 p = (vUv - vec2(0.5, 0.50)) * vec2(1.85, 1.0);
          float r = length(p);

          float core = exp(-r * 4.2) * 0.45;
          float halo = exp(-r * 1.65) * 0.38;
          float horizonBand = exp(-abs(vUv.y - 0.50) * 14.0) * exp(-abs(vUv.x - 0.5) * 2.1) * 0.48;
          float arcRing = exp(-abs(r - 0.42) * 32.0) * smoothstep(-0.04, 0.24, p.y) * 0.68;
          float shimmer = 0.93 + 0.07 * sin(uTime * 0.7 + p.x * 5.0);

          // Dampen bottom third so MOKSHA X title and buttons always read with museum-grade contrast
          float lowerDamp = smoothstep(0.18, 0.48, vUv.y);

          vec3 forestMist = vec3(0.05, 0.22, 0.11);
          vec3 antiqueGold = vec3(0.62, 0.46, 0.19);
          vec3 champagne = vec3(0.88, 0.76, 0.48);

          vec3 col = forestMist * halo * 0.75;
          col += antiqueGold * (horizonBand + halo * 0.62 + arcRing * 0.95);
          col += champagne * (core * 0.58 + arcRing * 0.52);

          float edgeFade = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x) *
                           smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
          float alpha = clamp((core + halo * 0.6 + horizonBand * 0.65 + arcRing) * edgeFade * lowerDamp * shimmer * uReveal, 0.0, 0.78);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
    this.horizonDisc = new THREE.Mesh(this.horizonGeo, this.horizonMat)
    this.horizonDisc.position.set(0, 8.2, -214.0)
    this.group.add(this.horizonDisc)
  }

  public setPixelRatio(dpr: number): void {
    this.corridorMat.uniforms.uPixelRatio.value = dpr
  }

  public setQualityScale(scale: number): void {
    const count = Math.max(80, Math.round(this.corridorMaxCount * scale))
    this.corridorGeo.setDrawRange(0, count)
  }

  public update(
    elapsedTime: number,
    inJourneyZone: boolean,
    weights: RealmWeights,
    prefersReducedMotion: boolean
  ): void {
    this.group.visible = inJourneyZone
    if (!inJourneyZone) return

    const motionScale = prefersReducedMotion ? 0.18 : 1.0

    // Animate sculptural feather monoliths during Vertical Ascension
    const ascentVisible = weights.verticalAscension > 0.015 || weights.emberCorridor > 0.02
    this.featherMesh.visible = ascentVisible
    if (ascentVisible) {
      this.featherMat.opacity = THREE.MathUtils.clamp(
        0.2 + weights.verticalAscension * 0.78,
        0.18,
        0.95
      )
      this.featherMat.emissiveIntensity = 0.14 + weights.verticalAscension * 0.16

      for (let i = 0; i < this.featherCount; i++) {
        const rec = this.featherRecords[i]
        this.dummy.position.set(
          rec.basePos.x,
          rec.basePos.y + Math.sin(elapsedTime * 0.65 * motionScale + rec.bobPhase) * rec.bobAmp,
          rec.basePos.z
        )
        this.dummy.rotation.set(
          rec.baseRot.x,
          rec.baseRot.y + elapsedTime * rec.spinSpeed * motionScale,
          rec.baseRot.z + Math.sin(elapsedTime * 0.4 * motionScale + rec.bobPhase) * 0.08
        )
        this.dummy.scale.copy(rec.scale)
        this.dummy.updateMatrix()
        this.featherMesh.setMatrixAt(i, this.dummy.matrix)
      }
      this.featherMesh.instanceMatrix.needsUpdate = true
    }

    // Spatial Passage rings & light streaks
    const passageVis = weights.spatialPassage > 0.015 || weights.verticalAscension > 0.08
    this.ringMesh.visible = passageVis
    this.streakMesh.visible = passageVis
    if (passageVis) {
      const pStrength = THREE.MathUtils.clamp(weights.spatialPassage * 1.1, 0.12, 0.78)
      this.ringMat.opacity = pStrength * 0.56
      this.ringMat.emissiveIntensity = 0.36 + weights.spatialPassage * 0.42
      this.streakMat.opacity = pStrength * 0.44
    }

    // Corridor embers & descent ash streams
    this.corridorMat.uniforms.uTime.value = elapsedTime * motionScale
    this.corridorMat.uniforms.uIntensity.value =
      0.58 + weights.emberCorridor * 0.36 + weights.descent * 0.42
    this.corridorMat.uniforms.uDescentWeight.value = weights.descent

    // Final Expanse golden horizon
    const horizonVis = weights.finalExpanse > 0.01 || weights.descent > 0.08
    this.horizonDisc.visible = horizonVis
    if (horizonVis) {
      this.horizonMat.uniforms.uTime.value = elapsedTime * motionScale
      this.horizonMat.uniforms.uReveal.value = THREE.MathUtils.clamp(
        weights.finalExpanse * 1.05 + weights.descent * 0.25,
        0,
        1
      )
    }
  }

  public dispose(): void {
    this.featherGeo.dispose()
    this.featherMat.dispose()
    this.ringGeo.dispose()
    this.ringMat.dispose()
    this.streakGeo.dispose()
    this.streakMat.dispose()
    this.corridorGeo.dispose()
    this.corridorMat.dispose()
    this.horizonGeo.dispose()
    this.horizonMat.dispose()
  }
}
