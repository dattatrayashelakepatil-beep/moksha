import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { UniverseStationId } from './FlightUniverseTimeline'

export interface StationLoadState {
  essentialReady: boolean
  loading: boolean
  failed: boolean
}

interface QueuedTask<T> {
  key: string
  priority: number
  run: () => Promise<T>
  resolve: (value: T) => void
}

/**
 * Controlled asynchronous asset manager for the MOKSHA X 3D Flight Universe.
 * - Deduplicates all GLB, Texture, and Image downloads via shared promise caches.
 * - Enforces bounded concurrency so the WebGL render loop never stalls.
 * - Supports priority boosting for upcoming stations (both forward & reverse flight).
 * - Never evicts already-loaded stations so reverse scrolling is instantaneous.
 */
export class UniverseAssetManager {
  private readonly gltfLoader = new GLTFLoader()
  private readonly textureLoader = new THREE.TextureLoader()

  private readonly gltfPromises = new Map<string, Promise<THREE.Group | null>>()
  private readonly texturePromises = new Map<string, Promise<THREE.Texture | null>>()
  private readonly imagePromises = new Map<string, Promise<HTMLImageElement | null>>()

  private readonly createdTextures = new Set<THREE.Texture>()
  private readonly loadedModels = new Set<THREE.Group>()

  private readonly queue: Array<QueuedTask<unknown>> = []
  private activeCount = 0
  private readonly maxConcurrency: number
  private disposed = false

  constructor(maxConcurrency = 4) {
    this.maxConcurrency = Math.max(1, maxConcurrency)
  }

  private enqueue<T>(key: string, priority: number, run: () => Promise<T>): Promise<T> {
    if (this.disposed) return Promise.resolve(null as unknown as T)
    return new Promise<T>((resolve) => {
      const existing = this.queue.find((item) => item.key === key)
      if (existing) {
        if (priority < existing.priority) {
          existing.priority = priority
          this.sortQueue()
        }
        const prevResolve = existing.resolve as (v: T) => void
        existing.resolve = ((val: unknown) => {
          prevResolve(val as T)
          resolve(val as T)
        }) as (v: unknown) => void
        return
      }
      this.queue.push({
        key,
        priority,
        run,
        resolve: resolve as (v: unknown) => void,
      })
      this.sortQueue()
      this.pump()
    })
  }

  private sortQueue(): void {
    this.queue.sort((a, b) => a.priority - b.priority)
  }

  private pump(): void {
    if (this.disposed) return
    while (this.activeCount < this.maxConcurrency && this.queue.length > 0) {
      const task = this.queue.shift()
      if (!task) break
      this.activeCount++
      task
        .run()
        .then((res) => task.resolve(res))
        .catch(() => task.resolve(null))
        .finally(() => {
          this.activeCount = Math.max(0, this.activeCount - 1)
          this.pump()
        })
    }
  }

  public boostKey(key: string, priority: number): void {
    const item = this.queue.find((q) => q.key === key)
    if (item && priority < item.priority) {
      item.priority = priority
      this.sortQueue()
    }
  }

  public loadTexture(
    url: string,
    options?: {
      priority?: number
      repeatX?: number
      colorSpace?: THREE.ColorSpace
      renderer?: THREE.WebGLRenderer | null
    }
  ): Promise<THREE.Texture | null> {
    const repeatX = options?.repeatX ?? 1
    const colorSpace = options?.colorSpace ?? THREE.SRGBColorSpace
    const cacheKey = `tex:${url}|rx:${repeatX}|cs:${colorSpace}`
    const existing = this.texturePromises.get(cacheKey)
    if (existing) {
      this.boostKey(cacheKey, options?.priority ?? 5)
      return existing
    }

    const promise = this.enqueue<THREE.Texture | null>(
      cacheKey,
      options?.priority ?? 5,
      () =>
        new Promise((resolve) => {
          if (this.disposed) {
            resolve(null)
            return
          }
          this.textureLoader.load(
            url,
            (tex) => {
              if (this.disposed) {
                tex.dispose()
                resolve(null)
                return
              }
              tex.colorSpace = colorSpace
              tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
              tex.wrapT = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
              if (repeatX > 1) tex.repeat.set(repeatX, 1)
              tex.anisotropy = 4
              tex.needsUpdate = true
              this.createdTextures.add(tex)

              const img = tex.image as HTMLImageElement | ImageBitmap | undefined
              if (img && 'decode' in img && typeof img.decode === 'function') {
                img
                  .decode()
                  .catch(() => {})
                  .finally(() => {
                    if (!this.disposed && options?.renderer) {
                      try {
                        options.renderer.initTexture(tex)
                      } catch {
                        // Ignore non-fatal pre-init errors
                      }
                    }
                    resolve(this.disposed ? null : tex)
                  })
              } else {
                if (options?.renderer) {
                  try {
                    options.renderer.initTexture(tex)
                  } catch {
                    // Ignore non-fatal pre-init errors
                  }
                }
                resolve(tex)
              }
            },
            undefined,
            (err) => {
              console.warn(`[UniverseAssetManager] Texture load failed (${url}):`, err)
              resolve(null)
            }
          )
        })
    )

    this.texturePromises.set(cacheKey, promise)
    return promise
  }

