import * as THREE from 'three'
import type { QualityTier } from './performanceBudget'
import {
  SPATIAL_FESTIVAL_CARDS,
  computeCrystalFloatY,
  computeCrystalWorldHeight,
  resolveResponsiveCrystalPos,
  smoothstep,
  type SpatialFestivalCard,
} from './CinematicFlightTimeline'
import {
  SHARED_CRYSTAL_GLB_URL,
  isAbortLikeError,
  loadSharedCrystalGltf,
} from './sharedCrystalAsset'

const CRYSTAL_GLB_URL = SHARED_CRYSTAL_GLB_URL

export interface CrystalRevealStroke {
  u: number
  v: number
  radius: number
  cleared?: boolean
}

// ============================================================================
// DELICATE ROTATING OUTER GEODESIC WIREFRAME CAGE
// ============================================================================

function extractUniqueVerticesGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.attributes.position
  const unique: number[] = []
  const seen = new Set<string>()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const key = `${Math.round(x * 100)},${Math.round(y * 100)},${Math.round(z * 100)}`
    if (!seen.has(key)) {
      seen.add(key)
      unique.push(x, y, z)
    }
  }
  const ptsGeo = new THREE.BufferGeometry()
  ptsGeo.setAttribute('position', new THREE.Float32BufferAttribute(unique, 3))
  return ptsGeo
}

interface SharedCrystalPart {
  geometry: THREE.BufferGeometry
  localMatrix: THREE.Matrix4
  baseMap: THREE.Texture | null
  baseColor: THREE.Color
  partIndex: number
}

interface CrystalShaderUniforms {
  uRevealMask: { value: THREE.Texture }
  uRevealProgress: { value: number }
  uEnvAlpha: { value: number }
  uTime: { value: number }
  uPulseEnergy: { value: number }
  uCursorUv: { value: THREE.Vector2 }
  uCursorActive: { value: number }
  uTunnelLight: { value: number }
}

interface CrystalClusterNode {
  id: string
  card: SpatialFestivalCard
  focusT: number
  root: THREE.Group
  modelGroup: THREE.Group
  instanceHolder: THREE.Group | null
  cageGroup: THREE.Group
  crystalMaterials: THREE.MeshPhysicalMaterial[]
  shaderUniforms: CrystalShaderUniforms
  revealMaskCanvas: HTMLCanvasElement
  revealMaskCtx: CanvasRenderingContext2D | null
  revealMaskTex: THREE.CanvasTexture
  coreMat: THREE.SpriteMaterial
  cageLineMat: THREE.LineBasicMaterial
  cageDotMat: THREE.PointsMaterial
  baseTilt: [number, number, number]
  cageSpin: [number, number, number]
  phase: number
  emissiveTint: THREE.Color
  targetReveal: number
  smoothReveal: number
  pulseEnergy: number
  cursorBoost: number
}

const _tmpResponsivePos = new THREE.Vector3()

/**
 * Authoritative 3D Crystal Relic Manager.
 *
 * Loads `/assets/crystal.glb` ONCE via GLTFLoader and reuses its exact 3 mineral
 * geometries and embedded JPEG mineral textures across all 6 floating artist crystals
 * (zero procedural prism replacement).
 *
 * Initial state: Opaque, shiny smoky amber glass with deep burnt-orange undertones,
 * champagne-gold reflections, polished reflective facets, and a subtle illuminated amber core.
 *
 * Rub-to-Reveal: Samples per-crystal `uRevealMask` (updated along the visitor's actual cursor/touch
 * path) so the smoky amber surface progressively clears into a transparent polished amber window,
 * illuminating internal golden veins and following the cursor with subtle golden light.
 */
export class AshboundEmberRelics {
  public readonly group = new THREE.Group()
  private readonly nodes: CrystalClusterNode[] = []
  private readonly disposables: Array<{ dispose: () => void }> = []
  private readonly sharedGeometries: THREE.BufferGeometry[] = []
  private readonly sharedTextures: THREE.Texture[] = []
  private readonly isSoftwareGl: boolean
  private readonly qualityTier: QualityTier
  private isDisposed = false
  private crystalLoaded = false
  private loadStarted = false
  private loadFailed = false
  private readonly loadAbortController = new AbortController()

