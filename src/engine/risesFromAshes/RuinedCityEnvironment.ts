import * as THREE from 'three'
import { RUINED_BUILDING_OBSTACLES, TUNNEL_CONSTANTS } from './risesFromAshesLogic'

function seededRandom(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export class RuinedCityEnvironment {
  public readonly group = new THREE.Group()

  private readonly groundMat: THREE.ShaderMaterial
  private readonly ashMat: THREE.ShaderMaterial
  private readonly smokeMat: THREE.ShaderMaterial
  private readonly cityAmbient: THREE.HemisphereLight
  private readonly ruinMoonLight: THREE.DirectionalLight
  private readonly renewalSunLight: THREE.DirectionalLight
  private readonly centralEmberLight: THREE.PointLight

  private readonly geometries: THREE.BufferGeometry[] = []
  private readonly materials: THREE.Material[] = []

  constructor() {
    this.group.name = 'RisesFromAshes_RuinedCity'
    const rng = seededRandom(108941)

    // 1. Scarred obsidian ground with smoldering ember fissures
    const groundGeo = new THREE.PlaneGeometry(340, 340, 48, 48)
    groundGeo.rotateX(-Math.PI / 2)
    const posAttr = groundGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < posAttr.count; i++) {
      const gx = posAttr.getX(i)
      const gz = posAttr.getZ(i)
      const dist = Math.hypot(gx, gz)
      const basin = Math.min(1, dist / 95)
      const undulation =
        Math.sin(gx * 0.055) * Math.cos(gz * 0.055) * 0.65 +
        Math.sin(gx * 0.14 + gz * 0.09) * 0.28
      // Keep central plaza and north tunnel corridor relatively level
      const corridorFlat = gz < -48 && Math.abs(gx) < 20 ? 0.15 : 1.0
      const edgeRise = Math.pow(Math.max(0, basin - 0.62), 2) * 14.0 * corridorFlat
      posAttr.setY(i, undulation * Math.min(1, dist / 24) * corridorFlat + edgeRise)
    }
    groundGeo.computeVertexNormals()
    this.geometries.push(groundGeo)

    this.groundMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uEmberGlow: { value: 0.12 },
        uRenewal: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uEmberGlow;
        uniform float uRenewal;
        varying vec3 vWorldPos;
        varying vec3 vNormal;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec2 uv = vWorldPos.xz * 0.075;
          float n1 = noise(uv);
          float n2 = noise(uv * 2.6 + vec2(3.1, -1.7));
          float cracks = abs(n1 - 0.5) * 2.0;
          float fissure = smoothstep(0.065, 0.0, cracks) * smoothstep(92.0, 16.0, length(vWorldPos.xz));

          // Charred volcanic basalt & ash strata
          vec3 darkBasalt = vec3(0.055, 0.045, 0.038);
          vec3 ashDust = vec3(0.115, 0.095, 0.08);
          vec3 baseCol = mix(darkBasalt, ashDust, n2 * 0.65);

          // Restrained warm renewal illumination on ground ridges
          vec3 sunDir = normalize(vec3(0.35, 0.72, -0.55));
          float diff = max(dot(normalize(vNormal), sunDir), 0.0);
          baseCol += vec3(0.14, 0.085, 0.04) * diff * (0.22 + uRenewal * 0.78);

          // Smoldering ember cracks
          float pulse = 0.72 + 0.28 * sin(uTime * 1.45 + vWorldPos.x * 0.25 + vWorldPos.z * 0.22);
          vec3 emberCol = mix(vec3(0.75, 0.22, 0.04), vec3(1.0, 0.58, 0.16), uRenewal);
          baseCol += emberCol * fissure * uEmberGlow * pulse * 1.15;

          // Distance atmospheric fade
          float distFade = smoothstep(145.0, 40.0, length(vWorldPos.xz));
          vec3 horizonCol = mix(vec3(0.042, 0.032, 0.028), vec3(0.11, 0.072, 0.044), uRenewal);
          vec3 finalCol = mix(horizonCol, baseCol, distFade);

          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
    })
    this.materials.push(this.groundMat)

    const groundMesh = new THREE.Mesh(groundGeo, this.groundMat)
    groundMesh.receiveShadow = false
    this.group.add(groundMesh)

    // 2. Shared architectural materials (dark charred concrete, soot masonry, rusted rebar)
    const concreteMat = new THREE.MeshStandardMaterial({
      color: '#1c1713',
      roughness: 0.92,
      metalness: 0.06,
    })
    const charredMat = new THREE.MeshStandardMaterial({
      color: '#13100d',
      roughness: 0.96,
      metalness: 0.08,
    })
    const windowVoidMat = new THREE.MeshStandardMaterial({
      color: '#070605',
      roughness: 0.95,
      metalness: 0.02,
    })
    const rebarMat = new THREE.MeshStandardMaterial({
      color: '#2d1c14',
      roughness: 0.78,
      metalness: 0.55,
    })
    this.materials.push(concreteMat, charredMat, windowVoidMat, rebarMat)

    const unitBox = new THREE.BoxGeometry(1, 1, 1)
    const rebarGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 5)
    this.geometries.push(unitBox, rebarGeo)

    // 3. Authoritative ruined buildings matching RUINED_BUILDING_OBSTACLES
    for (let i = 0; i < RUINED_BUILDING_OBSTACLES.length; i++) {
      const b = RUINED_BUILDING_OBSTACLES[i]
      const buildingGroup = new THREE.Group()
      buildingGroup.position.set(b.x, 0, b.z)
      buildingGroup.rotation.y = b.rotationY

      const width = b.halfWidth * 2
      const depth = b.halfDepth * 2
      const mainH = b.height * 0.78

      // Main weathered monolith body
      const body = new THREE.Mesh(unitBox, concreteMat)
      body.scale.set(width, mainH, depth)
      body.position.y = mainH * 0.5
      buildingGroup.add(body)

      // Stepped charred plinth / buttress base
      const plinth = new THREE.Mesh(unitBox, charredMat)
      plinth.scale.set(width + 1.1, Math.min(3.8, b.height * 0.2), depth + 1.1)
      plinth.position.y = plinth.scale.y * 0.5
      buildingGroup.add(plinth)

      // Jagged fractured upper crown segments (asymmetric ruined silhouette)
      const crownCount = 3 + (i % 2)
      for (let c = 0; c < crownCount; c++) {
        const fracW = width * (0.28 + rng() * 0.34)
        const fracD = depth * (0.28 + rng() * 0.34)
        const fracH = b.height * (0.14 + rng() * 0.24)
        const crown = new THREE.Mesh(unitBox, c % 2 === 0 ? concreteMat : charredMat)
        crown.scale.set(fracW, fracH, fracD)
        crown.position.set(
          (rng() - 0.5) * (width - fracW),
          mainH + fracH * 0.45,
          (rng() - 0.5) * (depth - fracD)
        )
        buildingGroup.add(crown)
      }

      // Tilted collapsed floor slab resting along top fracture
      const slab = new THREE.Mesh(unitBox, charredMat)
      slab.scale.set(width * 0.62, 0.55, depth * 0.58)
      slab.position.set((rng() - 0.5) * width * 0.25, mainH + 0.8, (rng() - 0.5) * depth * 0.25)
      slab.rotation.set((rng() - 0.5) * 0.55, rng() * 0.5, (rng() - 0.5) * 0.65)
      buildingGroup.add(slab)

      // Hollow dark window bays across visible faces
      const floors = Math.max(2, Math.floor(mainH / 4.2))
      for (let f = 1; f < floors; f++) {
        const wy = f * 3.8
        const winFront = new THREE.Mesh(unitBox, windowVoidMat)
        winFront.scale.set(width * 0.64, 1.55, depth + 0.14)
        winFront.position.y = wy
        buildingGroup.add(winFront)

        const winSide = new THREE.Mesh(unitBox, windowVoidMat)
        winSide.scale.set(width + 0.14, 1.55, depth * 0.58)
        winSide.position.y = wy
        buildingGroup.add(winSide)
      }

      // Jutting exposed steel rebar rods on fractured roofline
      for (let r = 0; r < 5; r++) {
        const rodH = 1.6 + rng() * 2.4
        const rod = new THREE.Mesh(rebarGeo, rebarMat)
        rod.scale.set(1, rodH, 1)
        rod.position.set(
          (rng() - 0.5) * width * 0.72,
          mainH + rodH * 0.42,
          (rng() - 0.5) * depth * 0.72
        )
        rod.rotation.set((rng() - 0.5) * 0.42, 0, (rng() - 0.5) * 0.42)
        buildingGroup.add(rod)
      }

      this.group.add(buildingGroup)
    }

    // 4. Broken viaduct arches framing the northern basin approach toward the tunnel
    const archGroup = new THREE.Group()
    const archZPositions = [-40, -58]
    for (let a = 0; a < archZPositions.length; a++) {
      const az = archZPositions[a]
      const span = 18.5
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(unitBox, charredMat)
        pier.scale.set(3.2, 16.5, 3.6)
        pier.position.set(side * span, 8.25, az)
        archGroup.add(pier)

        const stub = new THREE.Mesh(unitBox, concreteMat)
        stub.scale.set(7.4, 2.2, 3.0)
        stub.position.set(side * (span - 3.6), 16.2, az)
        stub.rotation.z = side * -0.14
        archGroup.add(stub)
      }
    }
    this.group.add(archGroup)

    // 5. Outer ruined skyline silhouette ring (InstancedMesh, lean & atmospheric)
    const skylineCount = 28
    const skylineInst = new THREE.InstancedMesh(unitBox, charredMat, skylineCount)
    const dummy = new THREE.Object3D()
    for (let i = 0; i < skylineCount; i++) {
      const angle = (i / skylineCount) * Math.PI * 2 + (rng() - 0.5) * 0.14
      // Keep north tunnel exit clear
      const nx = Math.sin(angle)
      const nz = -Math.cos(angle)
      if (nz < -0.78 && Math.abs(nx) < 0.34) {
        dummy.scale.set(0.01, 0.01, 0.01)
        dummy.position.set(0, -20, 0)
        dummy.updateMatrix()
        skylineInst.setMatrixAt(i, dummy.matrix)
        continue
      }
      const radius = 102 + rng() * 34
      const h = 24 + rng() * 44
      const w = 9 + rng() * 14
      const d = 8 + rng() * 12
      dummy.position.set(nx * radius, h * 0.5 - 1.5, nz * radius)
      dummy.rotation.set((rng() - 0.5) * 0.06, rng() * Math.PI, (rng() - 0.5) * 0.06)
      dummy.scale.set(w, h, d)
      dummy.updateMatrix()
      skylineInst.setMatrixAt(i, dummy.matrix)
    }
    skylineInst.instanceMatrix.needsUpdate = true
    this.group.add(skylineInst)

    // 6. Scattered rubble & debris chunks across the ruined streets (InstancedMesh)
    const rubbleCount = 160
    const rubbleGeo = new THREE.DodecahedronGeometry(1, 0)
    this.geometries.push(rubbleGeo)
    const rubbleMat = new THREE.MeshStandardMaterial({
      color: '#171310',
      roughness: 0.95,
      metalness: 0.05,
    })
    this.materials.push(rubbleMat)
    const rubbleInst = new THREE.InstancedMesh(rubbleGeo, rubbleMat, rubbleCount)
    for (let i = 0; i < rubbleCount; i++) {
      const angle = rng() * Math.PI * 2
      const dist = 7 + rng() * 78
      const rx = Math.cos(angle) * dist
      const rz = Math.sin(angle) * dist
      // Keep central plaza clear right beneath Phoenix spawn
      if (Math.hypot(rx, rz - 4) < 7.5) {
        dummy.position.set(rx + 12, 0.4, rz + 12)
      } else {
        dummy.position.set(rx, 0.25 + rng() * 0.75, rz)
      }
      dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI)
      dummy.scale.set(0.6 + rng() * 2.1, 0.35 + rng() * 1.0, 0.55 + rng() * 1.9)
      dummy.updateMatrix()
      rubbleInst.setMatrixAt(i, dummy.matrix)
    }
    rubbleInst.instanceMatrix.needsUpdate = true
    this.group.add(rubbleInst)

    // 7. Soft atmospheric smoke drift layers over the ruined basin
    const smokeGeo = new THREE.PlaneGeometry(58, 22)
    this.geometries.push(smokeGeo)
    this.smokeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uRenewal: { value: 0 },
        uOpacity: { value: 0.16 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uRenewal;
        uniform float uOpacity;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          vec2 uv = vUv;
          float n = vnoise(uv * vec2(3.6, 2.2) + vec2(uTime * 0.045, -uTime * 0.025));
          float n2 = vnoise(uv * vec2(7.0, 4.5) - vec2(uTime * 0.03, uTime * 0.04));
          float wisp = n * 0.65 + n2 * 0.35;
          float edgeX = smoothstep(0.0, 0.25, uv.x) * smoothstep(1.0, 0.75, uv.x);
          float edgeY = smoothstep(0.0, 0.3, uv.y) * smoothstep(1.0, 0.65, uv.y);
          float alpha = wisp * edgeX * edgeY * uOpacity;
          vec3 col = mix(vec3(0.09, 0.075, 0.068), vec3(0.24, 0.15, 0.085), uRenewal);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
    this.materials.push(this.smokeMat)

    const smokeSpots: Array<[number, number, number, number]> = [
      [-26, 9, -22, 0.3],
      [28, 10, -24, -0.35],
      [0, 8, -42, 0.0],
      [-32, 9, 18, 0.7],
      [30, 9, 20, -0.75],
      [0, 11, TUNNEL_CONSTANTS.entrancePos[2] + 12, 0.05],
    ]
    for (const [sx, sy, sz, rotY] of smokeSpots) {
      const plane = new THREE.Mesh(smokeGeo, this.smokeMat)
      plane.position.set(sx, sy, sz)
      plane.rotation.y = rotY
      this.group.add(plane)
    }

    // 8. Rising Ash & Ember Particle Field (2,200 particles)
    // Begins resting low over ruins -> ascends on scroll -> gathers at Phoenix nexus -> floats as ambient gold embers
    const ashCount = 2200
    const ashGeo = new THREE.BufferGeometry()
    const basePositions = new Float32Array(ashCount * 3)
    const gatherTargets = new Float32Array(ashCount * 3)
    const seeds = new Float32Array(ashCount * 3)

    for (let i = 0; i < ashCount; i++) {
      const i3 = i * 3
      const angle = rng() * Math.PI * 2
      const radius = Math.pow(rng(), 0.75) * 68
      basePositions[i3] = Math.cos(angle) * radius
      basePositions[i3 + 1] = 0.25 + rng() * 3.8
      basePositions[i3 + 2] = Math.sin(angle) * radius - 4

      // Phoenix convergence locus (0, 11.2, 5.5) with winged silhouette spread
      const wingT = (rng() - 0.5) * 2
      gatherTargets[i3] = wingT * 5.8
      gatherTargets[i3 + 1] = 11.2 + Math.abs(wingT) * 1.4 + (rng() - 0.5) * 2.2
      gatherTargets[i3 + 2] = 5.5 + (rng() - 0.5) * 4.4

      seeds[i3] = rng() // phase
      seeds[i3 + 1] = 0.45 + rng() * 1.15 // size / lift speed
      seeds[i3 + 2] = rng() // warm ember ratio
    }

    ashGeo.setAttribute('position', new THREE.BufferAttribute(basePositions, 3))
    ashGeo.setAttribute('aGather', new THREE.BufferAttribute(gatherTargets, 3))
    ashGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3))
    this.geometries.push(ashGeo)

    this.ashMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uAshAscension: { value: 0 },
        uFormation: { value: 0 },
        uFreeFlight: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aGather;
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uAshAscension;
        uniform float uFormation;
        uniform float uFreeFlight;
        uniform float uPixelRatio;
        varying float vHeat;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          float phase = aSeed.x * 6.28318;
          float spd = aSeed.y;

          // Rising drift from rubble during ASH_ASCENSION
          float lift = uAshAscension * (7.5 + spd * 14.0);
          float swirlAng = uTime * (0.28 + spd * 0.25) + phase;
          p.y += mod(lift + uTime * (0.45 + uAshAscension * 1.6) * spd, 26.0) * (0.12 + uAshAscension * 0.88);
          p.x += cos(swirlAng) * (0.6 + uAshAscension * 2.6);
          p.z += sin(swirlAng) * (0.6 + uAshAscension * 2.6);

          // Converge toward Phoenix core during PHOENIX_FORMATION, then release softly into ambient sky in FREE_FLIGHT
          float pull = uFormation * (1.0 - uFreeFlight * 0.88);
          float swirlPull = sin(pull * 3.14159) * 3.4;
          vec3 gathered = mix(p, aGather, pull * 0.86);
          gathered.x += cos(phase + uTime * 1.4) * swirlPull * (1.0 - pull * 0.5);
          gathered.z += sin(phase + uTime * 1.4) * swirlPull * (1.0 - pull * 0.5);

          // Gentle upward ambient embers during flight
          gathered.y += uFreeFlight * sin(uTime * 0.6 + phase) * 2.4;

          vec4 mvPosition = modelViewMatrix * vec4(gathered, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float baseSize = mix(14.0, 26.0, aSeed.z) * (0.75 + uFormation * 0.45);
          gl_PointSize = clamp((baseSize * uPixelRatio) / max(-mvPosition.z, 1.0), 1.5, 9.0);

          vHeat = clamp(aSeed.z * 0.55 + uAshAscension * 0.35 + uFormation * 0.55, 0.0, 1.0);
          vAlpha = mix(0.28, 0.88, clamp(uAshAscension * 0.7 + uFormation * 0.6 + uFreeFlight * 0.4, 0.0, 1.0));
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vHeat;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;
          float soft = smoothstep(0.5, 0.05, d);
          vec3 coolAsh = vec3(0.45, 0.41, 0.38);
          vec3 amberEmber = vec3(0.98, 0.54, 0.14);
          vec3 goldSpark = vec3(1.0, 0.86, 0.55);
          vec3 col = mix(coolAsh, amberEmber, smoothstep(0.15, 0.65, vHeat));
          col = mix(col, goldSpark, smoothstep(0.65, 1.0, vHeat));
          gl_FragColor = vec4(col, soft * vAlpha);
        }
      `,
    })
    this.materials.push(this.ashMat)

    const ashPoints = new THREE.Points(ashGeo, this.ashMat)
    ashPoints.frustumCulled = false
    this.group.add(ashPoints)

    // 9. World atmospheric lighting (starts genuinely dark in INTRO_DARKNESS, warms during PHOENIX_RISE)
    this.cityAmbient = new THREE.HemisphereLight('#2a2420', '#0a0807', 0.24)
    this.group.add(this.cityAmbient)

    this.ruinMoonLight = new THREE.DirectionalLight('#6b5e58', 0.32)
    this.ruinMoonLight.position.set(-45, 58, 35)
    this.group.add(this.ruinMoonLight)

    this.renewalSunLight = new THREE.DirectionalLight('#f4b468', 0.0)
    this.renewalSunLight.position.set(36, 48, -60)
    this.group.add(this.renewalSunLight)

    this.centralEmberLight = new THREE.PointLight('#ff7622', 0.35, 55, 1.6)
    this.centralEmberLight.position.set(0, 7.5, 5)
    this.group.add(this.centralEmberLight)
  }

  public update(
    time: number,
    params: {
      cityVisibility: number
      ashAscension: number
      formationProgress: number
      renewalWarmth: number
      freeFlightFactor: number
    }
  ): void {
    const { cityVisibility, ashAscension, formationProgress, renewalWarmth, freeFlightFactor } = params
    this.groundMat.uniforms.uTime.value = time
    this.groundMat.uniforms.uEmberGlow.value = 0.24 + ashAscension * 0.46 + formationProgress * 0.42
    this.groundMat.uniforms.uRenewal.value = renewalWarmth

    this.ashMat.uniforms.uTime.value = time
    this.ashMat.uniforms.uAshAscension.value = ashAscension
    this.ashMat.uniforms.uFormation.value = formationProgress
    this.ashMat.uniforms.uFreeFlight.value = freeFlightFactor

    this.smokeMat.uniforms.uTime.value = time
    this.smokeMat.uniforms.uRenewal.value = renewalWarmth
    this.smokeMat.uniforms.uOpacity.value = 0.14 + cityVisibility * 0.1

    // Moody ruined-city silhouettes readable from frame 1, warming smoothly during PHOENIX_RISE
    this.cityAmbient.intensity = 0.44 + cityVisibility * 0.24 + renewalWarmth * 0.34
    this.ruinMoonLight.intensity = 0.68 + cityVisibility * 0.36
    this.renewalSunLight.intensity = renewalWarmth * 1.15
    this.centralEmberLight.intensity =
      0.58 + ashAscension * 1.35 + formationProgress * 2.1 - freeFlightFactor * 0.75
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose()
    for (const m of this.materials) m.dispose()
    this.group.clear()
  }
}
