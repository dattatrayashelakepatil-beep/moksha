/**
 * Pure simulation & procedural geometry module for PHOENIX: ASHES OF REBIRTH.
 * Kept strictly free of DOM/Canvas globals so physics, coverage persistence,
 * fissure heating, and particle ratios are fast-unit-testable via node:test.
 */

export type ParticleKind = 'ash' | 'ember'

export interface AshParticle {
  kind: ParticleKind
  x: number
  y: number
  vx: number
  vy: number
  size: number
  aspect: number
  rotation: number
  vRot: number
  age: number
  life: number
  alpha: number
  color: string
  /** Brief warm copper-gold flash on freshly disturbed ash flakes (0..1) */
  emberFlash: number
  /** Organic wobble phase for rising embers & floating flakes */
  phase: number
  /** Vertex count for irregular ash shard silhouette (3..5) */
  sides: number
}

export interface HeatNode {
  x: number
  y: number
  radius: number
  intensity: number
  age: number
  maxAge: number
}

export interface StrokeSample {
  x: number
  y: number
  dirX: number
  dirY: number
  speed: number
}

export interface OrganicLobe {
  x: number
  y: number
  rx: number
  ry: number
  rotation: number
  alpha: number
}

export interface FissureSegment {
  x1: number
  y1: number
  x2: number
  y2: number
  mx: number
  my: number
  width: number
  baseHeat: number
}

export interface FeatherBarb {
  x1: number
  y1: number
  cx: number
  cy: number
  x2: number
  y2: number
  alpha: number
  width: number
}

export interface AshQualityBudget {
  maxParticles: number
  ashGrainCount: number
  dormantEmberCount: number
  fissureRoots: number
  featherCount: number
  dprCap: number
  spawnMultiplier: number
}

export const ASH_PALETTE = [
  '#231F1C',
  '#2D2723',
  '#3B332D',
  '#4B3D32',
  '#5C5046',
  '#6E6155', // fine matte volcanic cinder highlight
  '#26140C', // warm charred burnt-umber undertone
] as const

export const EMBER_PALETTE = [
  '#914B2C', // burnt copper
  '#B85F2D', // restrained phoenix ember
  '#A98743', // antique gold
  '#D3BA7A', // champagne spark
] as const

