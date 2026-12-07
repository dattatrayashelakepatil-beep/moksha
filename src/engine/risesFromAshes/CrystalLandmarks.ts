import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { CRYSTAL_LANDMARKS, type CrystalLandmarkDef } from './risesFromAshesLogic'

interface CrystalLandmarkInstance {
  def: CrystalLandmarkDef
  root: THREE.Group
  crystalPivot: THREE.Group
  crystalMaterial: THREE.MeshPhysicalMaterial
  coreMaterial: THREE.MeshBasicMaterial
  accentLight: THREE.PointLight
  ringGroup: THREE.Group
  particleMat: THREE.ShaderMaterial
  discovered: boolean
  discoverAnim: number
  nearbyBlend: number
  baseY: number
}

export class CrystalLandmarks {
  public readonly group = new THREE.Group()

  private readonly instances = new Map<string, CrystalLandmarkInstance>()
  private readonly geometries: THREE.BufferGeometry[] = []
  private readonly materials: THREE.Material[] = []
  private readonly loadedGeometries: THREE.BufferGeometry[] = []
  private disposed = false

  constructor() {
    this.group.name = 'RisesFromAshes_CrystalLandmarks'
    this.buildLandmarks()
    this.loadCrystalAsset()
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
    this.materials.push(stoneMat, bronzeMat)

    const lowerBaseGeo = new THREE.CylinderGeometry(3.4, 4.1, 1.35, 8)
    const upperBaseGeo = new THREE.CylinderGeometry(2.35, 2.95, 1.1, 8)
    const collarGeo = new THREE.TorusGeometry(2.15, 0.14, 10, 32)
    collarGeo.rotateX(Math.PI / 2)
    const coreGeo = new THREE.OctahedronGeometry(0.95, 0)
    const fallbackCrystalGeo = new THREE.OctahedronGeometry(1.75, 1)
    fallbackCrystalGeo.scale(0.68, 1.48, 0.68)
    this.geometries.push(lowerBaseGeo, upperBaseGeo, collarGeo, coreGeo, fallbackCrystalGeo)

    for (let i = 0; i < CRYSTAL_LANDMARKS.length; i++) {
      const def = CRYSTAL_LANDMARKS[i]
      const root = new THREE.Group()
      root.position.set(def.position[0], 0, def.position[2])

      // 1. Stepped 2-tier octagonal basalt & antique-bronze sanctuary pedestal reaching down to ground
      const pedestalHeight = Math.max(2.5, def.position[1] - 3.6)
      const pillarGeo = new THREE.CylinderGeometry(1.7, 2.55, pedestalHeight, 8)
      this.geometries.push(pillarGeo)

      const lowerBase = new THREE.Mesh(lowerBaseGeo, stoneMat)
      lowerBase.position.y = 0.68
      root.add(lowerBase)

      const pillar = new THREE.Mesh(pillarGeo, stoneMat)
      pillar.position.y = pedestalHeight * 0.5 + 0.5
      root.add(pillar)

      const upperBase = new THREE.Mesh(upperBaseGeo, stoneMat)
      upperBase.position.y = pedestalHeight + 0.45
      root.add(upperBase)

      const bronzeCollar = new THREE.Mesh(collarGeo, bronzeMat)
      bronzeCollar.position.y = pedestalHeight + 1.05
      root.add(bronzeCollar)

      // 2. Distinct architectural silhouette framing per crystal
      const ringGroup = new THREE.Group()
      ringGroup.position.y = def.position[1]
      this.buildSilhouetteArchitecture(def, ringGroup, bronzeMat, stoneMat)
      root.add(ringGroup)

      // 3. Smoky amber crystal material (NO transmission > 0 so software WebGL remains fast & crisp)
      const crystalMaterial = new THREE.MeshPhysicalMaterial({
        color: '#5c2708',
        emissive: '#3d1504',
        emissiveIntensity: 0.42,
        roughness: 0.14,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        reflectivity: 0.92,
        transparent: true,
        opacity: 0.86,
      })
      this.materials.push(crystalMaterial)

      const crystalPivot = new THREE.Group()
      crystalPivot.position.y = def.position[1]

      const fallbackMesh = new THREE.Mesh(fallbackCrystalGeo, crystalMaterial)
      fallbackMesh.name = 'fallback-crystal'
      crystalPivot.add(fallbackMesh)

      const coreMaterial = new THREE.MeshBasicMaterial({
        color: def.accentHex,
        transparent: true,
        opacity: 0.52,
      })
      this.materials.push(coreMaterial)
      const coreMesh = new THREE.Mesh(coreGeo, coreMaterial)
      coreMesh.scale.set(0.65, 1.35, 0.65)
      crystalPivot.add(coreMesh)

      root.add(crystalPivot)

      // 4. Local landmark accent point light
      const accentLight = new THREE.PointLight(def.accentHex, 1.6, 26, 1.7)
      accentLight.position.set(0, def.position[1] + 0.4, 0)
      root.add(accentLight)

      // 5. Distinct per-crystal orbital particle signature
      const particleMat = this.buildCrystalParticles(def, i, root)

      this.group.add(root)
      this.instances.set(def.id, {
        def,
        root,
        crystalPivot,
        crystalMaterial,
        coreMaterial,
        accentLight,
        ringGroup,
        particleMat,
        discovered: false,
        discoverAnim: 0,
        nearbyBlend: 0,
        baseY: def.position[1],
      })
    }
  }

