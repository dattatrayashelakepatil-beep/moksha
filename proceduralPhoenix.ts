import * as THREE from 'three'
import { SIMPLEX_NOISE_3D_GLSL } from './shaders/burnDissolveShader'

export interface ProceduralPhoenixHandle {
  group: THREE.Group
  update: (params: {
    time: number
    wingBeatAmp: number
    wingBeatSpeed: number
    wingSpread: number
    dissolve: number
    solarIntensity: number
  }) => void
  dispose: () => void
}

/**
 * Creates a single sculpted, tapered, curved feather geometry (~14 triangles)
 * meant to be GPU-instanced ~900 to ~2,000 times in a single draw call.
 */
function createFeatherGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.14, 0.68, 2, 5)
  const pos = geo.attributes.position
  const uv = geo.attributes.uv

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const v = uv.getY(i) // 0 at base, 1 at tip

    // Taper width organically toward base and pointed flame tip
    const widthProfile = Math.sin(Math.pow(v, 0.72) * Math.PI) * (1.0 - v * 0.38)
    const curvedX = x * widthProfile + Math.sin(v * Math.PI) * 0.015
    // Shift origin to feather quill base (y = 0 .. 0.68)
    const baseY = y + 0.34
    // Gentle backward arch + central quill ridge
    const archZ = -Math.pow(v, 1.7) * 0.09 + (1.0 - Math.abs(x / 0.07)) * 0.012

    pos.setXYZ(i, curvedX, baseY, archZ)
  }

  geo.computeVertexNormals()
  return geo
}

function createInstancedFeatherMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'MokshaProceduralFeather',
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uWingPhase: { value: 0 },
      uWingBeatAmp: { value: 0.65 },
      uWingSpread: { value: 1.0 },
      uDissolve: { value: 0.0 },
      uSolarIntensity: { value: 0.65 },
    },
    vertexShader: /* glsl */ `
      attribute float aSegment;      // 0=torso, 1=innerWing, 2=outerWing, 3=tail, 4=crest
      attribute float aSide;         // -1=left, 0=center, +1=right
      attribute float aSpanT;        // 0..1 along wing or tail
      attribute float aColorLayer;   // 0=dark bronze, 0.5=gold, 1=fiery tip
      attribute float aDistFromCore; // 0..1 for wing-tip-first burn dissolve

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying float vColorLayer;
      varying float vDistFromCore;
      varying float vSpanT;
      varying float vSegment;

      uniform float uTime;
      uniform float uWingPhase;
      uniform float uWingBeatAmp;
      uniform float uWingSpread;

      mat3 rotZ(float a) {
        float c = cos(a); float s = sin(a);
        return mat3(c, -s, 0.0, s, c, 0.0, 0.0, 0.0, 1.0);
      }

      mat3 rotX(float a) {
        float c = cos(a); float s = sin(a);
        return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
      }

      void main() {
        vUv = uv;
        vColorLayer = aColorLayer;
        vDistFromCore = aDistFromCore;
        vSpanT = aSpanT;
        vSegment = aSegment;

        // Transform feather geometry by instanceMatrix first
        vec4 instPos = instanceMatrix * vec4(position, 1.0);
        vec3 instNorm = normalize(mat3(instanceMatrix) * normal);

        // Traveling wing-wave articulation (inner + outer wing)
        if (aSegment > 0.5 && aSegment < 2.5) {
          float wave = sin(uWingPhase - aSpanT * 1.45);
          float flapAngle = wave * uWingBeatAmp * (0.38 + 0.72 * aSpanT);

          // Wing fold/spread adjustment (tucked when wingSpread < 1)
          float tuck = (1.0 - uWingSpread) * 0.65;
          float spanPivot = aSide * 0.24;

          vec3 p = instPos.xyz - vec3(spanPivot, 0.25, 0.0);
          p.x *= mix(0.48, 1.0, uWingSpread);
          p = rotZ(aSide * (flapAngle - tuck)) * p;
          // Subtle aerodynamic pitch twist on downstroke
          float pitch = cos(uWingPhase - aSpanT * 1.2) * uWingBeatAmp * 0.16 * aSpanT;
          p = rotX(pitch) * p;
          instPos.xyz = p + vec3(spanPivot, 0.25, 0.0);
          instNorm = rotZ(aSide * (flapAngle - tuck)) * instNorm;
        }
        // Cascading tail plumes (gentle fluid airflow)
        else if (aSegment > 2.5 && aSegment < 3.5) {
          float flow = sin(uTime * 1.9 - aSpanT * 2.8 + instPos.x * 1.5);
          float sway = cos(uTime * 1.3 - aSpanT * 2.1);
          instPos.x += sway * 0.14 * aSpanT;
          instPos.z += flow * 0.2 * aSpanT;
          instPos.y += flow * 0.06 * aSpanT;
        }
        // Crown crest shimmer
        else if (aSegment > 3.5) {
          float flutter = sin(uTime * 2.6 + aSpanT * 3.0) * 0.04 * aSpanT;
          instPos.y += flutter;
          instPos.z -= flutter * 0.8;
        }

        vLocalPos = instPos.xyz;
        vec4 worldPosition = modelMatrix * instPos;
        vWorldPos = worldPosition.xyz;
        vec4 mvPos = viewMatrix * worldPosition;
        vNormalView = normalize(normalMatrix * instNorm);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying float vColorLayer;
      varying float vDistFromCore;
      varying float vSpanT;
      varying float vSegment;

      uniform float uTime;
      uniform float uDissolve;
      uniform float uSolarIntensity;

      ${SIMPLEX_NOISE_3D_GLSL}

      void main() {
        // Feather barb striation & central quill shaft
        float centerDist = abs(vUv.x - 0.5) * 2.0;
        float quill = smoothstep(0.14, 0.02, centerDist);
        float barbs = 0.82 + 0.18 * sin((vUv.y * 42.0 - centerDist * 14.0));

        // Base phoenix plumage palette inspired by MOKSHA IX poster:
        // deep obsidian-bronze -> burnished gold -> radiant solar amber -> crimson flame tip
        vec3 colBronze = vec3(0.14, 0.055, 0.018);
        vec3 colGold = vec3(0.92, 0.62, 0.14);
        vec3 colFlameOrange = vec3(0.98, 0.36, 0.04);
        vec3 colCrimsonTip = vec3(0.75, 0.09, 0.03);

        vec3 baseCol = mix(colBronze, colGold, smoothstep(0.05, 0.72, vColorLayer));
        baseCol = mix(baseCol, colFlameOrange, smoothstep(0.55, 0.95, vUv.y) * (0.4 + 0.6 * vColorLayer));
        baseCol = mix(baseCol, colCrimsonTip, smoothstep(0.75, 1.0, vUv.y) * smoothstep(0.35, 1.0, vSpanT));

        // Central quill highlight
        baseCol = mix(baseCol, vec3(1.15, 0.85, 0.38), quill * 0.45);
        baseCol *= barbs;

        // Lighting: directional key + warm rim + Fresnel edge glow
        vec3 N = normalize(vNormalView);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(- (viewMatrix * vec4(vWorldPos, 1.0)).xyz);
        vec3 L1 = normalize(vec3(0.55, 0.8, 0.65));
        vec3 L2 = normalize(vec3(-0.7, -0.25, -0.5));

        float diff = max(dot(N, L1), 0.0) * 0.85 + 0.25;
        float backRim = pow(max(0.0001, 1.0 - abs(dot(N, V))), 2.2);
        float subRim = max(dot(N, L2), 0.0);

        vec3 litColor = baseCol * diff;
        litColor += vec3(1.15, 0.68, 0.16) * backRim * (0.55 + uSolarIntensity * 0.65);
        litColor += vec3(0.28, 0.42, 0.92) * subRim * 0.22; // subtle cosmic indigo fill

        // Wingtip & tailtip inner bioluminescent ember pulse
        float tipGlow = smoothstep(0.65, 1.0, vUv.y) * smoothstep(0.45, 1.0, vDistFromCore);
        litColor += vec3(1.4, 0.55, 0.08) * tipGlow * (0.35 + 0.25 * sin(uTime * 2.4 + vSpanT * 5.0));

        // Wing-tip-first noise-based burning & rebirth dissolve shader
        if (uDissolve > 0.002) {
          float nMacro = snoise3D(vLocalPos * 2.1 + vec3(0.0, -uTime * 0.45, 0.0)) * 0.5 + 0.5;
          float nDetail = snoise3D(vLocalPos * 6.8 + vec3(uTime * 0.15)) * 0.5 + 0.5;
          float noiseVal = mix(nMacro, nDetail, 0.35);

          // Wing-tips (vDistFromCore -> 1.0) dissolve first, core body last
          float survivalScore = noiseVal * 0.58 + (1.0 - vDistFromCore) * 0.54;
          float threshold = uDissolve * 1.16;

          if (survivalScore < threshold) {
            discard;
          }

          float burnBand = threshold + 0.16 - survivalScore;
          if (burnBand > 0.0) {
            float tBurn = clamp(burnBand / 0.16, 0.0, 1.0);
            vec3 hotWhiteGold = vec3(2.8, 1.75, 0.48);
            vec3 moltenOrange = vec3(2.0, 0.45, 0.04);
            vec3 burnCol = mix(moltenOrange, hotWhiteGold, smoothstep(0.25, 0.9, tBurn));
            litColor = mix(litColor, burnCol, smoothstep(0.0, 0.8, tBurn));
          }
        }

        // Crisp alpha cutout near quill edge
        float edgeAlpha = smoothstep(1.0, 0.82, centerDist) * smoothstep(0.0, 0.08, vUv.y);
        if (edgeAlpha < 0.08) discard;

        gl_FragColor = vec4(litColor, edgeAlpha);
      }
    `,
  })
}

function createCoreBodyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'MokshaProceduralBody',
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDissolve: { value: 0 },
      uSolarIntensity: { value: 0.65 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform float uDissolve;
      uniform float uSolarIntensity;
      ${SIMPLEX_NOISE_3D_GLSL}

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(-(viewMatrix * vec4(vWorldPos, 1.0)).xyz);
        vec3 L = normalize(vec3(0.4, 0.8, 0.6));

        float diff = max(dot(N, L), 0.0) * 0.85 + 0.2;
        float rim = pow(max(0.0001, 1.0 - max(dot(N, V), 0.0)), 2.5);

        vec3 col = mix(vec3(0.11, 0.045, 0.015), vec3(0.68, 0.42, 0.09), diff);
        col += vec3(1.1, 0.62, 0.14) * rim * (0.55 + uSolarIntensity * 0.4);

        if (uDissolve > 0.002) {
          float n = snoise3D(vLocalPos * 2.5 + vec3(0.0, -uTime * 0.4, 0.0)) * 0.5 + 0.5;
          float dist = clamp(length(vLocalPos) / 1.8, 0.0, 1.0);
          float score = n * 0.55 + (1.0 - dist) * 0.55;
          float threshold = uDissolve * 1.16;
          if (score < threshold) discard;
          float band = threshold + 0.15 - score;
          if (band > 0.0) {
            col = mix(col, vec3(2.4, 1.0, 0.18), clamp(band / 0.15, 0.0, 1.0));
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

export function createProceduralPhoenix(isMobile: boolean): ProceduralPhoenixHandle {
  const group = new THREE.Group()
  const bodyMaterial = createCoreBodyMaterial()
  const featherMaterial = createInstancedFeatherMaterial()

  // 1. Sculpted Core Torso, Neck, Head & Beak
  const bodyGroup = new THREE.Group()

  // Aerodynamic chest/torso via lathe spline
  const torsoPts = [
    new THREE.Vector2(0.01, -0.78),
    new THREE.Vector2(0.14, -0.52),
    new THREE.Vector2(0.28, -0.15),
    new THREE.Vector2(0.32, 0.18),
    new THREE.Vector2(0.22, 0.48),
    new THREE.Vector2(0.12, 0.68),
    new THREE.Vector2(0.02, 0.78),
  ]
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 20)
  torsoGeo.scale(0.82, 1.0, 1.08)
  const torsoMesh = new THREE.Mesh(torsoGeo, bodyMaterial)
  torsoMesh.rotation.x = 0.25
  bodyGroup.add(torsoMesh)

  // S-curved Phoenix neck
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.45, 0.14),
    new THREE.Vector3(0, 0.78, 0.24),
    new THREE.Vector3(0, 1.06, 0.14),
    new THREE.Vector3(0, 1.24, 0.28),
  ])
  const neckGeo = new THREE.TubeGeometry(neckCurve, 14, 0.115, 12, false)
  const neckMesh = new THREE.Mesh(neckGeo, bodyMaterial)
  bodyGroup.add(neckMesh)

  // Head + Beak + Glowing Emerald-Gold Eyes (inspired by MOKSHA IX poster)
  const headGroup = new THREE.Group()
  headGroup.position.set(0, 1.25, 0.3)

  const skullGeo = new THREE.SphereGeometry(0.145, 16, 14)
  skullGeo.scale(0.86, 0.92, 1.25)
  const skullMesh = new THREE.Mesh(skullGeo, bodyMaterial)
  headGroup.add(skullMesh)

  const beakGeo = new THREE.ConeGeometry(0.068, 0.26, 10)
  beakGeo.rotateX(Math.PI * 0.56)
  const beakMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2d1b0a'),
    metalness: 0.75,
    roughness: 0.28,
    emissive: new THREE.Color('#6b3b09'),
    emissiveIntensity: 0.35,
  })
  const beakMesh = new THREE.Mesh(beakGeo, beakMat)
  beakMesh.position.set(0, -0.02, 0.22)
  headGroup.add(beakMesh)

  const eyeGeo = new THREE.SphereGeometry(0.026, 10, 10)
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFC15A') })
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat)
  leftEye.position.set(-0.088, 0.025, 0.095)
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat)
  rightEye.position.set(0.088, 0.025, 0.095)
  headGroup.add(leftEye, rightEye)

  bodyGroup.add(headGroup)
  group.add(bodyGroup)

  // 2. GPU-Instanced Plumage (1,900 desktop / 850 mobile feathers in 1 draw call)
  const featherGeo = createFeatherGeometry()
  const chestCount = isMobile ? 120 : 260
  const wingCountPerSide = isMobile ? 280 : 620
  const tailCount = isMobile ? 140 : 340
  const crestCount = isMobile ? 30 : 60
  const totalFeathers = chestCount + wingCountPerSide * 2 + tailCount + crestCount

  const instMesh = new THREE.InstancedMesh(featherGeo, featherMaterial, totalFeathers)
  instMesh.frustumCulled = false

  const aSegment = new Float32Array(totalFeathers)
  const aSide = new Float32Array(totalFeathers)
  const aSpanT = new Float32Array(totalFeathers)
  const aColorLayer = new Float32Array(totalFeathers)
  const aDistFromCore = new Float32Array(totalFeathers)

  const dummy = new THREE.Object3D()
  let idx = 0

  // Deterministic pseudo-random helper for repeatable sculptural plumage
  let seed = 1337
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }

  // A) Chest & Neck Layered Plumage (segment 0)
  for (let i = 0; i < chestCount; i++) {
    const t = i / chestCount
    const y = -0.5 + t * 1.45
    const angle = (rand() - 0.5) * Math.PI * 1.5
    const radius = y < 0.55 ? 0.22 + (1.0 - Math.abs(y) * 0.8) * 0.14 : 0.13
    dummy.position.set(Math.sin(angle) * radius, y, Math.cos(angle) * radius * 1.05 + (y > 0.55 ? 0.14 : 0))
    dummy.rotation.set(Math.PI + 0.35 + (rand() - 0.5) * 0.25, angle, (rand() - 0.5) * 0.2)
    const s = (0.42 + rand() * 0.28) * (1.0 - t * 0.3)
    dummy.scale.set(s * 1.15, s, s)
    dummy.updateMatrix()
    instMesh.setMatrixAt(idx, dummy.matrix)

    aSegment[idx] = 0
    aSide[idx] = 0
    aSpanT[idx] = t
    aColorLayer[idx] = 0.25 + rand() * 0.55
    aDistFromCore[idx] = 0.08 + rand() * 0.14
    idx++
  }

  // B) Majestic Left & Right Wings (segments 1 = inner coverts, 2 = outer primaries)
  for (const side of [-1, 1]) {
    for (let i = 0; i < wingCountPerSide; i++) {
      const spanT = Math.pow(i / wingCountPerSide, 0.85) // 0 at shoulder -> 1 at wingtip
      const row = i % 5 // 5 overlapping rows of coverts -> primary flight feathers
      const rowNorm = row / 4

      // Swept-back majestic arch (like MOKSHA IX poster)
      const x = side * (0.24 + spanT * 2.45 + rowNorm * 0.18)
      const archY = Math.sin(spanT * Math.PI * 0.85) * 0.72 + spanT * 0.68 - rowNorm * 0.38
      const sweepZ = -Math.pow(spanT, 1.45) * 0.65 - rowNorm * 0.12 + (rand() - 0.5) * 0.06

      dummy.position.set(x, 0.22 + archY, sweepZ)

      // Fan feathers outward from shoulder to wingtip
      const fanAngle = side * (-0.38 - spanT * 1.12 - rowNorm * 0.14 + (rand() - 0.5) * 0.08)
      const droopX = -Math.PI * 0.88 + rowNorm * 0.24 + (rand() - 0.5) * 0.1
      dummy.rotation.set(droopX, side * 0.18, fanAngle)

      // Outer primary feathers are longer and sharper
      const lenScale = (0.65 + rowNorm * 1.05) * (0.85 + Math.sin(spanT * Math.PI * 0.82) * 0.85)
      const widScale = 0.78 + (1.0 - spanT) * 0.45
      dummy.scale.set(widScale, lenScale, 1.0)
      dummy.updateMatrix()
      instMesh.setMatrixAt(idx, dummy.matrix)

      aSegment[idx] = spanT < 0.45 ? 1 : 2
      aSide[idx] = side
      aSpanT[idx] = spanT
      aColorLayer[idx] = 0.15 + rowNorm * 0.55 + spanT * 0.35
      aDistFromCore[idx] = Math.min(1.0, 0.2 + spanT * 0.65 + rowNorm * 0.2)
      idx++
    }
  }

  // C) Cascading Golden-Amber Tail Plumes (segment 3)
  for (let i = 0; i < tailCount; i++) {
    const t = i / tailCount
    const ribbonIndex = i % 9
    const ribbonOffset = (ribbonIndex - 4) * 0.11
    const along = Math.pow(t, 0.78) // 0 near base -> 1 at trailing tail tip

    const x = ribbonOffset * (0.4 + along * 2.2) + Math.sin(along * 3.8 + ribbonIndex) * 0.16
    const y = -0.58 - along * 2.05
    const z = -0.18 - Math.sin(along * Math.PI) * 0.42 + (rand() - 0.5) * 0.06

    dummy.position.set(x, y, z)
    dummy.rotation.set(Math.PI + 0.25 + along * 0.2, 0, -ribbonOffset * 0.42 + (rand() - 0.5) * 0.18)
    const s = 0.72 + (1.0 - along * 0.35) * 0.88
    dummy.scale.set(0.85, s * 1.35, 1.0)
    dummy.updateMatrix()
    instMesh.setMatrixAt(idx, dummy.matrix)

    aSegment[idx] = 3
    aSide[idx] = Math.sign(ribbonOffset)
    aSpanT[idx] = along
    aColorLayer[idx] = 0.35 + along * 0.65
    aDistFromCore[idx] = Math.min(1.0, 0.25 + along * 0.75)
    idx++
  }

  // D) Radiant Crown Crest Plumes (segment 4)
  for (let i = 0; i < crestCount; i++) {
    const t = i / crestCount
    const spread = (rand() - 0.5) * 0.28
    dummy.position.set(spread * 0.45, 1.34 + t * 0.12, 0.22 - t * 0.22)
    dummy.rotation.set(-0.75 - t * 0.45, 0, spread * 1.4)
    const s = 0.48 + t * 0.55
    dummy.scale.set(0.55, s, 1.0)
    dummy.updateMatrix()
    instMesh.setMatrixAt(idx, dummy.matrix)

    aSegment[idx] = 4
    aSide[idx] = Math.sign(spread)
    aSpanT[idx] = t
    aColorLayer[idx] = 0.65 + t * 0.35
    aDistFromCore[idx] = 0.32 + t * 0.25
    idx++
  }

  featherGeo.setAttribute('aSegment', new THREE.InstancedBufferAttribute(aSegment, 1))
  featherGeo.setAttribute('aSide', new THREE.InstancedBufferAttribute(aSide, 1))
  featherGeo.setAttribute('aSpanT', new THREE.InstancedBufferAttribute(aSpanT, 1))
  featherGeo.setAttribute('aColorLayer', new THREE.InstancedBufferAttribute(aColorLayer, 1))
  featherGeo.setAttribute('aDistFromCore', new THREE.InstancedBufferAttribute(aDistFromCore, 1))
  instMesh.instanceMatrix.needsUpdate = true

  group.add(instMesh)

  let wingPhase = 0
  let lastTime = 0

  return {
    group,
    update: ({ time, wingBeatAmp, wingBeatSpeed, wingSpread, dissolve, solarIntensity }) => {
      const dt = lastTime === 0 ? 0.016 : Math.min(time - lastTime, 0.05)
      lastTime = time
      wingPhase += dt * wingBeatSpeed

      // Subtle floating hover + breathing + character head glance & blink
      group.position.y += Math.sin(time * 1.4) * 0.012
      headGroup.rotation.y = Math.sin(time * 0.72) * 0.14 + Math.sin(time * 1.9) * 0.04
      headGroup.rotation.x = Math.cos(time * 0.9) * 0.05

      // Quick blink every ~4.5 seconds
      const blinkCycle = time % 4.5
      const eyeScaleY = blinkCycle > 4.34 && blinkCycle < 4.46 ? 0.1 : 1.0
      leftEye.scale.y = eyeScaleY
      rightEye.scale.y = eyeScaleY

      // Update uniforms
      featherMaterial.uniforms.uTime.value = time
      featherMaterial.uniforms.uWingPhase.value = wingPhase
      featherMaterial.uniforms.uWingBeatAmp.value = wingBeatAmp
      featherMaterial.uniforms.uWingSpread.value = wingSpread
      featherMaterial.uniforms.uDissolve.value = dissolve
      featherMaterial.uniforms.uSolarIntensity.value = solarIntensity

      bodyMaterial.uniforms.uTime.value = time
      bodyMaterial.uniforms.uDissolve.value = dissolve
      bodyMaterial.uniforms.uSolarIntensity.value = solarIntensity

      const visible = dissolve < 0.985
      group.visible = visible
    },
    dispose: () => {
      torsoGeo.dispose()
      neckGeo.dispose()
      skullGeo.dispose()
      beakGeo.dispose()
      beakMat.dispose()
      eyeGeo.dispose()
      eyeMat.dispose()
      featherGeo.dispose()
      featherMaterial.dispose()
      bodyMaterial.dispose()
    },
  }
}