/** Deterministic Mulberry32 PRNG so each artist card has unique, reproducible ash geology. */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashStringToSeed(input: string): number {
  let hash = 2166136261
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function resolveAshQualityBudget(
  viewportWidth: number,
  prefersReducedMotion: boolean
): AshQualityBudget {
  if (prefersReducedMotion) {
    return {
      maxParticles: 36,
      ashGrainCount: 900,
      dormantEmberCount: 8,
      fissureRoots: 4,
      featherCount: 3,
      dprCap: 1.5,
      spawnMultiplier: 0.35,
    }
  }
  if (viewportWidth < 640) {
    return {
      maxParticles: 95,
      ashGrainCount: 1400,
      dormantEmberCount: 10,
      fissureRoots: 5,
      featherCount: 3,
      dprCap: 1.5,
      spawnMultiplier: 0.65,
    }
  }
  if (viewportWidth < 1024) {
    return {
      maxParticles: 150,
      ashGrainCount: 2200,
      dormantEmberCount: 12,
      fissureRoots: 6,
      featherCount: 4,
      dprCap: 1.75,
      spawnMultiplier: 0.85,
    }
  }
  return {
    maxParticles: 210,
    ashGrainCount: 3000,
    dormantEmberCount: 14,
    fissureRoots: 7,
    featherCount: 5,
    dprCap: 2,
    spawnMultiplier: 1.0,
  }
}

/**
 * Generates organic branching fracture lines embedded beneath the volcanic ash crust.
 * When disturbed by cursor heat, nearby segments subtly illuminate copper-gold.
 */
export function generateFissureNetwork(
  width: number,
  height: number,
  seed: number,
  rootCount = 6
): FissureSegment[] {
  const rng = createSeededRng(seed ^ 0x9e3779b9)
  const segments: FissureSegment[] = []

  for (let r = 0; r < rootCount; r++) {
    let x = width * (0.1 + rng() * 0.8)
    let y = height * (0.12 + rng() * 0.76)
    let angle = rng() * Math.PI * 2
    const steps = 6 + Math.floor(rng() * 5)

    for (let s = 0; s < steps; s++) {
      const len = 14 + rng() * 24
      angle += (rng() - 0.5) * 0.85
      const nx = x + Math.cos(angle) * len
      const ny = y + Math.sin(angle) * len
      const widthPx = Math.max(0.55, 1.35 - (s / steps) * 0.75)

      segments.push({
        x1: x,
        y1: y,
        x2: nx,
        y2: ny,
        mx: (x + nx) * 0.5,
        my: (y + ny) * 0.5,
        width: widthPx,
        baseHeat: rng() < 0.22 ? 0.14 + rng() * 0.12 : 0,
      })

      // Occasional delicate secondary fork
      if (s > 1 && s < steps - 1 && rng() < 0.38) {
        const branchAngle = angle + (rng() < 0.5 ? -1 : 1) * (0.45 + rng() * 0.55)
        const branchLen = 10 + rng() * 18
        const bx = nx + Math.cos(branchAngle) * branchLen
        const by = ny + Math.sin(branchAngle) * branchLen
        segments.push({
          x1: nx,
          y1: ny,
          x2: bx,
          y2: by,
          mx: (nx + bx) * 0.5,
          my: (ny + by) * 0.5,
          width: widthPx * 0.7,
          baseHeat: 0,
        })
      }

      x = nx
      y = ny
      if (x < -10 || x > width + 10 || y < -10 || y > height + 10) break
    }
  }

  return segments
}

/**
 * Generates subtle burnt-feather rachis & barb impressions pressed into the volcanic ash layer.
 */
export function generateFeatherVeins(
  width: number,
  height: number,
  seed: number,
  featherCount = 4
): FeatherBarb[] {
  const rng = createSeededRng(seed ^ 0x517cc1b7)
  const strokes: FeatherBarb[] = []

  for (let f = 0; f < featherCount; f++) {
    const startX = width * (0.08 + rng() * 0.84)
    const startY = height * (0.1 + rng() * 0.8)
    const angle = -0.7 + rng() * 1.4 + (rng() < 0.5 ? 0 : Math.PI)
    const spineLen = Math.min(width, height) * (0.34 + rng() * 0.28)
    const curveOffset = (rng() - 0.5) * 32

    const endX = startX + Math.cos(angle) * spineLen
    const endY = startY + Math.sin(angle) * spineLen
    const perpX = -Math.sin(angle)
    const perpY = Math.cos(angle)
    const ctrlX = (startX + endX) * 0.5 + perpX * curveOffset
    const ctrlY = (startY + endY) * 0.5 + perpY * curveOffset

    // Central rachis vein
    strokes.push({
      x1: startX,
      y1: startY,
      cx: ctrlX,
      cy: ctrlY,
      x2: endX,
      y2: endY,
      alpha: 0.22 + rng() * 0.1,
      width: 1.05,
    })

    // Fine asymmetric barbs fanning out along the curved spine
    const barbPairs = 14 + Math.floor(rng() * 8)
    for (let i = 1; i < barbPairs; i++) {
      const t = i / barbPairs
      const omt = 1 - t
      // Point on quadratic Bezier spine
      const sx = omt * omt * startX + 2 * omt * t * ctrlX + t * t * endX
      const sy = omt * omt * startY + 2 * omt * t * ctrlY + t * t * endY
      // Tangent
      const tx = 2 * omt * (ctrlX - startX) + 2 * t * (endX - ctrlX)
      const ty = 2 * omt * (ctrlY - startY) + 2 * t * (endY - ctrlY)
      const tLen = Math.hypot(tx, ty) || 1
      const ux = tx / tLen
      const uy = ty / tLen
      const nx = -uy
      const ny = ux

      const envelope = Math.sin(t * Math.PI)
      const barbLen = (14 + rng() * 18) * (0.35 + envelope * 0.75)

      for (const side of [-1, 1]) {
        const bx = sx + (nx * side * 0.72 + ux * 0.68) * barbLen
        const by = sy + (ny * side * 0.72 + uy * 0.68) * barbLen
        const bcx = (sx + bx) * 0.5 + ux * 4
        const bcy = (sy + by) * 0.5 + uy * 4
        strokes.push({
          x1: sx,
          y1: sy,
          cx: bcx,
          cy: bcy,
          x2: bx,
          y2: by,
          alpha: (0.09 + rng() * 0.08) * (0.5 + envelope * 0.5),
          width: 0.55 + rng() * 0.35,
        })
      }
    }
  }

  return strokes
}

/**
 * Interpolates pointer trajectory into evenly spaced velocity-aware samples.
 */
export function interpolateStrokePoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  spacing = 9,
  maxSamples = 18
): StrokeSample[] {
  const dx = x1 - x0
  const dy = y1 - y0
  const dist = Math.hypot(dx, dy)
  if (dist < 0.5) {
    return [{ x: x1, y: y1, dirX: 0, dirY: -1, speed: 0 }]
  }

  const dirX = dx / dist
  const dirY = dy / dist
  const rawSteps = Math.max(1, Math.ceil(dist / Math.max(2, spacing)))
  const steps = Math.min(maxSamples, rawSteps)
  const samples: StrokeSample[] = []

  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    samples.push({
      x: x0 + dx * t,
      y: y0 + dy * t,
      dirX,
      dirY,
      speed: dist,
    })
  }
  return samples
}