  private buildSilhouetteArchitecture(
    def: CrystalLandmarkDef,
    parent: THREE.Group,
    bronzeMat: THREE.Material,
    stoneMat: THREE.Material
  ): void {
    switch (def.silhouette) {
      case 'spire': {
        // Vertical elongated needle fins around crystal
        const finGeo = new THREE.ConeGeometry(0.28, 6.2, 4)
        this.geometries.push(finGeo)
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25
          const fin = new THREE.Mesh(finGeo, bronzeMat)
          fin.position.set(Math.cos(ang) * 2.35, -0.4, Math.sin(ang) * 2.35)
          fin.rotation.z = -Math.cos(ang) * 0.14
          fin.rotation.x = Math.sin(ang) * 0.14
          parent.add(fin)
        }
        break
      }
      case 'harmonic': {
        // Dual intersecting angled acoustic halo rings
        const ringGeo1 = new THREE.TorusGeometry(3.15, 0.08, 8, 48)
        const ringGeo2 = new THREE.TorusGeometry(2.55, 0.07, 8, 40)
        this.geometries.push(ringGeo1, ringGeo2)
        const r1 = new THREE.Mesh(ringGeo1, bronzeMat)
        r1.rotation.set(0.65, 0.35, 0.2)
        const r2 = new THREE.Mesh(ringGeo2, bronzeMat)
        r2.rotation.set(-0.55, 0.9, -0.4)
        parent.add(r1, r2)
        break
      }
      case 'beacon': {
        // Tall twin lantern obelisks with crown ring
        const obGeo = new THREE.BoxGeometry(0.42, 6.8, 0.42)
        const crownRing = new THREE.TorusGeometry(2.6, 0.09, 8, 36)
        crownRing.rotateX(Math.PI / 2)
        this.geometries.push(obGeo, crownRing)
        for (const s of [-1, 1]) {
          const ob = new THREE.Mesh(obGeo, stoneMat)
          ob.position.set(s * 2.6, -0.2, 0)
          parent.add(ob)
        }
        const halo = new THREE.Mesh(crownRing, bronzeMat)
        halo.position.y = 2.7
        parent.add(halo)
        break
      }
      case 'cradle': {
        // Three sweeping curved chalice petals cradling the crystal
        const arcGeo = new THREE.TorusGeometry(2.7, 0.11, 8, 28, Math.PI * 0.85)
        this.geometries.push(arcGeo)
        for (let i = 0; i < 3; i++) {
          const arc = new THREE.Mesh(arcGeo, bronzeMat)
          arc.rotation.y = (i / 3) * Math.PI * 2
          arc.rotation.z = -Math.PI * 0.42
          arc.position.y = -0.35
          parent.add(arc)
        }
        break
      }
      case 'monolith': {
        // Twin monolithic dark basalt steles framing the crystal
        const slabGeo = new THREE.BoxGeometry(0.75, 5.8, 2.2)
        this.geometries.push(slabGeo)
        for (const s of [-1, 1]) {
          const slab = new THREE.Mesh(slabGeo, stoneMat)
          slab.position.set(s * 2.85, -0.6, 0)
          slab.rotation.z = s * 0.09
          parent.add(slab)
        }
        break
      }
      case 'crown': {
        // Sculpted 6-point regal coronal ring hovering around apex
        const circletGeo = new THREE.TorusGeometry(2.85, 0.1, 8, 36)
        circletGeo.rotateX(Math.PI / 2)
        const pointGeo = new THREE.ConeGeometry(0.24, 1.5, 4)
        this.geometries.push(circletGeo, pointGeo)
        const circlet = new THREE.Mesh(circletGeo, bronzeMat)
        circlet.position.y = 1.65
        parent.add(circlet)
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2
          const spike = new THREE.Mesh(pointGeo, bronzeMat)
          spike.position.set(Math.cos(ang) * 2.85, 2.4, Math.sin(ang) * 2.85)
          parent.add(spike)
        }
        break
      }
    }
  }

  private buildCrystalParticles(
    def: CrystalLandmarkDef,
    styleIndex: number,
    parent: THREE.Group
  ): THREE.ShaderMaterial {
    const count = 90
    const geo = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    const attrs = new Float32Array(count * 3)

    for (let i = 0; i < count; i++) {
      const i3 = i * 3
      const angle = (i / count) * Math.PI * 2
      const r = 2.1 + (i % 7) * 0.34
      positions[i3] = Math.cos(angle) * r
      positions[i3 + 1] = ((i % 13) / 13 - 0.5) * 4.8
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
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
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
          float rad = aOrbit.y * (1.0 + uNearby * 0.16 + uDiscover * 0.28);
          vec3 p = position;

          if (uStyle < 0.5) {
            // spire: ascending helix
            p.x = cos(ang) * rad * 0.85;
            p.z = sin(ang) * rad * 0.85;
            p.y = mod(position.y + uTime * 0.9 + aOrbit.z * 4.0, 6.0) - 3.0;
          } else if (uStyle < 1.5) {
            // harmonic: dual tilted orbital rings
            float signY = aOrbit.z > 0.5 ? 1.0 : -1.0;
            p.x = cos(ang * signY) * rad;
            p.z = sin(ang * signY) * rad;
            p.y = sin(ang * 2.0) * 1.45 * signY;
          } else if (uStyle < 2.5) {
            // beacon: rising vertical spark column
            p.x = cos(ang * 0.6) * (1.1 + aOrbit.z * 1.8);
            p.z = sin(ang * 0.6) * (1.1 + aOrbit.z * 1.8);
            p.y = mod(position.y + uTime * 1.35 + aOrbit.z * 5.0, 7.2) - 2.6;
          } else if (uStyle < 3.5) {
            // cradle: gentle breathing orbital shell
            float pulse = 0.82 + 0.25 * sin(uTime * 1.4 + aOrbit.z * 6.28);
            p.x = cos(ang) * rad * pulse;
            p.z = sin(ang) * rad * pulse;
            p.y = sin(aOrbit.x * 2.0 + uTime * 0.7) * 2.1 * pulse;
          } else if (uStyle < 4.5) {
            // monolith: slow stepped geometric orbit
            float snap = floor(mod(ang, 6.28318) / 1.0472) * 1.0472 + fract(ang) * 0.5;
            p.x = cos(snap) * rad;
            p.z = sin(snap) * rad;
            p.y = position.y + sin(uTime + aOrbit.z * 6.0) * 0.45;
          } else {
            // crown: regal hovering upper halo
            p.x = cos(ang) * (rad + 0.35);
            p.z = sin(ang) * (rad + 0.35);
            p.y = 1.65 + sin(ang * 3.0 + uTime) * 0.55;
          }

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float sz = (16.0 + aOrbit.z * 12.0) * (1.0 + uNearby * 0.25 + uDiscover * 0.45);
          gl_PointSize = clamp((sz * uPixelRatio) / max(-mv.z, 1.0), 1.8, 10.0);
          vAlpha = 0.42 + uNearby * 0.28 + uDiscover * 0.3;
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
    parent.add(points)
    return mat
  }

  private loadCrystalAsset(): void {
    const loader = new GLTFLoader()
    const draco = new DRACOLoader()
    draco.setDecoderPath('/draco/')
    loader.setDRACOLoader(draco)

    loader.load(
      '/assets/crystal.glb',
      (gltf) => {
        draco.dispose()
        if (this.disposed) {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh
              m.geometry?.dispose()
            }
          })
          return
        }

        // Extract normalized crystal mesh geometries from /assets/crystal.glb
        const sourceBox = new THREE.Box3().setFromObject(gltf.scene)
        const sourceSize = new THREE.Vector3()
        const sourceCenter = new THREE.Vector3()
        sourceBox.getSize(sourceSize)
        sourceBox.getCenter(sourceCenter)
        const maxDim = Math.max(sourceSize.x, sourceSize.y, sourceSize.z, 0.001)
        const normScale = 4.5 / maxDim

        const extractedGeos: THREE.BufferGeometry[] = []
        gltf.scene.updateMatrixWorld(true)
        gltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh
            if (mesh.geometry) {
              const cloned = mesh.geometry.clone()
              cloned.applyMatrix4(mesh.matrixWorld)
              cloned.translate(-sourceCenter.x, -sourceCenter.y, -sourceCenter.z)
              cloned.scale(normScale, normScale, normScale)
              cloned.computeVertexNormals()
              extractedGeos.push(cloned)
              this.loadedGeometries.push(cloned)
            }
          }
        })

        if (extractedGeos.length === 0) return

        // Replace fallback octahedrons across all 6 crystal landmarks with the real crystal.glb geometry
        this.instances.forEach((inst) => {
          const fallback = inst.crystalPivot.getObjectByName('fallback-crystal')
          if (fallback) inst.crystalPivot.remove(fallback)

          for (const g of extractedGeos) {
            const mesh = new THREE.Mesh(g, inst.crystalMaterial)
            inst.crystalPivot.add(mesh)
          }
        })
      },
      undefined,
      () => {
        draco.dispose()
      }
    )
  }

  public discoverCrystal(id: string): void {
    const inst = this.instances.get(id)
    if (!inst) return
    inst.discovered = true
  }

  public update(time: number, dt: number, nearbyCrystalId: string | null): void {
    const blendRate = 1 - Math.exp(-dt * 4.5)
    this.instances.forEach((inst) => {
      const targetNearby = inst.def.id === nearbyCrystalId && !inst.discovered ? 1 : 0
      inst.nearbyBlend += (targetNearby - inst.nearbyBlend) * blendRate

      if (inst.discovered && inst.discoverAnim < 1) {
        inst.discoverAnim = Math.min(1, inst.discoverAnim + dt * 1.15)
      }

      const dAnim = inst.discoverAnim
      const hover = Math.sin(time * 1.1 + inst.def.index * 1.3) * 0.42
      inst.crystalPivot.position.y = inst.baseY + hover
      inst.crystalPivot.rotation.y = time * (0.28 + dAnim * 0.35 + inst.nearbyBlend * 0.25) + inst.def.index
      inst.ringGroup.rotation.y = -time * (0.14 + dAnim * 0.22) + inst.def.index * 0.6

      // Visual state progression: dark smoky amber -> bright champagne gold upon discovery
      inst.crystalMaterial.emissiveIntensity = 0.38 + inst.nearbyBlend * 0.55 + dAnim * 1.15
      inst.crystalMaterial.opacity = 0.86 - dAnim * 0.14
      if (dAnim > 0.01) {
        inst.crystalMaterial.emissive.set('#8f4c12').lerp(new THREE.Color('#e8b85a'), dAnim)
        inst.crystalMaterial.color.set('#5c2708').lerp(new THREE.Color('#b87828'), dAnim)
      }

      inst.coreMaterial.opacity = 0.45 + inst.nearbyBlend * 0.3 + dAnim * 0.5
      inst.accentLight.intensity = 1.45 + inst.nearbyBlend * 1.85 + dAnim * 3.1

      inst.particleMat.uniforms.uTime.value = time
      inst.particleMat.uniforms.uDiscover.value = dAnim
      inst.particleMat.uniforms.uNearby.value = inst.nearbyBlend
    })
  }

  public dispose(): void {
    this.disposed = true
    for (const g of this.geometries) g.dispose()
    for (const g of this.loadedGeometries) g.dispose()
    for (const m of this.materials) m.dispose()
    this.instances.clear()
    this.group.clear()
  }
}
