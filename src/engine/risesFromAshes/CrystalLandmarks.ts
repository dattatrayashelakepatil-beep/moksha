import * as THREE from 'three'
import { CRYSTAL_LANDMARKS, type CrystalLandmarkDef } from './risesFromAshesLogic'
import { loadSharedCrystalGltf } from '../sharedCrystalAsset'

interface CrystalLandmarkInstance {
  def: CrystalLandmarkDef
  root: THREE.Group
  crystalPivot: THREE.Group
  shellGroup: THREE.Group
  innerTextPivot: THREE.Group
  nameMat: THREE.MeshBasicMaterial
  themeMat: THREE.MeshBasicMaterial
  crystalMaterial: THREE.MeshPhysicalMaterial
  fresnelMaterial: THREE.ShaderMaterial
  coreAshMat: THREE.ShaderMaterial
  lightColumnMesh: THREE.Mesh
  lightColumnMat: THREE.ShaderMaterial
  accentLight: THREE.PointLight
  silhouetteGroup: THREE.Group
  comebackShards: THREE.Mesh[]
  particleMat: THREE.ShaderMaterial
  discovered: boolean
  discoverAnim: number
  nearbyBlend: number
  baseY: number
}

// Pre-allocated zero-GC scratch colors & vectors
const _colAmberBase = new THREE.Color('#8f4c16')
const _colAmberLit = new THREE.Color('#c98332')
const _colEmissiveBase = new THREE.Color('#4a1e06')
const _colEmissiveLit = new THREE.Color('#b87822')
const _tmpWorldPos = new THREE.Vector3()
const _tmpCamPos = new THREE.Vector3()

/**
 * Draws glowing champagne-gold text onto a transparent high-DPI canvas using the website's own Cinzel serif font.
 */