  public loadGltf(url: string, priority = 5): Promise<THREE.Group | null> {
    const cacheKey = `glb:${url}`
    const existing = this.gltfPromises.get(cacheKey)
    if (existing) {
      this.boostKey(cacheKey, priority)
      return existing.then((root) => (root && !this.disposed ? root.clone() : null))
    }

    const promise = this.enqueue<THREE.Group | null>(
      cacheKey,
      priority,
      () =>
        new Promise((resolve) => {
          if (this.disposed) {
            resolve(null)
            return
          }
          this.gltfLoader.load(
            url,
            (gltf) => {
              if (this.disposed) {
                resolve(null)
                return
              }
              const root = gltf.scene
              root.traverse((obj) => {
                if ((obj as THREE.Mesh).isMesh) {
                  const m = obj as THREE.Mesh
                  m.frustumCulled = !(obj as THREE.SkinnedMesh).isSkinnedMesh
                }
              })
              this.loadedModels.add(root)
              resolve(root)
            },
            undefined,
            (err) => {
              console.warn(`[UniverseAssetManager] GLB load failed (${url}):`, err)
              resolve(null)
            }
          )
        })
    )

    this.gltfPromises.set(cacheKey, promise)
    return promise.then((root) => (root && !this.disposed ? root.clone() : null))
  }

  public loadHtmlImage(url: string, priority = 6): Promise<HTMLImageElement | null> {
    const cacheKey = `img:${url}`
    const existing = this.imagePromises.get(cacheKey)
    if (existing) {
      this.boostKey(cacheKey, priority)
      return existing
    }

    const promise = this.enqueue<HTMLImageElement | null>(
      cacheKey,
      priority,
      () =>
        new Promise((resolve) => {
          if (this.disposed) {
            resolve(null)
            return
          }
          const img = new Image()
          img.crossOrigin = 'anonymous'
          img.onload = () => {
            if (this.disposed) {
              resolve(null)
              return
            }
            if (typeof img.decode === 'function') {
              img.decode().catch(() => {}).finally(() => resolve(this.disposed ? null : img))
            } else {
              resolve(img)
            }
          }
          img.onerror = () => resolve(null)
          img.src = url
        })
    )

    this.imagePromises.set(cacheKey, promise)
    return promise
  }

  public preinitTexture(renderer: THREE.WebGLRenderer | null | undefined, tex: THREE.Texture): void {
    if (this.disposed || !renderer) return
    try {
      renderer.initTexture(tex)
    } catch {
      // Ignore non-fatal GPU pre-upload errors
    }
  }

  public dispose(): void {
    this.disposed = true
    while (this.queue.length > 0) {
      const task = this.queue.shift()
      task?.resolve(null)
    }
    for (const tex of this.createdTextures) {
      tex.dispose()
    }
    this.createdTextures.clear()

    const seenGeos = new Set<THREE.BufferGeometry>()
    const seenMats = new Set<THREE.Material>()
    for (const root of this.loadedModels) {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh
          if (m.geometry && !seenGeos.has(m.geometry)) {
            seenGeos.add(m.geometry)
            m.geometry.dispose()
          }
          const mats = Array.isArray(m.material) ? m.material : [m.material]
          for (const mat of mats) {
            if (!mat || seenMats.has(mat)) continue
            seenMats.add(mat)
            const std = mat as THREE.MeshStandardMaterial
            for (const t of [
              std.map,
              std.emissiveMap,
              std.normalMap,
              std.roughnessMap,
              std.metalnessMap,
              std.aoMap,
            ]) {
              if (t) t.dispose()
            }
            mat.dispose()
          }
        }
      })
    }
    this.loadedModels.clear()
    this.gltfPromises.clear()
    this.texturePromises.clear()
    this.imagePromises.clear()
  }
}

export const STATION_ORDER: readonly UniverseStationId[] = [
  'home',
  'about',
  'events',
  'artists',
  'legacy',
  'gallery',
  'visit',
  'closing',
]