/**
 * Generates an organic, non-circular compound ash-erasure footprint along the cursor stroke.
 * Combines velocity-stretched asymmetric lobes and offset edge feathering so cleared boundaries
 * feel like real rubbed volcanic ash rather than a circular eraser brush.
 */
export function buildOrganicStampLobes(
  x: number,
  y: number,
  baseRadius: number,
  dirX: number,
  dirY: number,
  rng: () => number
): OrganicLobe[] {
  const baseAngle = Math.atan2(dirY, dirX)
  const lobes: OrganicLobe[] = []

  // Primary elongated smudge core
  lobes.push({
    x: x + (rng() - 0.5) * baseRadius * 0.22,
    y: y + (rng() - 0.5) * baseRadius * 0.22,
    rx: baseRadius * (1.05 + rng() * 0.32),
    ry: baseRadius * (0.64 + rng() * 0.28),
    rotation: baseAngle + (rng() - 0.5) * 0.45,
    alpha: 0.94,
  })

  // 5 irregular satellite lobes breaking up any geometric circularity
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + (rng() - 0.5) * 0.9
    const offset = baseRadius * (0.34 + rng() * 0.56)
    lobes.push({
      x: x + Math.cos(a) * offset,
      y: y + Math.sin(a) * offset,
      rx: baseRadius * (0.32 + rng() * 0.42),
      ry: baseRadius * (0.22 + rng() * 0.3),
      rotation: a + (rng() - 0.5) * 1.1,
      alpha: 0.42 + rng() * 0.45,
    })
  }

  return lobes
}

/** Creates a lightweight normalized reveal-coverage grid (0..1 per cell, zero GPU readbacks). */
export function createCoverageGrid(cols = 16, rows = 10): Float32Array {
  return new Float32Array(cols * rows)
}

/**
 * Persistently records ash clearing in the normalized coverage grid.
 * Cleared values only increase (never reset on pointer leave).
 */
export function markCoverageCells(
  grid: Float32Array,
  cols: number,
  rows: number,
  normX: number,
  normY: number,
  normRadiusX: number,
  normRadiusY: number,
  strength = 0.78
): void {
  const minC = Math.max(0, Math.floor((normX - normRadiusX) * cols))
  const maxC = Math.min(cols - 1, Math.ceil((normX + normRadiusX) * cols))
  const minR = Math.max(0, Math.floor((normY - normRadiusY) * rows))
  const maxR = Math.min(rows - 1, Math.ceil((normY + normRadiusY) * rows))

  for (let r = minR; r <= maxR; r++) {
    const cy = (r + 0.5) / rows
    const dy = (cy - normY) / Math.max(0.001, normRadiusY)
    for (let c = minC; c <= maxC; c++) {
      const cx = (c + 0.5) / cols
      const dx = (cx - normX) / Math.max(0.001, normRadiusX)
      const d2 = dx * dx + dy * dy
      if (d2 <= 1.0) {
        const falloff = Math.max(0, 1 - d2 * 0.78)
        const idx = r * cols + c
        const nextVal = Math.min(1, grid[idx] + falloff * strength)
        if (nextVal > grid[idx]) {
          grid[idx] = nextVal
        }
      }
    }
  }
}

/** Computes fraction of the card surface cleared (0..1), weighting the central reading band slightly higher. */
export function computeRevealRatio(grid: Float32Array, cols = 16, rows = 10): number {
  let weightedSum = 0
  let totalWeight = 0

  for (let r = 0; r < rows; r++) {
    const inTextBandY = r >= Math.floor(rows * 0.18) && r <= Math.ceil(rows * 0.84)
    for (let c = 0; c < cols; c++) {
      const inTextBandX = c >= Math.floor(cols * 0.08) && c <= Math.ceil(cols * 0.92)
      const weight = inTextBandX && inTextBandY ? 1.65 : 0.65
      weightedSum += grid[r * cols + c] * weight
      totalWeight += weight
    }
  }

  return totalWeight > 0 ? Math.min(1, weightedSum / totalWeight) : 0
}