function createInnerTextTexture(
  lines: readonly string[],
  isTheme: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = isTheme ? 192 : 384
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const fontWeight = isTheme ? 500 : 600
    const fontStyle = isTheme ? 'italic ' : ''
    const baseSize = isTheme ? 50 : lines.length > 1 ? 86 : 96
    const maxW = canvas.width * 0.88

    // Fit widest line cleanly within ~88% of canvas width using Cormorant Garamond editorial serif
    let fontSize = baseSize
    ctx.font = `${fontStyle}${fontWeight} ${fontSize}px "Cormorant Garamond", Georgia, serif`
    for (const line of lines) {
      while (ctx.measureText(line).width > maxW && fontSize > 30) {
        fontSize -= 2
        ctx.font = `${fontStyle}${fontWeight} ${fontSize}px "Cormorant Garamond", Georgia, serif`
      }
    }

    const lineSpacing = fontSize * 1.18
    const startY = canvas.height * 0.5 - ((lines.length - 1) * lineSpacing) * 0.5

    for (let i = 0; i < lines.length; i++) {
      const y = startY + i * lineSpacing
      // Subtle dark outline halo so gold letters stay razor-legible inside bright smoky amber glass
      ctx.lineWidth = isTheme ? 5 : 7
      ctx.strokeStyle = 'rgba(18, 9, 3, 0.72)'
      ctx.shadowColor = 'rgba(242, 163, 58, 0.92)'
      ctx.shadowBlur = isTheme ? 16 : 26
      ctx.strokeText(lines[i], canvas.width * 0.5, y)

      // Luminous champagne-gold core fill
      ctx.fillStyle = isTheme ? '#ffd27d' : '#fff7df'
      ctx.shadowBlur = isTheme ? 10 : 18
      ctx.fillText(lines[i], canvas.width * 0.5, y)
      ctx.shadowBlur = 0
      ctx.fillText(lines[i], canvas.width * 0.5, y)
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export class CrystalLandmarks {
  public readonly group = new THREE.Group()

  private readonly instances = new Map<string, CrystalLandmarkInstance>()
  private readonly geometries: THREE.BufferGeometry[] = []
  private readonly materials: THREE.Material[] = []
  private readonly textures: THREE.Texture[] = []
  private readonly loadedGeometries: THREE.BufferGeometry[] = []
  private readonly loadAbortController = new AbortController()
  private readonly isMobileQuality: boolean
  private crystalReadyPromise: Promise<void> = Promise.resolve()
  private disposed = false

  constructor(isMobileQuality = false) {
    this.isMobileQuality = isMobileQuality
    this.group.name = 'RisesFromAshes_CrystalLandmarks'
    this.buildLandmarks()
    this.crystalReadyPromise = this.loadCrystalAsset()
    this.refreshFontsWhenReady()
  }

  public whenReady(): Promise<void> {
    return this.crystalReadyPromise
  }

  private refreshFontsWhenReady(): void {
    if (typeof document === 'undefined' || !document.fonts?.ready) return
    const loadDisplay = document.fonts.load
      ? Promise.all([
          document.fonts.load("600 64px 'Cormorant Garamond'"),
          document.fonts.load("italic 500 44px 'Cormorant Garamond'"),
        ]).catch(() => undefined)
      : Promise.resolve()
    void Promise.all([document.fonts.ready, loadDisplay]).then(() => {
      if (this.disposed) return
      this.instances.forEach((inst) => {
        const oldNameTex = inst.nameMat.map
        const oldThemeTex = inst.themeMat.map
        const nextNameTex = createInnerTextTexture(inst.def.displayLines, false)
        const nextThemeTex = createInnerTextTexture([inst.def.theme], true)
        this.textures.push(nextNameTex, nextThemeTex)
        inst.nameMat.map = nextNameTex
        inst.nameMat.needsUpdate = true
        inst.themeMat.map = nextThemeTex
        inst.themeMat.needsUpdate = true
        oldNameTex?.dispose()
        oldThemeTex?.dispose()
      })
    })
  }

  private buildLandmarks(): void {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#1b1613',
      roughness: 0.9,
      metalness: 0.12,
    })
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: '#8f6938',
      roughness: 0.34,
      metalness: 0.76,
      emissive: '#2c1908',
      emissiveIntensity: 0.3,
    })
    const kintsugiGoldMat = new THREE.MeshStandardMaterial({
      color: '#f2b857',
      roughness: 0.25,
      metalness: 0.85,
      emissive: '#d68b24',
      emissiveIntensity: 0.65,
    })
    this.materials.push(stoneMat, bronzeMat, kintsugiGoldMat)

    const lowerBaseGeo = new THREE.CylinderGeometry(3.8, 4.6, 1.4, 8)
    const upperBaseGeo = new THREE.CylinderGeometry(2.6, 3.2, 1.15, 8)
    const collarGeo = new THREE.TorusGeometry(2.45, 0.14, 10, 32)
    collarGeo.rotateX(Math.PI / 2)
    const fallbackCrystalGeo = new THREE.OctahedronGeometry(2.65, 1)
    fallbackCrystalGeo.scale(0.72, 1.42, 0.72)
    const namePlaneGeo = new THREE.PlaneGeometry(2.75, 1.38)
    const themePlaneGeo = new THREE.PlaneGeometry(2.45, 0.62)
    const lightColumnGeo = new THREE.CylinderGeometry(0.18, 0.75, 58, 12, 1, true)
    this.geometries.push(
      lowerBaseGeo,
      upperBaseGeo,
      collarGeo,
      fallbackCrystalGeo,
      namePlaneGeo,
      themePlaneGeo,
      lightColumnGeo
    )

    for (let i = 0; i < CRYSTAL_LANDMARKS.length; i++) {
      const def = CRYSTAL_LANDMARKS[i]
      const root = new THREE.Group()
      root.position.set(def.position[0], 0, def.position[2])

      // 1. Stepped octagonal sanctuary pedestal
      const pedestalHeight = Math.max(2.6, def.position[1] - 4.4)
      const pillarGeo = new THREE.CylinderGeometry(1.9, 2.8, pedestalHeight, 8)
      this.geometries.push(pillarGeo)

      const lowerBase = new THREE.Mesh(lowerBaseGeo, stoneMat)
      lowerBase.position.y = 0.7
      root.add(lowerBase)

      const pillar = new THREE.Mesh(pillarGeo, stoneMat)
      pillar.position.y = pedestalHeight * 0.5 + 0.5
      root.add(pillar)

      const upperBase = new THREE.Mesh(upperBaseGeo, stoneMat)
      upperBase.position.y = pedestalHeight + 0.45
      root.add(upperBase)

      const bronzeCollar = new THREE.Mesh(collarGeo, bronzeMat)
      bronzeCollar.position.y = pedestalHeight + 1.08
      root.add(bronzeCollar)

      // 2. Thin vertical amber light column rising above undiscovered crystal (fades out on discovery)
      const lightColumnMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uVisibility: { value: 1.0 },
          uColor: { value: new THREE.Color(def.accentHex) },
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
          uniform float uVisibility;
          uniform vec3 uColor;
          varying vec2 vUv;
          void main() {
            float fade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
            float shimmer = 0.8 + 0.2 * sin(vUv.y * 14.0 - uTime * 2.2);
            float alpha = fade * shimmer * uVisibility * 0.24;
            if (alpha < 0.005) discard;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      })
      this.materials.push(lightColumnMat)
      const lightColumnMesh = new THREE.Mesh(lightColumnGeo, lightColumnMat)
      lightColumnMesh.position.y = def.position[1] + 29
      lightColumnMesh.renderOrder = 2
      root.add(lightColumnMesh)

      // 3. Exact 6 distinct crystal landmark silhouettes
      const silhouetteGroup = new THREE.Group()
      silhouetteGroup.position.y = def.position[1]
      const comebackShards = this.buildSilhouetteArchitecture(
        def,
        silhouetteGroup,
        bronzeMat,
        stoneMat,
        kintsugiGoldMat
      )
      root.add(silhouetteGroup)

      // 4. Lightweight see-through smoky amber crystal shell (NO expensive real-time refraction)
      const crystalMaterial = new THREE.MeshPhysicalMaterial({
        color: '#8f4c16',
        emissive: '#4a1e06',
        emissiveIntensity: 0.34,
        roughness: 0.1,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        reflectivity: 0.95,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        side: THREE.FrontSide,
      })
      this.materials.push(crystalMaterial)

      // Bright golden Fresnel rim edges so crystal facets gleam clearly against dark ruins
      const fresnelMaterial = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        uniforms: {
          uColor: { value: new THREE.Color('#ffd382') },
          uIntensity: { value: 0.45 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vNormalW;
          varying vec3 vViewDir;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNormalW = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uIntensity;
          varying vec3 vNormalW;
          varying vec3 vViewDir;
          void main() {
            float fresnel = pow(1.0 - max(dot(normalize(vNormalW), normalize(vViewDir)), 0.0), 2.6);
            gl_FragColor = vec4(uColor, fresnel * uIntensity);
          }
        `,
      })
      this.materials.push(fresnelMaterial)

      const crystalPivot = new THREE.Group()
      crystalPivot.position.y = def.position[1]

      const shellGroup = new THREE.Group()
      const fallbackShell = new THREE.Mesh(fallbackCrystalGeo, crystalMaterial)
      fallbackShell.name = 'fallback-crystal'
      fallbackShell.renderOrder = 6
      const fallbackRim = new THREE.Mesh(fallbackCrystalGeo, fresnelMaterial)
      fallbackRim.name = 'fallback-crystal-rim'
      fallbackRim.scale.setScalar(1.012)
      fallbackRim.renderOrder = 8
      shellGroup.add(fallbackShell, fallbackRim)
      crystalPivot.add(shellGroup)

      // 5. Inner swirling golden ash core inside crystal (converges into letters on E)
      const coreAshMat = this.buildInnerAshCore(def, crystalPivot)

      // 6. Camera-facing glowing gold Name + smaller Theme sealed INSIDE the crystal center
      const innerTextPivot = new THREE.Group()
      const nameTex = createInnerTextTexture(def.displayLines, false)
      const themeTex = createInnerTextTexture([def.theme], true)
      this.textures.push(nameTex, themeTex)

      const nameMat = new THREE.MeshBasicMaterial({
        map: nameTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: true,
        side: THREE.FrontSide,
      })
      const themeMat = new THREE.MeshBasicMaterial({
        map: themeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: true,
        side: THREE.FrontSide,
      })
      this.materials.push(nameMat, themeMat)

      const nameMesh = new THREE.Mesh(namePlaneGeo, nameMat)
      nameMesh.position.y = 0.25
      nameMesh.renderOrder = 7

      const themeMesh = new THREE.Mesh(themePlaneGeo, themeMat)
      themeMesh.position.y = -0.7
      themeMesh.renderOrder = 7

      innerTextPivot.add(nameMesh, themeMesh)
      crystalPivot.add(innerTextPivot)

      root.add(crystalPivot)

      // 7. Local landmark accent point light
      const accentLight = new THREE.PointLight(def.accentHex, 1.8, 30, 1.65)
      accentLight.position.set(0, def.position[1] + 0.4, 0)
      root.add(accentLight)

      // 8. Distinct per-crystal exterior orbital particle behavior
      const particleMat = this.buildCrystalParticles(def, i, root)

      this.group.add(root)
      this.instances.set(def.id, {
        def,
        root,
        crystalPivot,
        shellGroup,
        innerTextPivot,
        nameMat,
        themeMat,
        crystalMaterial,
        fresnelMaterial,
        coreAshMat,
        lightColumnMesh,
        lightColumnMat,
        accentLight,
        silhouetteGroup,
        comebackShards,
        particleMat,
        discovered: false,
        discoverAnim: 0,
        nearbyBlend: 0,
        baseY: def.position[1],
      })
    }
  }

  private buildInnerAshCore(def: CrystalLandmarkDef, parent: THREE.Group): THREE.ShaderMaterial {
    const count = this.isMobileQuality ? 38 : 85
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const ang = i * 2.39996
      const r = 0.35 + ((i * 29) % 100) / 100 * 0.95
      pos[i * 3] = Math.cos(ang) * r
      pos[i * 3 + 1] = (((i * 41) % 100) / 100 - 0.5) * 2.4
      pos[i * 3 + 2] = Math.sin(ang) * r
      seed[i * 3] = ang
      seed[i * 3 + 1] = r
      seed[i * 3 + 2] = ((i * 73) % 100) / 100
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))
    this.geometries.push(geo)

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uDiscover: { value: 0 },
        uColor: { value: new THREE.Color(def.accentHex) },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uDiscover;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          // Swirls softly inside crystal before E; gathers inward into the glowing letters on E
          float ang = aSeed.x + uTime * (1.2 + aSeed.z * 0.8 + uDiscover * 2.4);
          float gather = smoothstep(0.0, 0.55, uDiscover);
          float r = mix(aSeed.y, aSeed.y * 0.22, gather);
          vec3 p = vec3(
            cos(ang) * r,
            mix(position.y, position.y * 0.35, gather) + sin(uTime * 1.5 + aSeed.x) * 0.14,
            sin(ang) * r
          );
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((15.0 * uPixelRatio) / max(-mv.z, 1.0), 1.8, 9.0);
          // Fade swirling ash gently down once the glowing gold letters finish assembling
          vAlpha = mix(0.68, 0.22, smoothstep(0.45, 0.95, uDiscover));
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float soft = smoothstep(0.5, 0.04, d);
          gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.92, 0.68), 0.45), soft * vAlpha);
        }
      `,
    })
    this.materials.push(mat)

    const pts = new THREE.Points(geo, mat)
    pts.renderOrder = 4
    parent.add(pts)
    return mat
  }

  private buildSilhouetteArchitecture(
    def: CrystalLandmarkDef,
    parent: THREE.Group,
    bronzeMat: THREE.Material,
    stoneMat: THREE.Material,
    kintsugiGoldMat: THREE.Material
  ): THREE.Mesh[] {
    const comebackShards: THREE.Mesh[] = []

    switch (def.silhouette) {
      case 'reinvention': {
        // 1. Twisted spiral ribbon cradle — wraps base and upper crown cleanly without crossing the center text window
        const lowerPts: THREE.Vector3[] = []
        const upperPts: THREE.Vector3[] = []
        for (let s = 0; s <= 16; s++) {
          const t = s / 16
          const ang = t * Math.PI * 1.65
          lowerPts.push(
            new THREE.Vector3(
              Math.cos(ang) * (3.1 + t * 0.7),
              -3.7 + t * 1.9,
              Math.sin(ang) * (3.1 + t * 0.7)
            )
          )
          upperPts.push(
            new THREE.Vector3(
              Math.cos(ang + Math.PI) * (3.8 - t * 0.7),
              1.8 + t * 1.9,
              Math.sin(ang + Math.PI) * (3.8 - t * 0.7)
            )
          )
        }
        const lowerGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowerPts), 24, 0.085, 6, false)
        const upperGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upperPts), 24, 0.085, 6, false)
        this.geometries.push(lowerGeo, upperGeo)
        const s1 = new THREE.Mesh(lowerGeo, bronzeMat)
        const s2 = new THREE.Mesh(lowerGeo, bronzeMat)
        s2.rotation.y = Math.PI
        const u1 = new THREE.Mesh(upperGeo, kintsugiGoldMat)
        const u2 = new THREE.Mesh(upperGeo, kintsugiGoldMat)
        u2.rotation.y = Math.PI
        parent.add(s1, s2, u1, u2)
        break
      }
      case 'creativity': {
        // 2. Cluster of companion crystal shards + acoustic ripple rings
        const shardGeo = new THREE.ConeGeometry(0.42, 3.8, 5)
        const ringGeo = new THREE.TorusGeometry(3.4, 0.08, 8, 40)
        ringGeo.rotateX(Math.PI / 2)
        this.geometries.push(shardGeo, ringGeo)
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2
          const sh = new THREE.Mesh(shardGeo, bronzeMat)
          sh.position.set(Math.cos(ang) * 3.1, -1.6 + (i % 2) * 0.7, Math.sin(ang) * 3.1)
          sh.rotation.z = -Math.cos(ang) * 0.32
          sh.rotation.x = Math.sin(ang) * 0.32
          parent.add(sh)
        }
        const r1 = new THREE.Mesh(ringGeo, kintsugiGoldMat)
        r1.position.y = -2.2
        parent.add(r1)
        break
      }
      case 'courage': {
        // 3. Single tall commanding spire framing an upward beacon
        const obGeo = new THREE.ConeGeometry(0.45, 8.6, 4)
        const crownRing = new THREE.TorusGeometry(3.0, 0.1, 8, 36)
        crownRing.rotateX(Math.PI / 2)
        this.geometries.push(obGeo, crownRing)
        for (const s of [-1, 1]) {
          const spire = new THREE.Mesh(obGeo, stoneMat)
          spire.position.set(s * 3.2, 0.2, 0)
          parent.add(spire)
        }
        const halo = new THREE.Mesh(crownRing, kintsugiGoldMat)
        halo.position.y = 3.2
        parent.add(halo)
        break
      }
      case 'compassion': {
        // 4. Two curved sheltering shards cradling the inner light
        const arcGeo = new THREE.TorusGeometry(3.35, 0.22, 8, 28, Math.PI * 0.92)
        this.geometries.push(arcGeo)
        for (let i = 0; i < 2; i++) {
          const cradle = new THREE.Mesh(arcGeo, bronzeMat)
          cradle.rotation.y = i * Math.PI
          cradle.rotation.z = -Math.PI * 0.46
          cradle.position.y = -0.2
          parent.add(cradle)
        }
        break
      }
      case 'resilience': {
        // 5. Heavy cracked monolith pillars inlaid with glowing gold kintsugi seams
        const slabGeo = new THREE.BoxGeometry(1.05, 6.8, 2.4)
        const seamGeo = new THREE.BoxGeometry(1.12, 0.16, 2.48)
        this.geometries.push(slabGeo, seamGeo)
        for (const s of [-1, 1]) {
          const slab = new THREE.Mesh(slabGeo, stoneMat)
          slab.position.set(s * 3.35, -0.4, 0)
          slab.rotation.z = s * 0.08
          parent.add(slab)

          for (let k = -1; k <= 1; k++) {
            const seam = new THREE.Mesh(seamGeo, kintsugiGoldMat)
            seam.position.set(s * 3.35, k * 1.8 - 0.3, 0)
            seam.rotation.z = s * 0.28
            parent.add(seam)
          }
        }
        break
      }
      case 'comeback': {
        // 6. Broken crystal shards hovering apart initially, smoothly reassembling on discovery!
        const fragGeo = new THREE.OctahedronGeometry(0.68, 0)
        fragGeo.scale(0.6, 1.9, 0.6)
        this.geometries.push(fragGeo)
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2
          const frag = new THREE.Mesh(fragGeo, kintsugiGoldMat)
          frag.userData = {
            angle: ang,
            restRadius: 3.0,
            apartRadius: 5.1,
            apartY: ((i % 3) - 1) * 2.1,
            restY: ((i % 2) - 0.5) * 0.6,
          }
          frag.position.set(Math.cos(ang) * 5.1, frag.userData.apartY, Math.sin(ang) * 5.1)
          parent.add(frag)
          comebackShards.push(frag)
        }
        break
      }
    }

    return comebackShards
  }

  private buildCrystalParticles(
    def: CrystalLandmarkDef,
    styleIndex: number,
    parent: THREE.Group
  ): THREE.ShaderMaterial {
    const count = this.isMobileQuality ? 38 : 90
    const geo = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    const attrs = new Float32Array(count * 3)

    for (let i = 0; i < count; i++) {
      const i3 = i * 3
      const angle = (i / count) * Math.PI * 2
      const r = 2.8 + (i % 7) * 0.36
      positions[i3] = Math.cos(angle) * r
      positions[i3 + 1] = ((i % 13) / 13 - 0.5) * 5.4
      positions[i3 + 2] = Math.sin(angle) * r

      attrs[i3] = angle
      attrs[i3 + 1] = r
      attrs[i3 + 2] = ((i * 37) % 100) / 100
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aOrbit', new THREE.BufferAttribute(attrs, 3))
    this.geometries.push(geo)

    const accent = new THREE.Color(def.accentHex)
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uStyle: { value: styleIndex },
        uDiscover: { value: 0 },
        uNearby: { value: 0 },
        uColor: { value: accent },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aOrbit;
        uniform float uTime;
        uniform float uStyle;
        uniform float uDiscover;
        uniform float uNearby;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          float ang = aOrbit.x + uTime * (0.45 + aOrbit.z * 0.45 + uDiscover * 0.35);
          float rad = aOrbit.y * (1.0 + uNearby * 0.14 + uDiscover * 0.18);
          vec3 p = position;

          if (uStyle < 0.5) {
            // Reinvention: orbiting spiral that reverses direction periodically
            float rev = sin(uTime * 0.45) * 2.4;
            float a = aOrbit.x + rev + aOrbit.z * 3.14;
            p.x = cos(a) * rad * 0.92;
            p.z = sin(a) * rad * 0.92;
            p.y = mod(position.y + uTime * 0.8 + aOrbit.z * 4.0, 6.5) - 3.25;
          } else if (uStyle < 1.5) {
            // Creativity: rhythmic expanding ripple rings
            float ripple = fract(uTime * 0.35 + aOrbit.z);
            float rr = 1.8 + ripple * 4.4;
            p.x = cos(ang) * rr;
            p.z = sin(ang) * rr;
            p.y = sin(ripple * 6.28318) * 0.65 - 1.2;
          } else if (uStyle < 2.5) {
            // Courage: steady upward light sparks
            p.x = cos(ang * 0.5) * (1.2 + aOrbit.z * 2.0);
            p.z = sin(ang * 0.5) * (1.2 + aOrbit.z * 2.0);
            p.y = mod(position.y + uTime * 1.55 + aOrbit.z * 6.0, 8.2) - 2.6;
          } else if (uStyle < 3.5) {
            // Compassion: slow soft floating embers
            float pulse = 0.88 + 0.18 * sin(uTime * 0.9 + aOrbit.z * 6.28);
            p.x = cos(ang * 0.45) * rad * pulse;
            p.z = sin(ang * 0.45) * rad * pulse;
            p.y = sin(aOrbit.x * 1.5 + uTime * 0.5) * 2.2;
          } else if (uStyle < 4.5) {
            // Resilience: slow strong golden pulse
            float beat = 0.82 + 0.32 * pow(0.5 + 0.5 * sin(uTime * 1.6), 3.0);
            p.x = cos(ang * 0.5) * rad * beat;
            p.z = sin(ang * 0.5) * rad * beat;
            p.y = position.y * beat;
          } else {
            // Comeback: draws tightly inward upon discovery
            float pull = mix(1.25, 0.85, uDiscover);
            p.x = cos(ang) * rad * pull;
            p.z = sin(ang) * rad * pull;
            p.y = sin(ang * 2.0 + uTime) * 1.4;
          }

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float sz = (15.0 + aOrbit.z * 11.0) * (1.0 + uNearby * 0.25 + uDiscover * 0.38);
          gl_PointSize = clamp((sz * uPixelRatio) / max(-mv.z, 1.0), 1.6, 9.0);
          vAlpha = 0.42 + uNearby * 0.25 + uDiscover * 0.3;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uDiscover;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float soft = smoothstep(0.5, 0.04, d);
          vec3 col = mix(uColor, vec3(1.0, 0.91, 0.68), uDiscover * 0.65);
          gl_FragColor = vec4(col, soft * vAlpha);
        }
      `,
    })
    this.materials.push(mat)

    const points = new THREE.Points(geo, mat)
    points.position.y = def.position[1]
    points.renderOrder = 3
    parent.add(points)
    return mat
  }

  private loadCrystalAsset(): Promise<void> {
    return loadSharedCrystalGltf(this.loadAbortController.signal)
      .then((gltf) => {
        if (this.disposed) {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              ;(obj as THREE.Mesh).geometry?.dispose()
            }
          })
          return
        }

        const sourceBox = new THREE.Box3().setFromObject(gltf.scene)
        const sourceSize = new THREE.Vector3()
        const sourceCenter = new THREE.Vector3()
        sourceBox.getSize(sourceSize)
        sourceBox.getCenter(sourceCenter)
        const maxDim = Math.max(sourceSize.x, sourceSize.y, sourceSize.z, 0.001)
        // Enlarge crystal cleanly (~6.6 world units tall) so the inner 3D text is crisp & unmistakable
        const normScale = 6.6 / maxDim

        // Pick ONLY the single outermost faceted shell from crystal.glb (avoids 3-layer opaque stacking & cuts ~200k tris!)
        let outerGeo: THREE.BufferGeometry | null = null
        let maxVolume = -1
        const tmpBox = new THREE.Box3()
        const tmpSz = new THREE.Vector3()
        gltf.scene.updateMatrixWorld(true)
        gltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh
            if (mesh.geometry) {
              const cloned = mesh.geometry.clone()
              cloned.applyMatrix4(mesh.matrixWorld)
              cloned.translate(-sourceCenter.x, -sourceCenter.y, -sourceCenter.z)
              cloned.scale(normScale, normScale, normScale)
              cloned.computeBoundingBox()
              if (cloned.boundingBox) {
                tmpBox.copy(cloned.boundingBox)
                tmpBox.getSize(tmpSz)
                const vol = tmpSz.x * tmpSz.y * tmpSz.z
                if (vol > maxVolume) {
                  outerGeo?.dispose()
                  maxVolume = vol
                  outerGeo = cloned
                } else {
                  cloned.dispose()
                }
              } else {
                cloned.dispose()
              }
            }
          }
        })

        if (!outerGeo) return
        ;(outerGeo as THREE.BufferGeometry).computeVertexNormals()
        this.loadedGeometries.push(outerGeo)

        this.instances.forEach((inst) => {
          const fallback = inst.shellGroup.getObjectByName('fallback-crystal')
          if (fallback) inst.shellGroup.remove(fallback)
          const fallbackRim = inst.shellGroup.getObjectByName('fallback-crystal-rim')
          if (fallbackRim) inst.shellGroup.remove(fallbackRim)

          const shellMesh = new THREE.Mesh(outerGeo as THREE.BufferGeometry, inst.crystalMaterial)
          shellMesh.renderOrder = 6
          const rimMesh = new THREE.Mesh(outerGeo as THREE.BufferGeometry, inst.fresnelMaterial)
          rimMesh.scale.setScalar(1.012)
          rimMesh.renderOrder = 8
          inst.shellGroup.add(shellMesh, rimMesh)
        })
      })
      .catch(() => {
        // Fallback faceted crystal meshes remain mounted seamlessly on abort or offline load failure.
      })
  }

  public discoverCrystal(id: string, instant = false): void {
    const inst = this.instances.get(id)
    if (!inst) return
    inst.discovered = true
    if (instant) {
      inst.discoverAnim = 1
    }
  }

  public update(
    time: number,
    dt: number,
    nearbyCrystalId: string | null,
    cameraPos: THREE.Vector3
  ): void {
    const blendRate = 1 - Math.exp(-dt * 4.5)
    _tmpCamPos.copy(cameraPos)

    this.instances.forEach((inst) => {
      const targetNearby = inst.def.id === nearbyCrystalId && !inst.discovered ? 1 : 0
      inst.nearbyBlend += (targetNearby - inst.nearbyBlend) * blendRate

      if (inst.discovered && inst.discoverAnim < 1) {
        inst.discoverAnim = Math.min(1, inst.discoverAnim + dt * 0.42)
      }

      const dAnim = inst.discoverAnim
      const hover = Math.sin(time * 1.1 + inst.def.index * 1.3) * 0.36
      inst.crystalPivot.position.y = inst.baseY + hover

      // Outer glass crystal shell rotates slowly while inner 3D text turns independently to face camera
      inst.shellGroup.rotation.y =
        time * (0.24 + inst.nearbyBlend * 0.2 + dAnim * 0.14) + inst.def.index
      inst.silhouetteGroup.rotation.y = -time * (0.14 + dAnim * 0.18) + inst.def.index * 0.6

      // Keep inner glowing gold name & theme facing camera (never mirrored or edge-on!)
      inst.innerTextPivot.getWorldPosition(_tmpWorldPos)
      inst.innerTextPivot.lookAt(_tmpCamPos)

      // Smooth amber glass clearing & gold Fresnel brilliance on discovery
      inst.crystalMaterial.opacity = 0.38 - dAnim * 0.22
      inst.crystalMaterial.emissiveIntensity = 0.34 + inst.nearbyBlend * 0.42 + dAnim * 0.48
      inst.crystalMaterial.color.copy(_colAmberBase).lerp(_colAmberLit, dAnim)
      inst.crystalMaterial.emissive.copy(_colEmissiveBase).lerp(_colEmissiveLit, dAnim)
      inst.fresnelMaterial.uniforms.uIntensity.value = 0.46 + inst.nearbyBlend * 0.28 + dAnim * 0.48

      // Inner ash core converges into letters -> Name fades in first -> Theme fades in last
      inst.coreAshMat.uniforms.uTime.value = time
      inst.coreAshMat.uniforms.uDiscover.value = dAnim

      const nameAlpha = dAnim <= 0.12 ? 0 : Math.min(1, (dAnim - 0.12) / 0.52)
      const themeAlpha = dAnim <= 0.55 ? 0 : Math.min(1, (dAnim - 0.55) / 0.4)
      inst.nameMat.opacity = nameAlpha
      inst.themeMat.opacity = themeAlpha

      // Undiscovered vertical light column fades cleanly once discovered
      const beamVis = 1.0 - Math.min(1, dAnim * 1.6)
      inst.lightColumnMesh.visible = beamVis > 0.01
      inst.lightColumnMat.uniforms.uTime.value = time
      inst.lightColumnMat.uniforms.uVisibility.value = beamVis

      // Comeback crystal (index 6): broken fragments reassemble cleanly around the crystal on discovery
      if (inst.comebackShards.length > 0) {
        const reassemble = dAnim * dAnim * (3 - 2 * dAnim)
        for (let s = 0; s < inst.comebackShards.length; s++) {
          const frag = inst.comebackShards[s]
          const ud = frag.userData as {
            angle: number
            restRadius: number
            apartRadius: number
            apartY: number
            restY: number
          }
          const r = ud.apartRadius + (ud.restRadius - ud.apartRadius) * reassemble
          const y = ud.apartY + (ud.restY - ud.apartY) * reassemble
          frag.position.set(Math.cos(ud.angle) * r, y, Math.sin(ud.angle) * r)
          frag.rotation.y = ud.angle + time * 0.35
          frag.rotation.z = (1 - reassemble) * 0.65
        }
      }

      inst.accentLight.intensity = 1.6 + inst.nearbyBlend * 1.6 + dAnim * 2.4
      inst.particleMat.uniforms.uTime.value = time
      inst.particleMat.uniforms.uDiscover.value = dAnim
      inst.particleMat.uniforms.uNearby.value = inst.nearbyBlend
    })
  }

  public dispose(): void {
    this.disposed = true
    this.loadAbortController.abort()
    for (const g of this.geometries) g.dispose()
    for (const g of this.loadedGeometries) g.dispose()
    for (const m of this.materials) m.dispose()
    for (const t of this.textures) t.dispose()
    this.instances.clear()
    this.group.clear()
  }
}