  constructor(qualityTier: QualityTier, isSoftwareGl = false) {
    this.qualityTier = qualityTier
    this.isSoftwareGl = isSoftwareGl
    this.group.name = 'MokshaAuthoritativeCrystalGLBRelics'

    // Shared circular sprite texture for warm champagne-gold geodesic cage vertices
    const dotCanvas = document.createElement('canvas')
    dotCanvas.width = 32
    dotCanvas.height = 32
    const dctx = dotCanvas.getContext('2d')
    if (dctx) {
      const g = dctx.createRadialGradient(16, 16, 0, 16, 16, 15)
      g.addColorStop(0, 'rgba(255, 240, 214, 1)')
      g.addColorStop(0.45, 'rgba(255, 193, 90, 0.78)')
      g.addColorStop(1, 'rgba(242, 163, 58, 0)')
      dctx.fillStyle = g
      dctx.fillRect(0, 0, 32, 32)
    }
    const dotTex = new THREE.CanvasTexture(dotCanvas)
    dotTex.colorSpace = THREE.SRGBColorSpace
    this.disposables.push(dotTex)

    // Shared radial amber core glow texture (placed inside the 3D crystal volume)
    const coreCanvas = document.createElement('canvas')
    coreCanvas.width = 128
    coreCanvas.height = 128
    const cctx = coreCanvas.getContext('2d')
    if (cctx) {
      const cg = cctx.createRadialGradient(64, 64, 0, 64, 64, 62)
      cg.addColorStop(0, 'rgba(255, 240, 214, 0.95)')
      cg.addColorStop(0.24, 'rgba(255, 193, 90, 0.82)')
      cg.addColorStop(0.55, 'rgba(217, 92, 24, 0.42)')
      cg.addColorStop(0.82, 'rgba(169, 67, 18, 0.14)')
      cg.addColorStop(1, 'rgba(8, 6, 4, 0)')
      cctx.fillStyle = cg
      cctx.fillRect(0, 0, 128, 128)
    }
    const coreTex = new THREE.CanvasTexture(coreCanvas)
    coreTex.colorSpace = THREE.SRGBColorSpace
    this.disposables.push(coreTex)

    // Pre-create the 6 floating spatial anchor groups + rotating antique-gold geodesic cages
    const emissivePalette = [
      new THREE.Color('#D95C18'),
      new THREE.Color('#F07822'),
      new THREE.Color('#F2A33A'),
      new THREE.Color('#A94312'),
      new THREE.Color('#E88B28'),
      new THREE.Color('#D95C18'),
    ]

    SPATIAL_FESTIVAL_CARDS.forEach((card, idx) => {
      const v = card.variation
      const root = new THREE.Group()
      root.position.set(card.worldPos[0], card.worldPos[1], card.worldPos[2])
      root.visible = false

      const modelGroup = new THREE.Group()
      // Controlled orientation variation per crystal while keeping natural upright mineral silhouette
      const yawSpread = (idx % 2 === 0 ? 1 : -1) * 0.42 + idx * 0.38
      const baseTilt: [number, number, number] = [
        v.crystalTilt[0] * 0.65,
        yawSpread,
        v.crystalTilt[2] * 0.7,
      ]
      modelGroup.rotation.set(baseTilt[0], baseTilt[1], baseTilt[2])
      root.add(modelGroup)

      // Internal illuminated amber core inside the 3D crystal volume
      const coreMat = new THREE.SpriteMaterial({
        map: coreTex,
        color: new THREE.Color('#F2A33A'),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      })
      const coreSprite = new THREE.Sprite(coreMat)
      coreSprite.scale.set(v.worldHeight * 0.46, v.worldHeight * 0.68, 1)
      coreSprite.renderOrder = 3
      modelGroup.add(coreSprite)
      this.disposables.push(coreMat)

      // Per-crystal dynamic 2D UV reveal mask texture (128x192)
      const revealMaskCanvas = document.createElement('canvas')
      revealMaskCanvas.width = 128
      revealMaskCanvas.height = 192
      const revealMaskCtx = revealMaskCanvas.getContext('2d')
      if (revealMaskCtx) {
        revealMaskCtx.fillStyle = '#000000'
        revealMaskCtx.fillRect(0, 0, 128, 192)
      }
      const revealMaskTex = new THREE.CanvasTexture(revealMaskCanvas)
      revealMaskTex.minFilter = THREE.LinearFilter
      revealMaskTex.magFilter = THREE.LinearFilter
      revealMaskTex.needsUpdate = true
      this.disposables.push(revealMaskTex)

      const shaderUniforms: CrystalShaderUniforms = {
        uRevealMask: { value: revealMaskTex },
        uRevealProgress: { value: 0 },
        uEnvAlpha: { value: 0 },
        uTime: { value: 0 },
        uPulseEnergy: { value: 0 },
        uCursorUv: { value: new THREE.Vector2(0.5, 0.5) },
        uCursorActive: { value: 0 },
        uTunnelLight: { value: 0.45 },
      }

      // Delicate rotating outer antique-gold geodesic wireframe cage proportioned to crystal height
      const cageGroup = new THREE.Group()
      const cageRadius = v.worldHeight * 0.52 * v.cageRadiusMultiplier
      const icoGeo = new THREE.IcosahedronGeometry(cageRadius, 1)
      icoGeo.scale(0.96, v.cageStretchY * 0.96, 0.96)
      const cageWireGeo = new THREE.WireframeGeometry(icoGeo)
      const cageDotGeo = extractUniqueVerticesGeometry(icoGeo)
      icoGeo.dispose()

      const cageLineMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(idx % 2 === 0 ? '#E8C98D' : '#A98743'),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
      const cageLines = new THREE.LineSegments(cageWireGeo, cageLineMat)
      cageLines.renderOrder = 6
      cageGroup.add(cageLines)

      const cageDotMat = new THREE.PointsMaterial({
        map: dotTex,
        color: new THREE.Color('#FFF0D6'),
        size: 0.088,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
      const cageDots = new THREE.Points(cageDotGeo, cageDotMat)
      cageDots.renderOrder = 7
      cageGroup.add(cageDots)

      root.add(cageGroup)
      this.group.add(root)

      this.disposables.push(cageWireGeo, cageLineMat, cageDotGeo, cageDotMat)

      this.nodes.push({
        id: card.id,
        card,
        focusT: card.focusT,
        root,
        modelGroup,
        instanceHolder: null,
        cageGroup,
        crystalMaterials: [],
        shaderUniforms,
        revealMaskCanvas,
        revealMaskCtx,
        revealMaskTex,
        coreMat,
        cageLineMat,
        cageDotMat,
        baseTilt,
        cageSpin: v.cageSpin,
        phase: idx * 1.18,
        emissiveTint: emissivePalette[idx % emissivePalette.length],
        targetReveal: 0,
        smoothReveal: 0,
        pulseEnergy: 0,
        cursorBoost: 0,
      })
    })

    // Defer loading `/assets/crystal.glb` until AshboundEmberRelics actually enters view
    // so unused legacy flight relics never compete with active intro assets on startup.
  }

  private attachSmokyAmberRevealShader(
    mat: THREE.MeshPhysicalMaterial,
    uniforms: CrystalShaderUniforms,
    localMatrix: THREE.Matrix4
  ): void {
    const localMatUniform = { value: localMatrix.clone() }
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRevealMask = uniforms.uRevealMask
      shader.uniforms.uRevealProgress = uniforms.uRevealProgress
      shader.uniforms.uEnvAlpha = uniforms.uEnvAlpha
      shader.uniforms.uTime = uniforms.uTime
      shader.uniforms.uPulseEnergy = uniforms.uPulseEnergy
      shader.uniforms.uCursorUv = uniforms.uCursorUv
      shader.uniforms.uCursorActive = uniforms.uCursorActive
      shader.uniforms.uTunnelLight = uniforms.uTunnelLight
      shader.uniforms.uPartMatrix = localMatUniform

      shader.vertexShader =
        `
        uniform mat4 uPartMatrix;
        varying vec3 vCrystalNormPos;
        varying vec3 vCrystalWorldPos;
        varying vec3 vCrystalWorldNormal;
      ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vec4 normLocal = uPartMatrix * vec4(position, 1.0);
          vCrystalNormPos = normLocal.xyz;
          vCrystalWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          vCrystalWorldNormal = normalize(mat3(modelMatrix) * normal);
        `
        )

      shader.fragmentShader =
        `
        uniform sampler2D uRevealMask;
        uniform float uRevealProgress;
        uniform float uEnvAlpha;
        uniform float uTime;
        uniform float uPulseEnergy;
        uniform vec2 uCursorUv;
        uniform float uCursorActive;
        uniform float uTunnelLight;
        varying vec3 vCrystalNormPos;
        varying vec3 vCrystalWorldPos;
        varying vec3 vCrystalWorldNormal;
      ` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            // Map normalized crystal coordinates [-0.32..0.32, -0.5..0.5] into screen-aligned crystal UV [0..1]
            vec2 crystalUv = vec2(
              clamp(vCrystalNormPos.x / 0.56 + 0.5, 0.0, 1.0),
              clamp(0.5 - vCrystalNormPos.y / 0.96, 0.0, 1.0)
            );
            float revealMask = texture2D(uRevealMask, crystalUv).r;
            float effectiveReveal = clamp(max(revealMask, uRevealProgress * 0.85), 0.0, 1.0);

            // Preserve natural mineral texture relief while remapping into rich Smoky Amber Glass
            // with deep burnt-orange undertones (#A94312 -> #D95C18 -> #F2A33A) and champagne-gold facets (#E8C98D)
            float texLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            vec3 deepObsidianAmber = vec3(0.11, 0.04, 0.015);
            vec3 burntOrange = vec3(0.663, 0.263, 0.071);   // #A94312
            vec3 phoenixOrange = vec3(0.851, 0.361, 0.094); // #D95C18
            vec3 warmAmber = vec3(0.949, 0.639, 0.227);     // #F2A33A
            vec3 champagneGold = vec3(0.910, 0.788, 0.553); // #E8C98D

            vec3 smokyAmber = mix(deepObsidianAmber, burntOrange, smoothstep(0.08, 0.52, texLuma));
            smokyAmber = mix(smokyAmber, phoenixOrange, smoothstep(0.38, 0.78, texLuma));
            smokyAmber = mix(smokyAmber, champagneGold, smoothstep(0.68, 0.98, texLuma) * 0.72);

            // Subtle illuminated amber core radiating from the center of the 3D crystal volume
            float radialCore = 1.0 - smoothstep(0.0, 0.48, length(vec2(vCrystalNormPos.x * 1.45, vCrystalNormPos.y * 0.92)));
            vec3 coreRadiance = mix( phoenixOrange, warmAmber, radialCore ) * (0.28 + 0.36 * effectiveReveal) * radialCore;

            diffuseColor.rgb = smokyAmber + coreRadiance;
          `
          )
          .replace(
            '#include <emissivemap_fragment>',
            `
            #include <emissivemap_fragment>
            vec2 eCrystalUv = vec2(
              clamp(vCrystalNormPos.x / 0.56 + 0.5, 0.0, 1.0),
              clamp(0.5 - vCrystalNormPos.y / 0.96, 0.0, 1.0)
            );
            float eRevealMask = texture2D(uRevealMask, eCrystalUv).r;
            float eReveal = clamp(max(eRevealMask, uRevealProgress * 0.85), 0.0, 1.0);

            // Fresnel champagne-gold facet rim reflection so polished facets always gleam
            vec3 viewDirW = normalize(cameraPosition - vCrystalWorldPos);
            float fresnelRim = pow(1.0 - abs(dot(viewDirW, normalize(vCrystalWorldNormal))), 2.35);
            vec3 champagneFacetRim = vec3(0.910, 0.788, 0.553) * fresnelRim * (0.58 + uTunnelLight * 0.35);

            // Internal golden veins that illuminate along the rub-to-reveal boundary & inside cleared amber
            float veinPattern = sin(vCrystalNormPos.y * 28.0 + vCrystalNormPos.x * 19.0) *
                                cos(vCrystalNormPos.y * 17.0 - vCrystalNormPos.z * 23.0);
            float veinLine = smoothstep(0.76, 0.96, abs(veinPattern));
            float revealEdge = smoothstep(0.04, 0.45, eReveal) * (1.0 - smoothstep(0.65, 0.98, eReveal) * 0.45);
            vec3 goldenVeins = vec3(1.0, 0.757, 0.353) * veinLine * (0.12 + revealEdge * 0.95 + uPulseEnergy * 0.65);

            // Subtle golden cursor light following the visitor's rub trajectory
            float cursorDist = distance(eCrystalUv, uCursorUv);
            float cursorLight = exp(-cursorDist * cursorDist * 28.0) * uCursorActive;
            vec3 cursorGlow = vec3(1.0, 0.88, 0.64) * cursorLight * 0.75;

            totalEmissiveRadiance += champagneFacetRim + goldenVeins + cursorGlow;

            // Opaque smoky amber glass initially (0.96 alpha) -> clears smoothly along the rubbed mask
            // to a transparent amber window (~0.24 center alpha) while keeping reflective facet edges!
            float centerWindowAlpha = mix(0.96, 0.22, smoothstep(0.08, 0.82, eReveal));
            float facetEdgeKeep = fresnelRim * 0.46;
            diffuseColor.a = uEnvAlpha * clamp(max(centerWindowAlpha, facetEdgeKeep), 0.0, 0.97);
          `
          )
    }
  }

  private ensureCrystalAssetLoaded(): void {
    if (this.loadStarted || this.isDisposed) return
    this.loadStarted = true
    void this.loadSharedCrystalAsset()
  }

  private mountFallbackProceduralCrystals(): void {
    const fallbackGeo = new THREE.OctahedronGeometry(0.46, 0)
    fallbackGeo.scale(0.68, 1.08, 0.68)
    fallbackGeo.computeVertexNormals()
    this.sharedGeometries.push(fallbackGeo)

    const identity = new THREE.Matrix4()
    for (let nodeIdx = 0; nodeIdx < this.nodes.length; nodeIdx++) {
      const node = this.nodes[nodeIdx]
      if (node.instanceHolder) continue
      const initialScale = computeCrystalWorldHeight(node.card, nodeIdx, 1.77)
      const instanceHolder = new THREE.Group()
      instanceHolder.scale.setScalar(initialScale)
      node.instanceHolder = instanceHolder

      const pbrMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#E8B268'),
        roughness: this.isSoftwareGl ? 0.24 : 0.16,
        metalness: 0.18,
        clearcoat: 0.9,
        clearcoatRoughness: 0.14,
        ior: 1.62,
        emissive: node.emissiveTint.clone(),
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.96,
        depthWrite: true,
        side: THREE.FrontSide,
      })
      this.attachSmokyAmberRevealShader(pbrMat, node.shaderUniforms, identity)

      const subMesh = new THREE.Mesh(fallbackGeo, pbrMat)
      subMesh.renderOrder = 5
      instanceHolder.add(subMesh)

      node.crystalMaterials.push(pbrMat)
      this.disposables.push(pbrMat)
      node.modelGroup.add(instanceHolder)
    }
  }

  private async loadSharedCrystalAsset(): Promise<void> {
    try {
      const gltf = await loadSharedCrystalGltf(this.loadAbortController.signal)

      if (this.isDisposed) {
        this.disposeLoadedScene(gltf.scene)
        return
      }

      const root = gltf.scene
      root.updateMatrixWorld(true)

      // Compute exact world-space bounding box of the natural mineral model
      const box = new THREE.Box3().setFromObject(root)
      const size = box.getSize(new THREE.Vector3())
      const center = box.getCenter(new THREE.Vector3())
      const maxDim = Math.max(size.y, size.x, size.z, 0.001)
      const normalizeScale = 1.0 / maxDim

      // Normalization matrix centers the exact GLB geometry at origin and scales max extent to 1.0
      const normMatrix = new THREE.Matrix4()
        .makeScale(normalizeScale, normalizeScale, normalizeScale)
        .multiply(new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z))

      const parts: SharedCrystalPart[] = []
      const seenTextures = new Set<THREE.Texture>()
      let partIndex = 0

      root.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return
        const mesh = obj as THREE.Mesh
        const geo = mesh.geometry
        if (!geo) return

        // Preserve exact GLB vertex data & baked normals without altering geometry
        if (!geo.attributes.normal) {
          geo.computeVertexNormals()
        }
        geo.computeBoundingSphere()
        this.sharedGeometries.push(geo)

        const rawMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
        const basicMat = rawMat as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial | undefined
        const map = basicMat?.map ?? null
        if (map && !seenTextures.has(map)) {
          map.colorSpace = THREE.SRGBColorSpace
          map.anisotropy = this.qualityTier === 'performance' ? 2 : 4
          map.needsUpdate = true
          seenTextures.add(map)
          this.sharedTextures.push(map)
        }

        const localMatrix = new THREE.Matrix4().multiplyMatrices(normMatrix, mesh.matrixWorld)
        parts.push({
          geometry: geo,
          localMatrix,
          baseMap: map,
          baseColor: basicMat?.color ? basicMat.color.clone() : new THREE.Color('#ffffff'),
          partIndex: partIndex++,
        })

        // Dispose original unlit material instances cleanly after extracting texture references
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose())
        } else {
          mesh.material?.dispose()
        }
      })

      if (parts.length === 0) {
        throw new Error('crystal.glb contained zero mesh primitives')
      }

      // Mount shared crystal.glb geometry + textures into all 6 spatial crystal nodes
      for (let nodeIdx = 0; nodeIdx < this.nodes.length; nodeIdx++) {
        const node = this.nodes[nodeIdx]
        const initialScale = computeCrystalWorldHeight(node.card, nodeIdx, 1.77)

        const instanceHolder = new THREE.Group()
        instanceHolder.scale.setScalar(initialScale)
        node.instanceHolder = instanceHolder

        for (const part of parts) {
          // Smoky amber glass PBR surface with deep burnt-orange undertones & champagne-gold reflections
          const warmAlbedos = ['#F0C27B', '#E8B268', '#DF9E52']
          const pbrMat = new THREE.MeshPhysicalMaterial({
            map: part.baseMap,
            bumpMap: part.baseMap,
            bumpScale: 0.018,
            color: new THREE.Color(warmAlbedos[part.partIndex % warmAlbedos.length]),
            roughness: this.isSoftwareGl ? 0.24 : 0.16,
            metalness: 0.18,
            clearcoat: 0.92,
            clearcoatRoughness: 0.12,
            reflectivity: 0.96,
            ior: 1.62,
            specularIntensity: 1.15,
            specularColor: new THREE.Color('#E8C98D'),
            envMapIntensity: this.isSoftwareGl ? 1.65 : 1.58,
            emissive: node.emissiveTint.clone(),
            emissiveMap: part.baseMap,
            emissiveIntensity: 0.28,
            transparent: true,
            opacity: 0.96,
            depthWrite: true,
            side: THREE.FrontSide,
          })

          this.attachSmokyAmberRevealShader(pbrMat, node.shaderUniforms, part.localMatrix)

          const subMesh = new THREE.Mesh(part.geometry, pbrMat)
          subMesh.matrixAutoUpdate = false
          subMesh.matrix.copy(part.localMatrix)
          subMesh.renderOrder = 5
          instanceHolder.add(subMesh)

          node.crystalMaterials.push(pbrMat)
          this.disposables.push(pbrMat)
        }

        node.modelGroup.add(instanceHolder)
      }

      this.crystalLoaded = true
      if (import.meta.env.DEV) {
        console.info(
          `[AshboundEmberRelics] Loaded ${CRYSTAL_GLB_URL} once (${parts.length} shared mineral submeshes, ${this.sharedTextures.length} embedded textures, 6 instances)`
        )
      }
    } catch (err) {
      if (this.isDisposed || isAbortLikeError(err)) {
        return
      }
      this.loadFailed = true
      this.mountFallbackProceduralCrystals()
      if (import.meta.env.DEV) {
        console.warn(
          `[AshboundEmberRelics] Using procedural crystal fallback after ${CRYSTAL_GLB_URL} failed:`,
          err
        )
      }
    }
  }

  private disposeLoadedScene(scene: THREE.Object3D): void {
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        mesh.geometry?.dispose()
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial
          std.map?.dispose()
          m?.dispose()
        }
      }
    })
  }

  public isLoaded(): boolean {
    return this.crystalLoaded
  }

  public hasLoadError(): boolean {
    return this.loadFailed
  }

  public setRelicReveal(cardId: string, ratio: number, stroke?: CrystalRevealStroke): void {
    const clamped = THREE.MathUtils.clamp(ratio, 0, 1)
    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i]
      if (node.id !== cardId) continue

      if (clamped > node.targetReveal + 0.005 || stroke) {
        node.pulseEnergy = Math.min(1.0, node.pulseEnergy + 0.48)
      }
      node.targetReveal = clamped

      const ctx = node.revealMaskCtx
      if (ctx) {
        const w = node.revealMaskCanvas.width
        const h = node.revealMaskCanvas.height
        if (clamped === 0 && stroke?.cleared === false) {
          ctx.globalCompositeOperation = 'source-over'
          ctx.fillStyle = '#000000'
          ctx.fillRect(0, 0, w, h)
          node.revealMaskTex.needsUpdate = true
        } else if (stroke?.cleared || clamped >= 0.99) {
          // Smoothly clear the central crystal volume window while keeping natural rim
          const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.72)
          g.addColorStop(0, 'rgba(255, 255, 255, 1)')
          g.addColorStop(0.75, 'rgba(255, 255, 255, 0.94)')
          g.addColorStop(1, 'rgba(255, 255, 255, 0.35)')
          ctx.globalCompositeOperation = 'lighter'
          ctx.fillStyle = g
          ctx.fillRect(0, 0, w, h)
          node.revealMaskTex.needsUpdate = true
        } else if (stroke) {
          const cx = THREE.MathUtils.clamp(stroke.u, 0, 1) * w
          const cy = THREE.MathUtils.clamp(stroke.v, 0, 1) * h
          const r = Math.max(10, stroke.radius * w * 1.18)
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
          g.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
          g.addColorStop(0.58, 'rgba(255, 255, 255, 0.65)')
          g.addColorStop(1, 'rgba(255, 255, 255, 0)')
          ctx.globalCompositeOperation = 'lighter'
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.arc(cx, cy, r, 0, Math.PI * 2)
          ctx.fill()
          node.revealMaskTex.needsUpdate = true

          node.shaderUniforms.uCursorUv.value.set(stroke.u, stroke.v)
          node.cursorBoost = 1.0
        }
      }
      break
    }
  }

  public update(
    dt: number,
    time: number,
    journeyProgress: number,
    inJourneyZone: boolean,
    tunnelLight = 0.45,
    aspect = 1.77
  ): void {
    if (!inJourneyZone) {
      this.group.visible = false
      return
    }
    this.ensureCrystalAssetLoaded()
    this.group.visible = true

    const revealLerp = 1 - Math.exp(-dt * 7.5)
    const pulseDecay = Math.exp(-dt * 2.6)
    const cursorDecay = Math.exp(-dt * 4.2)

    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i]
      const deltaT = journeyProgress - node.focusT
      if (deltaT < -0.145 || deltaT > 0.115) {
        node.root.visible = false
        continue
      }

      const env = smoothstep(-0.14, -0.025, deltaT) * (1 - smoothstep(0.032, 0.11, deltaT))
      if (env <= 0.01) {
        node.root.visible = false
        continue
      }

      node.root.visible = true
      node.smoothReveal = THREE.MathUtils.lerp(node.smoothReveal, node.targetReveal, revealLerp)
      node.pulseEnergy *= pulseDecay
      node.cursorBoost *= cursorDecay

      // Synchronized responsive placement & world height (pixel-for-pixel match with projectSpatialCardsToViewport!)
      resolveResponsiveCrystalPos(node.card, aspect, _tmpResponsivePos)
      const floatY = computeCrystalFloatY(time, i)
      node.root.position.set(_tmpResponsivePos.x, _tmpResponsivePos.y + floatY, _tmpResponsivePos.z)
      node.root.scale.setScalar(1.0)
      if (node.instanceHolder) {
        const exactWorldHeight = computeCrystalWorldHeight(node.card, i, aspect)
        node.instanceHolder.scale.setScalar(exactWorldHeight)
      }

      // Gentle slow multi-axis mineral rotation so natural crystal facets catch shifting orange & gold light
      node.modelGroup.rotation.set(
        node.baseTilt[0] + Math.sin(time * 0.34 + node.phase) * 0.05,
        node.baseTilt[1] + time * (0.14 + (i % 3) * 0.035),
        node.baseTilt[2] + Math.cos(time * 0.30 + node.phase) * 0.035
      )

      // Outer antique-gold geodesic wireframe cage rotates smoothly and continuously
      node.cageGroup.rotation.set(
        time * node.cageSpin[0] + node.phase,
        time * node.cageSpin[1] + node.phase * 0.6,
        time * node.cageSpin[2]
      )

      const reveal = node.smoothReveal
      const pulse = node.pulseEnergy
      const breathe = 0.92 + 0.08 * Math.sin(time * 1.45 + node.phase)

      // Update per-crystal shader uniforms
      node.shaderUniforms.uRevealProgress.value = reveal
      node.shaderUniforms.uEnvAlpha.value = env
      node.shaderUniforms.uTime.value = time
      node.shaderUniforms.uPulseEnergy.value = pulse
      node.shaderUniforms.uCursorActive.value = node.cursorBoost
      node.shaderUniforms.uTunnelLight.value = tunnelLight

      // Subtle internal amber core sprite inside the 3D crystal volume
      node.coreMat.opacity = env * (0.34 + reveal * 0.42 + pulse * 0.24) * breathe

      const emissivePower =
        (0.24 + reveal * 0.38 + pulse * 0.44 + tunnelLight * 0.18) * breathe
      const roughnessVal = THREE.MathUtils.lerp(this.isSoftwareGl ? 0.24 : 0.16, 0.09, reveal)
      for (let m = 0; m < node.crystalMaterials.length; m++) {
        const mat = node.crystalMaterials[m]
        mat.opacity = env * 0.96
        // Once surface begins clearing, disable depthWrite so interior core & suspended lettering remain crisp
        mat.depthWrite = env > 0.42 && reveal < 0.18
        mat.roughness = roughnessVal
        mat.emissiveIntensity = emissivePower
      }

      node.cageLineMat.opacity = env * (0.34 + 0.28 * reveal)
      node.cageDotMat.opacity = env * (0.56 + 0.34 * reveal)
    }
  }

  public dispose(): void {
    this.isDisposed = true
    this.loadAbortController.abort()
    for (const g of this.sharedGeometries) {
      g.dispose()
    }
    this.sharedGeometries.length = 0
    for (const tex of this.sharedTextures) {
      tex.dispose()
    }
    this.sharedTextures.length = 0
    for (const d of this.disposables) {
      d.dispose()
    }
    this.disposables.length = 0
  }
}