/**
 * Computes cleared coverage specifically within the central 3D crystal volume
 * where the suspended artist name and performance date reside (u in [0.16..0.84], v in [0.28..0.72]).
 */
export function computeCentralTextRevealRatio(
  grid: Float32Array,
  cols = 12,
  rows = 14
): number {
  const minC = Math.max(0, Math.floor(cols * 0.16))
  const maxC = Math.min(cols - 1, Math.ceil(cols * 0.84))
  const minR = Math.max(0, Math.floor(rows * 0.28))
  const maxR = Math.min(rows - 1, Math.ceil(rows * 0.72))

  let sum = 0
  let count = 0
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      sum += grid[r * cols + c]
      count++
    }
  }
  return count > 0 ? Math.min(1, sum / count) : 0
}

/**
 * Tests whether normalized local crystal coordinates (u, v) in [0..1] lie inside
 * the natural faceted mineral silhouette of `/assets/crystal.glb`.
 */
export function isUvInsideCrystalSilhouette(u: number, v: number): boolean {
  if (u < 0.03 || u > 0.97 || v < 0.02 || v > 0.98) return false

  // Top pyramidal crown taper (v: 0.02 -> 0.20)
  if (v < 0.20) {
    const t = Math.max(0, (v - 0.02) / 0.18)
    const halfW = 0.08 + t * 0.37
    return Math.abs(u - 0.5) <= halfW
  }

  // Lower oblique mineral base taper (v: 0.84 -> 0.98)
  if (v > 0.84) {
    const t = Math.max(0, (0.98 - v) / 0.14)
    const halfW = 0.14 + t * 0.31
    return Math.abs(u - 0.52) <= halfW
  }

  // Main faceted vertical crystal column
  return Math.abs(u - 0.5) <= 0.45
}

export interface SpawnParticleParams {
  x: number
  y: number
  dirX: number
  dirY: number
  speed: number
  radius: number
  count: number
  maxParticles: number
  currentCount: number
  rng: () => number
  emberChance?: number
}

/**
 * Spawns physically believable dual-layer particles:
 * - ~82% matte ash shards pushed along cursor direction + lateral turbulence
 * - ~18% restrained copper/antique-gold embers rising gently upward
 */
export function spawnDisturbedParticles(params: SpawnParticleParams): AshParticle[] {
  const {
    x,
    y,
    dirX,
    dirY,
    speed,
    radius,
    count,
    maxParticles,
    currentCount,
    rng,
    emberChance = 0.17,
  } = params

  const available = Math.max(0, maxParticles - currentCount)
  const spawnCount = Math.min(count, available)
  if (spawnCount <= 0) return []

  const spawned: AshParticle[] = []
  const clampedSpeed = Math.min(speed, 46)
  const speedScale = 0.45 + (clampedSpeed / 46) * 1.45

  for (let i = 0; i < spawnCount; i++) {
    const isEmber = rng() < emberChance
    const scatterAngle = rng() * Math.PI * 2
    const scatterDist = Math.sqrt(rng()) * radius * 0.72
    const px = x + Math.cos(scatterAngle) * scatterDist
    const py = y + Math.sin(scatterAngle) * scatterDist

    // Perpendicular lateral wake dispersion
    const perpX = -dirY
    const perpY = dirX
    const lateralSign = rng() < 0.5 ? -1 : 1
    const lateralMag = (14 + rng() * 44) * speedScale
    const forwardMag = (22 + rng() * 58) * speedScale

    if (isEmber) {
      spawned.push({
        kind: 'ember',
        x: px,
        y: py,
        vx: dirX * forwardMag * 0.38 + perpX * lateralSign * lateralMag * 0.35 + (rng() - 0.5) * 16,
        vy: -(24 + rng() * 44) + dirY * forwardMag * 0.18,
        size: 1.0 + rng() * 1.35,
        aspect: 1,
        rotation: rng() * Math.PI * 2,
        vRot: (rng() - 0.5) * 2.2,
        age: 0,
        life: 0.55 + rng() * 0.75,
        alpha: 0.72 + rng() * 0.24,
        color: EMBER_PALETTE[Math.floor(rng() * EMBER_PALETTE.length)],
        emberFlash: 1,
        phase: rng() * Math.PI * 2,
        sides: 4,
      })
    } else {
      const risesSlightly = rng() < 0.28
      const willBriefGlow = rng() < 0.14
      spawned.push({
        kind: 'ash',
        x: px,
        y: py,
        vx: dirX * forwardMag + perpX * lateralSign * lateralMag + (rng() - 0.5) * 22,
        vy:
          dirY * forwardMag +
          perpY * lateralSign * lateralMag +
          (risesSlightly ? -(12 + rng() * 26) : 4 + rng() * 18),
        size: 1.2 + rng() * 2.8,
        aspect: 0.45 + rng() * 0.65,
        rotation: rng() * Math.PI * 2,
        vRot: (rng() - 0.5) * 5.2,
        age: 0,
        life: 0.42 + rng() * 0.68,
        alpha: 0.55 + rng() * 0.38,
        color: ASH_PALETTE[Math.floor(rng() * ASH_PALETTE.length)],
        emberFlash: willBriefGlow ? 0.85 : 0,
        phase: rng() * Math.PI * 2,
        sides: 3 + Math.floor(rng() * 3), // 3, 4, or 5 irregular polygon sides
      })
    }
  }

  return spawned
}

