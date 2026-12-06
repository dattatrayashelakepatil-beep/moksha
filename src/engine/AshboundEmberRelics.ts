import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import type { QualityTier } from './performanceBudget'
import {
  SPATIAL_FESTIVAL_CARDS,
  resolveResponsiveCrystalPos,
  smoothstep,
  type SpatialFestivalCard,
} from './CinematicFlightTimeline'

const CRYSTAL_GLB_URL = '/assets/crystal.glb'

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

interface CrystalClusterNode {
  id: string
  card: SpatialFestivalCard
  focusT: number
  root: THREE.Group
  modelGroup: THREE.Group
  cageGroup: THREE.Group
  crystalMaterials: THREE.MeshPhysicalMaterial[]
  cageLineMat: THREE.LineBasicMaterial
  cageDotMat: THREE.PointsMaterial
  baseTilt: [number, number, number]
  baseScale: number
  cageSpin: [number, number, number]
  phase: number
  emissiveTint: THREE.Color
  targetReveal: number
  smoothReveal: number
  pulseEnergy: number
}

const _tmpResponsivePos = new THREE.Vector3()

/**
 * Authoritative 3D Crystal Relic Manager.
 *
 * Loads `/assets/crystal.glb` ONCE via GLTFLoader and reuses its exact 3 mineral
 * geometries and embedded JPEG mineral textures across all 6 floating artist crystals
 * (zero procedural prism replacement).
 *
 * Converts the model's `KHR_materials_unlit` materials into physically lit PBR mineral
 * surfaces (`MeshPhysicalMaterial`) preserving the natural crystal form, ridges, and
 * surface details while integrating warm Phoenix-orange, burnt-copper, amber, and
 * molten-gold specular/environment reflections plus subtle controlled internal amber glow.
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
  private loadFailed = false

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

    // Pre-create the 6 floating spatial anchor groups + rotating antique-gold geodesic cages
    const emissivePalette = [
      new THREE.Color('#D95C18'),
      new THREE.Color('#F07822'),
      new THREE.Color('#F2A33A'),
      new THREE.Color('#C85416'),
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
      const yawSpread = ((idx % 2 === 0 ? 1 : -1) * 0.42) + idx * 0.38
      const baseTilt: [number, number, number] = [
        v.crystalTilt[0] * 0.65,
        yawSpread,
        v.crystalTilt[2] * 0.7,
      ]
      modelGroup.rotation.set(baseTilt[0], baseTilt[1], baseTilt[2])
      root.add(modelGroup)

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
        cageGroup,
        crystalMaterials: [],
        cageLineMat,
        cageDotMat,
        baseTilt,
        baseScale: v.worldHeight * 0.96,
        cageSpin: v.cageSpin,
        phase: idx * 1.18,
        emissiveTint: emissivePalette[idx % emissivePalette.length],
        targetReveal: 0,
        smoothReveal: 0,
        pulseEnergy: 0,
      })
    })

    // Load authoritative `/assets/crystal.glb` ONCE and instantiate across all 6 nodes
    void this.loadSharedCrystalAsset()
  }

  private async loadSharedCrystalAsset(): Promise<void> {
    const dracoLoader = new DRACOLoader()
    dracoLoader.setDecoderPath('/draco/')
    const loader = new GLTFLoader()
    loader.setDRACOLoader(dracoLoader)

    try {
      const gltf = await loader.loadAsync(CRYSTAL_GLB_URL)
      dracoLoader.dispose()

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
        // Controlled subtle scale diversity per crystal instance (0.94..1.08)
        const scaleVariant = node.baseScale * (0.94 + (nodeIdx % 3) * 0.06)

        const instanceHolder = new THREE.Group()
        instanceHolder.scale.setScalar(scaleVariant)

        for (const part of parts) {
          // Convert KHR_materials_unlit to physically lit mineral PBR surface preserving original texture
          // while warmly harmonizing into MOKSHA X's Orange, Amber & Molten Gold universe (ZERO green/cyan!)
          const warmAlbedos = ['#F5D7AE', '#EBC48D', '#E6B778']
          const pbrMat = new THREE.MeshPhysicalMaterial({
            map: part.baseMap,
            bumpMap: part.baseMap,
            bumpScale: 0.014,
            color: new THREE.Color(warmAlbedos[part.partIndex % warmAlbedos.length]),
            roughness: this.isSoftwareGl ? 0.34 : 0.24,
            metalness: 0.14,
            clearcoat: 0.78,
            clearcoatRoughness: 0.16,
            reflectivity: 0.92,
            specularIntensity: 1.0,
            specularColor: new THREE.Color('#FFC15A'),
            envMapIntensity: this.isSoftwareGl ? 1.55 : 1.45,
            emissive: node.emissiveTint.clone(),
            emissiveMap: part.baseMap,
            emissiveIntensity: 0.22,
            transparent: true,
            opacity: 0,
            depthWrite: true,
            side: THREE.FrontSide,
          })

          const subMesh = new THREE.Mesh(part.geometry, pbrMat)
          subMesh.matrixAutoUpdate = false
          subMesh.matrix.copy(part.localMatrix)
          subMesh.renderOrder = 4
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
      dracoLoader.dispose()
      this.loadFailed = true
      console.error(
        `[AshboundEmberRelics] Failed to load authoritative crystal model (${CRYSTAL_GLB_URL}):`,
        err
      )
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

  public setRelicReveal(cardId: string, ratio: number): void {
    const clamped = THREE.MathUtils.clamp(ratio, 0, 1)
    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i]
      if (node.id === cardId) {
        if (clamped > node.targetReveal + 0.01) {
          node.pulseEnergy = Math.min(1.0, node.pulseEnergy + 0.55)
        }
        node.targetReveal = clamped
        break
      }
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
    this.group.visible = true

    const revealLerp = 1 - Math.exp(-dt * 6.5)
    const pulseDecay = Math.exp(-dt * 2.4)
    const portraitScale = aspect < 0.86 ? THREE.MathUtils.lerp(1.0, 0.82, smoothstep(0.86, 0.45, aspect)) : 1.0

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

      // Synchronized responsive placement (exact match with SpatialFestivalCards screen projection!)
      resolveResponsiveCrystalPos(node.card, aspect, _tmpResponsivePos)
      const floatY = Math.sin(time * 0.72 + node.phase) * 0.12
      node.root.position.set(_tmpResponsivePos.x, _tmpResponsivePos.y + floatY, _tmpResponsivePos.z)
      node.root.scale.setScalar(portraitScale)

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
      const breathe = 0.90 + 0.10 * Math.sin(time * 1.45 + node.phase)

      // Update physically lit mineral crystal materials (controlled internal amber illumination, zero neon/green!)
      const emissivePower =
        (0.18 + reveal * 0.44 + pulse * 0.46 + tunnelLight * 0.18) * breathe
      const roughnessVal = THREE.MathUtils.lerp(this.isSoftwareGl ? 0.36 : 0.28, 0.16, reveal)
      for (let m = 0; m < node.crystalMaterials.length; m++) {
        const mat = node.crystalMaterials[m]
        mat.opacity = env
        mat.depthWrite = env > 0.42
        mat.roughness = roughnessVal
        mat.emissiveIntensity = emissivePower
      }

      node.cageLineMat.opacity = env * (0.36 + 0.28 * reveal)
      node.cageDotMat.opacity = env * (0.58 + 0.34 * reveal)
    }
  }

  public dispose(): void {
    this.isDisposed = true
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