export interface SimulationStepResult {
  particles: AshParticle[]
  heatNodes: HeatNode[]
  isIdle: boolean
}

/**
 * Advances ash/ember physics and cools heat nodes by dt seconds.
 * Returns `isIdle: true` once all particles expire and heat cools so RAF loops stop cleanly.
 */
export function stepSimulation(
  particles: AshParticle[],
  heatNodes: HeatNode[],
  dtSeconds: number
): SimulationStepResult {
  const dt = Math.min(0.05, Math.max(0.001, dtSeconds))
  const nextParticles: AshParticle[] = []

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i]
    const nextAge = p.age + dt
    if (nextAge >= p.life) continue

    const drag = p.kind === 'ember' ? Math.pow(0.955, dt * 60) : Math.pow(0.915, dt * 60)
    const turbulenceX =
      Math.sin(nextAge * (p.kind === 'ember' ? 6.2 : 3.8) + p.phase) *
      (p.kind === 'ember' ? 24 : 11)

    let vx = p.vx * drag + turbulenceX * dt
    let vy = p.vy * drag

    if (p.kind === 'ember') {
      // Gentle upward thermal buoyancy
      vy -= 28 * dt
    } else {
      // Soft ash air-resistance settling with tiny thermal updraft variation
      vy += Math.cos(nextAge * 2.6 + p.phase) * 9 * dt
    }

    const emberFlash = p.emberFlash > 0 ? Math.max(0, p.emberFlash - dt * 3.8) : 0

    nextParticles.push({
      ...p,
      x: p.x + vx * dt,
      y: p.y + vy * dt,
      vx,
      vy,
      rotation: p.rotation + p.vRot * dt,
      age: nextAge,
      emberFlash,
    })
  }

  const nextHeat: HeatNode[] = []
  for (let i = 0; i < heatNodes.length; i++) {
    const h = heatNodes[i]
    const nextAge = h.age + dt
    if (nextAge >= h.maxAge) continue
    const progress = nextAge / h.maxAge
    const cooledIntensity = h.intensity * (1 - dt * 2.15) * (1 - progress * 0.25)
    if (cooledIntensity <= 0.012) continue
    nextHeat.push({
      ...h,
      age: nextAge,
      intensity: cooledIntensity,
    })
  }

  return {
    particles: nextParticles,
    heatNodes: nextHeat,
    isIdle: nextParticles.length === 0 && nextHeat.length === 0,
  }
}

/** Computes how brightly a fissure crack glows given nearby active cursor heat nodes. */
export function computeFissureHeat(fissure: FissureSegment, heatNodes: HeatNode[]): number {
  let heat = fissure.baseHeat
  for (let i = 0; i < heatNodes.length; i++) {
    const node = heatNodes[i]
    const dx = fissure.mx - node.x
    const dy = fissure.my - node.y
    const dist = Math.hypot(dx, dy)
    const reach = node.radius * 1.85
    if (dist < reach) {
      const influence = (1 - dist / reach) * node.intensity
      heat = Math.min(1, heat + influence * 0.92)
    }
  }
  return heat
}
