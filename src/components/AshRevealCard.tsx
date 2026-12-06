import { useCallback, useEffect, useRef, useState } from 'react'
import { Eye, RotateCcw } from 'lucide-react'
import {
  buildOrganicStampLobes,
  computeFissureHeat,
  computeRevealRatio,
  createCoverageGrid,
  createSeededRng,
  generateFeatherVeins,
  generateFissureNetwork,
  hashStringToSeed,
  interpolateStrokePoints,
  markCoverageCells,
  resolveAshQualityBudget,
  spawnDisturbedParticles,
  stepSimulation,
  type AshParticle,
  type AshQualityBudget,
  type FissureSegment,
  type HeatNode,
} from '../utils/ashRebirthEngine'

export interface AshPerformerEntry {
  id: string
  roman: string
  indexLabel: string
  performanceDate: string
  performerName: string
  profession: string
  eventAssociation: string
}

interface AshRevealCardProps {
  entry: AshPerformerEntry
}

const GRID_COLS = 16
const GRID_ROWS = 10
const AUTO_COMPLETE_THRESHOLD = 0.64

/** Draws an irregular 3-to-5-sided matte ash flake silhouette. */
function drawAshShard(ctx: CanvasRenderingContext2D, p: AshParticle, alpha: number) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(p.rotation)
  ctx.globalAlpha = alpha

  // Briefly warm-tinted edge on freshly disturbed ash flakes before cooling to matte charcoal
  if (p.emberFlash > 0.15) {
    ctx.fillStyle = p.emberFlash > 0.5 ? '#A98743' : '#914B2C'
  } else {
    ctx.fillStyle = p.color
  }

  const rx = p.size
  const ry = p.size * p.aspect
  ctx.beginPath()
  for (let i = 0; i < p.sides; i++) {
    const a = (i / p.sides) * Math.PI * 2
    const jitter = 0.72 + ((i * 37 + Math.round(p.phase * 10)) % 10) * 0.045
    const vx = Math.cos(a) * rx * jitter
    const vy = Math.sin(a) * ry * jitter
    if (i === 0) ctx.moveTo(vx, vy)
    else ctx.lineTo(vx, vy)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Draws a restrained, softly glowing ember pinpoint rising through dark ash. */
function drawEmberSpark(ctx: CanvasRenderingContext2D, p: AshParticle, alpha: number) {
  const flicker = 0.78 + 0.22 * Math.sin(p.age * 19 + p.phase)
  const finalAlpha = Math.min(1, alpha * flicker)
  if (finalAlpha <= 0.01) return

  ctx.save()
  // Soft restrained halo (never a bright neon orb)
  const haloR = p.size * 3.4
  const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloR)
  grad.addColorStop(0, `rgba(211, 186, 122, ${(finalAlpha * 0.62).toFixed(3)})`)
  grad.addColorStop(0.35, `rgba(184, 95, 45, ${(finalAlpha * 0.34).toFixed(3)})`)
  grad.addColorStop(1, 'rgba(145, 75, 44, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(p.x, p.y, haloR, 0, Math.PI * 2)
  ctx.fill()

  // Crisp hot core
  ctx.globalAlpha = finalAlpha
  ctx.fillStyle = p.color
  ctx.beginPath()
  ctx.arc(p.x, p.y, p.size * 0.72, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/**
 * Renders the multi-layered volcanic ash crust onto an offscreen canvas:
 * 1. Mottled obsidian/charcoal & subtle charred-forest shadow foundation
 * 2. Irregular ash-drift micro-topography patches
 * 3. Pressed burnt-feather rachis & barb impressions
 * 4. Etched fissure fracture shadows
 * 5. Thousands of matte granular volcanic ash specks
 * 6. Sparse dormant copper/antique-gold ember flecks
 * 7. Quiet archival Roman index etched into the center
 */
function bakeVolcanicAshSurface(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number,
  roman: string,
  fissures: FissureSegment[],
  budget: AshQualityBudget
) {
  const rng = createSeededRng(seed)

  // 1. Charred volcanic charcoal base with subtle depth vignette
  const baseGrad = ctx.createLinearGradient(0, 0, width, height)
  baseGrad.addColorStop(0, '#141210')
  baseGrad.addColorStop(0.45, '#191613')
  baseGrad.addColorStop(1, '#0E0D0B')
  ctx.fillStyle = baseGrad
  ctx.fillRect(0, 0, width, height)

  // Subtle midnight-forest charred shadow depth at perimeter corners (harmonizes MOKSHA palette)
  const cornerShadow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.15,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  )
  cornerShadow.addColorStop(0, 'rgba(26, 22, 18, 0.16)')
  cornerShadow.addColorStop(0.65, 'rgba(11, 13, 10, 0.28)')
  cornerShadow.addColorStop(1, 'rgba(6, 21, 11, 0.42)')
  ctx.fillStyle = cornerShadow
  ctx.fillRect(0, 0, width, height)

  // 2. Organic settled volcanic ash-drift patches (breaks flatness)
  const patchColors = [
    'rgba(38, 33, 28, 0.32)',
    'rgba(52, 42, 34, 0.22)',
    'rgba(18, 16, 14, 0.44)',
    'rgba(66, 56, 46, 0.14)',
    'rgba(24, 30, 22, 0.16)',
  ]
  for (let i = 0; i < 20; i++) {
    const px = rng() * width
    const py = rng() * height
    const rx = 38 + rng() * 95
    const ry = 22 + rng() * 56
    const rot = rng() * Math.PI
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(rot)
    const pGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
    pGrad.addColorStop(0, patchColors[i % patchColors.length])
    pGrad.addColorStop(1, 'rgba(16, 14, 12, 0)')
    ctx.fillStyle = pGrad
    ctx.scale(1, ry / rx)
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // 3. Organic burnt-feather rachis & barb patterns pressed into ash
  const feathers = generateFeatherVeins(width, height, seed, budget.featherCount)
  ctx.lineCap = 'round'
  for (let i = 0; i < feathers.length; i++) {
    const f = feathers[i]
    // Subtle dark impression channel
    ctx.strokeStyle = `rgba(6, 5, 4, ${(f.alpha * 1.75).toFixed(3)})`
    ctx.lineWidth = f.width + 0.65
    ctx.beginPath()
    ctx.moveTo(f.x1, f.y1)
    ctx.quadraticCurveTo(f.cx, f.cy, f.x2, f.y2)
    ctx.stroke()

    // Crisp ash-ridge highlight along one side of the burnt barb
    ctx.strokeStyle = `rgba(116, 100, 82, ${(f.alpha * 1.05).toFixed(3)})`
    ctx.lineWidth = f.width * 0.75
    ctx.beginPath()
    ctx.moveTo(f.x1 + 0.9, f.y1 - 0.7)
    ctx.quadraticCurveTo(f.cx + 0.9, f.cy - 0.7, f.x2 + 0.9, f.y2 - 0.7)
    ctx.stroke()
  }

  // 4. Etched dormant ash cracks (fissures)
  for (let i = 0; i < fissures.length; i++) {
    const seg = fissures[i]
    ctx.strokeStyle = 'rgba(6, 5, 4, 0.58)'
    ctx.lineWidth = seg.width + 0.5
    ctx.beginPath()
    ctx.moveTo(seg.x1, seg.y1)
    ctx.lineTo(seg.x2, seg.y2)
    ctx.stroke()

    if (seg.baseHeat > 0) {
      ctx.strokeStyle = `rgba(145, 75, 44, ${(seg.baseHeat * 1.45).toFixed(3)})`
      ctx.lineWidth = seg.width * 0.75
      ctx.beginPath()
      ctx.moveTo(seg.x1, seg.y1)
      ctx.lineTo(seg.x2, seg.y2)
      ctx.stroke()
    }
  }

  // 5. Thousands of fine granular volcanic ash particles across charcoal, soot, burnt brown & cinder
  const grainColors = [
    '#201C19',
    '#2C2621',
    '#372F29',
    '#45392F',
    '#574C42',
    '#141210',
    '#6B5E51',
  ]
  for (let i = 0; i < budget.ashGrainCount; i++) {
    const gx = rng() * width
    const gy = rng() * height
    const r = 0.45 + Math.pow(rng(), 2.2) * 1.9
    const alpha = 0.14 + rng() * 0.42
    ctx.fillStyle = grainColors[Math.floor(rng() * grainColors.length)]
    ctx.globalAlpha = alpha
    if (r < 1.1) {
      ctx.fillRect(gx, gy, r * 1.35, r * 1.1)
    } else {
      ctx.beginPath()
      ctx.ellipse(gx, gy, r, r * (0.5 + rng() * 0.55), rng() * Math.PI, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1

  // 6. Very faint, razor-fine dormant ember pinpoints nested deep beneath the volcanic soot
  for (let i = 0; i < Math.min(budget.dormantEmberCount, 10); i++) {
    const ex = width * (0.1 + rng() * 0.8)
    const ey = height * (0.12 + rng() * 0.76)
    const haloR = 2.6 + rng() * 3.0
    const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, haloR)
    eg.addColorStop(0, 'rgba(211, 186, 122, 0.28)')
    eg.addColorStop(0.4, 'rgba(145, 75, 44, 0.16)')
    eg.addColorStop(1, 'rgba(145, 75, 44, 0)')
    ctx.fillStyle = eg
    ctx.beginPath()
    ctx.arc(ex, ey, haloR, 0, Math.PI * 2)
    ctx.fill()

    // Tiny hot pinpoint grain
    ctx.fillStyle = 'rgba(211, 186, 122, 0.34)'
    ctx.beginPath()
    ctx.arc(ex, ey, 0.65 + rng() * 0.45, 0, Math.PI * 2)
    ctx.fill()
  }

  // 7. Quiet archival Roman numeral & hairline etched subtly into the untouched ash crust
  ctx.save()
  ctx.strokeStyle = 'rgba(169, 135, 67, 0.24)'
  ctx.lineWidth = 1
  const lineW = 28
  ctx.beginPath()
  ctx.moveTo(width * 0.5 - lineW * 0.5, height * 0.5 + 16)
  ctx.lineTo(width * 0.5 + lineW * 0.5, height * 0.5 + 16)
  ctx.stroke()

  ctx.fillStyle = 'rgba(211, 186, 122, 0.34)'
  ctx.font = '500 18px "Cormorant Garamond", Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(roman, width * 0.5, height * 0.5 - 2)
  ctx.restore()
}

export function AshRevealCard({ entry }: AshRevealCardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const ashBufferRef = useRef<HTMLCanvasElement | null>(null)

  const particlesRef = useRef<AshParticle[]>([])
  const heatNodesRef = useRef<HeatNode[]>([])
  const fissuresRef = useRef<FissureSegment[]>([])
  const coverageRef = useRef<Float32Array>(createCoverageGrid(GRID_COLS, GRID_ROWS))
  const budgetRef = useRef<AshQualityBudget>(resolveAshQualityBudget(1440, false))
  const rngRef = useRef<() => number>(createSeededRng(hashStringToSeed(entry.id)))
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 })
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null)
  const tapOriginRef = useRef<{ x: number; y: number; time: number } | null>(null)
  const rafRef = useRef<number | null>(null)
  const lastFrameTimeRef = useRef(0)
  const initialReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const isVisibleRef = useRef(true)
  const isRevealedRef = useRef(initialReduced)
  const dissolveAlphaRef = useRef(initialReduced ? 0 : 1)
  const dissolvingRef = useRef(false)
  const tapCountRef = useRef(0)

  const [isRevealed, setIsRevealed] = useState(initialReduced)
  const [revealPercent, setRevealPercent] = useState(initialReduced ? 100 : 0)
  const [simActive, setSimActive] = useState(false)

  const seed = hashStringToSeed(entry.id)

  const drawCompositeFrame = useCallback(() => {
    const canvas = canvasRef.current
    const ashBuffer = ashBufferRef.current
    if (!canvas || !ashBuffer) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { width, height, dpr } = sizeRef.current
    if (width <= 0 || height <= 0) return

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)

    // 1. Persistent volcanic ash layer (with organically eroded transparent openings)
    if (dissolveAlphaRef.current > 0.005) {
      ctx.save()
      ctx.globalAlpha = dissolveAlphaRef.current
      ctx.drawImage(ashBuffer, 0, 0, width, height)
      ctx.restore()
    }

    const heatNodes = heatNodesRef.current
    const fissures = fissuresRef.current

    // 2. Restrained rebirth heat under-glow & selective golden-copper fissure illumination
    if (heatNodes.length > 0 && dissolveAlphaRef.current > 0.05) {
      ctx.save()
      ctx.globalCompositeOperation = 'screen'

      // Warm sub-surface glow around disturbed ash trajectory
      for (let i = 0; i < heatNodes.length; i++) {
        const node = heatNodes[i]
        const alpha = Math.min(0.28, node.intensity * 0.24) * dissolveAlphaRef.current
        if (alpha <= 0.008) continue
        const grad = ctx.createRadialGradient(
          node.x,
          node.y,
          0,
          node.x,
          node.y,
          node.radius * 1.45
        )
        grad.addColorStop(0, `rgba(211, 186, 122, ${(alpha * 0.65).toFixed(3)})`)
        grad.addColorStop(0.38, `rgba(145, 75, 44, ${(alpha * 0.72).toFixed(3)})`)
        grad.addColorStop(1, 'rgba(145, 75, 44, 0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(node.x, node.y, node.radius * 1.45, 0, Math.PI * 2)
        ctx.fill()
      }

      // Fine golden-copper fissures illuminating briefly around disturbed regions
      ctx.lineCap = 'round'
      for (let i = 0; i < fissures.length; i++) {
        const seg = fissures[i]
        const heat = computeFissureHeat(seg, heatNodes)
        if (heat <= seg.baseHeat + 0.04) continue
        const glowAlpha = Math.min(0.72, (heat - seg.baseHeat) * 0.85) * dissolveAlphaRef.current
        ctx.strokeStyle =
          heat > 0.55
            ? `rgba(211, 186, 122, ${glowAlpha.toFixed(3)})`
            : `rgba(169, 135, 67, ${glowAlpha.toFixed(3)})`
        ctx.lineWidth = seg.width * 1.2
        ctx.beginPath()
        ctx.moveTo(seg.x1, seg.y1)
        ctx.lineTo(seg.x2, seg.y2)
        ctx.stroke()
      }
      ctx.restore()
    }

    // 3. Dual-layer disturbed particles: matte ash shards first, sparse embers on top
    const particles = particlesRef.current
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]
      if (p.kind !== 'ash') continue
      const lifeRatio = 1 - p.age / p.life
      const fade = lifeRatio < 0.35 ? lifeRatio / 0.35 : 1
      drawAshShard(ctx, p, p.alpha * fade)
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]
      if (p.kind !== 'ember') continue
      const lifeRatio = 1 - p.age / p.life
      const fadeIn = Math.min(1, p.age * 10)
      const fadeOut = Math.pow(lifeRatio, 1.35)
      drawEmberSpark(ctx, p, p.alpha * fadeIn * fadeOut)
    }
  }, [])

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setSimActive(false)
  }, [])

  const startLoop = useCallback(() => {
    if (rafRef.current !== null || !isVisibleRef.current) return
    setSimActive(true)
    lastFrameTimeRef.current = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastFrameTimeRef.current) / 1000))
      lastFrameTimeRef.current = now

      if (dissolvingRef.current) {
        dissolveAlphaRef.current = Math.max(0, dissolveAlphaRef.current - dt * 2.4)
        if (dissolveAlphaRef.current <= 0.005) {
          dissolveAlphaRef.current = 0
          dissolvingRef.current = false
          const ashCtx = ashBufferRef.current?.getContext('2d')
          if (ashCtx && sizeRef.current.width > 0) {
            ashCtx.clearRect(0, 0, sizeRef.current.width, sizeRef.current.height)
          }
        }
      }

      const stepped = stepSimulation(particlesRef.current, heatNodesRef.current, dt)
      particlesRef.current = stepped.particles
      heatNodesRef.current = stepped.heatNodes

      drawCompositeFrame()

      if (stepped.isIdle && !dissolvingRef.current) {
        rafRef.current = null
        setSimActive(false)
        return
      }

      if (!isVisibleRef.current) {
        rafRef.current = null
        setSimActive(false)
        return
      }

      rafRef.current = window.requestAnimationFrame(tick)
    }

    rafRef.current = window.requestAnimationFrame(tick)
  }, [drawCompositeFrame])

  const triggerCompleteReveal = useCallback(() => {
    if (isRevealedRef.current) return
    isRevealedRef.current = true
    dissolvingRef.current = true
    coverageRef.current.fill(1)
    setIsRevealed(true)
    setRevealPercent(100)

    // Quiet parting drift of embers as the final veil of ash lifts
    const { width, height } = sizeRef.current
    if (width > 0 && height > 0) {
      const rng = rngRef.current
      const budget = budgetRef.current
      const extra = spawnDisturbedParticles({
        x: width * 0.5,
        y: height * 0.52,
        dirX: 0,
        dirY: -1,
        speed: 14,
        radius: Math.min(width, height) * 0.36,
        count: Math.round(24 * budget.spawnMultiplier),
        maxParticles: budget.maxParticles,
        currentCount: particlesRef.current.length,
        rng,
        emberChance: 0.28,
      })
      particlesRef.current = particlesRef.current.concat(extra)
      startLoop()
    }
  }, [startLoop])

  /** Erodes an organic irregular swath along a cursor or touch segment and spawns ash/embers. */
  const applyAshDisturbance = useCallback(
    (x0: number, y0: number, x1: number, y1: number, brushScale = 1) => {
      const ashBuffer = ashBufferRef.current
      if (!ashBuffer || isRevealedRef.current) return
      const ashCtx = ashBuffer.getContext('2d')
      if (!ashCtx) return

      const { width, height, dpr } = sizeRef.current
      if (width <= 0 || height <= 0) return

      const rng = rngRef.current
      const budget = budgetRef.current
      const samples = interpolateStrokePoints(x0, y0, x1, y1, 10, 16)
      const baseRadius = Math.max(24, Math.min(44, width * 0.095)) * brushScale

      ashCtx.save()
      ashCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ashCtx.globalCompositeOperation = 'destination-out'

      for (let i = 0; i < samples.length; i++) {
        const s = samples[i]
        const speedBoost = 1 + Math.min(0.28, s.speed / 120)
        const r = baseRadius * speedBoost
        const lobes = buildOrganicStampLobes(s.x, s.y, r, s.dirX, s.dirY, rng)

        for (let l = 0; l < lobes.length; l++) {
          const lobe = lobes[l]
          ashCtx.save()
          ashCtx.translate(lobe.x, lobe.y)
          ashCtx.rotate(lobe.rotation)
          const grad = ashCtx.createRadialGradient(0, 0, lobe.rx * 0.14, 0, 0, lobe.rx)
          grad.addColorStop(0, `rgba(0, 0, 0, ${lobe.alpha.toFixed(2)})`)
          grad.addColorStop(0.58, `rgba(0, 0, 0, ${(lobe.alpha * 0.62).toFixed(2)})`)
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
          ashCtx.fillStyle = grad
          ashCtx.scale(1, lobe.ry / Math.max(1, lobe.rx))
          ashCtx.beginPath()
          ashCtx.arc(0, 0, lobe.rx, 0, Math.PI * 2)
          ashCtx.fill()
          ashCtx.restore()
        }

        // Irregular micro-grain nibbles along the perimeter so edges look crumbly & natural
        for (let g = 0; g < 6; g++) {
          const ga = rng() * Math.PI * 2
          const gd = r * (0.65 + rng() * 0.58)
          const gr = 2 + rng() * 5.5
          ashCtx.fillStyle = `rgba(0, 0, 0, ${(0.25 + rng() * 0.45).toFixed(2)})`
          ashCtx.beginPath()
          ashCtx.arc(s.x + Math.cos(ga) * gd, s.y + Math.sin(ga) * gd, gr, 0, Math.PI * 2)
          ashCtx.fill()
        }

        // Record persistent coverage
        markCoverageCells(
          coverageRef.current,
          GRID_COLS,
          GRID_ROWS,
          s.x / width,
          s.y / height,
          (r * 1.05) / width,
          (r * 1.05) / height,
          0.62
        )
      }
      ashCtx.restore()

      // Push subtle decaying heat node at tip of stroke
      const tip = samples[samples.length - 1]
      const heatNodes = heatNodesRef.current
      heatNodes.push({
        x: tip.x,
        y: tip.y,
        radius: baseRadius * 1.15,
        intensity: Math.min(0.95, 0.58 + Math.min(0.32, tip.speed / 85)),
        age: 0,
        maxAge: 0.72,
      })
      if (heatNodes.length > 14) {
        heatNodes.splice(0, heatNodes.length - 14)
      }

      // Spawn physical matte ash shards + sparse rising embers
      const rawSpawn = Math.max(
        3,
        Math.min(18, Math.round((3 + samples.length * 1.35) * budget.spawnMultiplier * brushScale))
      )
      const spawned = spawnDisturbedParticles({
        x: tip.x,
        y: tip.y,
        dirX: tip.dirX,
        dirY: tip.dirY,
        speed: tip.speed,
        radius: baseRadius * 0.9,
        count: rawSpawn,
        maxParticles: budget.maxParticles,
        currentCount: particlesRef.current.length,
        rng,
        emberChance: 0.17,
      })
      if (spawned.length > 0) {
        particlesRef.current = particlesRef.current.concat(spawned)
      }

      const ratio = computeRevealRatio(coverageRef.current, GRID_COLS, GRID_ROWS)
      const nextPct = Math.round(ratio * 100)
      setRevealPercent((prev) => (Math.abs(nextPct - prev) >= 3 || nextPct >= 64 ? nextPct : prev))

      if (ratio >= AUTO_COMPLETE_THRESHOLD) {
        triggerCompleteReveal()
      } else {
        startLoop()
      }
    },
    [startLoop, triggerCompleteReveal]
  )

  /** Rebuild ash surface buffer (initial mount, resize, or Restore Ash). */
  const initializeCanvas = useCallback(
    (preserveRevealed: boolean) => {
      const container = containerRef.current
      const canvas = canvasRef.current
      if (!container || !canvas) return

      const rect = container.getBoundingClientRect()
      const width = Math.max(1, Math.round(rect.width))
      const height = Math.max(1, Math.round(rect.height))
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const budget = resolveAshQualityBudget(
        typeof window !== 'undefined' ? window.innerWidth : 1440,
        prefersReduced
      )
      budgetRef.current = budget

      const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, budget.dprCap)
      sizeRef.current = { width, height, dpr }

      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)

      if (!ashBufferRef.current) {
        ashBufferRef.current = document.createElement('canvas')
      }
      const ashBuffer = ashBufferRef.current
      ashBuffer.width = Math.round(width * dpr)
      ashBuffer.height = Math.round(height * dpr)

      fissuresRef.current = generateFissureNetwork(width, height, seed, budget.fissureRoots)

      const ashCtx = ashBuffer.getContext('2d')
      if (!ashCtx) return
      ashCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ashCtx.clearRect(0, 0, width, height)

      if (preserveRevealed && isRevealedRef.current) {
        dissolveAlphaRef.current = 0
        drawCompositeFrame()
        return
      }

      isRevealedRef.current = false
      dissolvingRef.current = false
      dissolveAlphaRef.current = 1
      tapCountRef.current = 0
      coverageRef.current = createCoverageGrid(GRID_COLS, GRID_ROWS)
      particlesRef.current = []
      heatNodesRef.current = []

      bakeVolcanicAshSurface(ashCtx, width, height, seed, entry.roman, fissuresRef.current, budget)
      drawCompositeFrame()
    },
    [drawCompositeFrame, entry.roman, seed]
  )

  useEffect(() => {
    initializeCanvas(isRevealedRef.current)

    const container = containerRef.current
    if (!container) return undefined

    let resizeTimer = 0
    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        const rect = container.getBoundingClientRect()
        if (
          Math.abs(Math.round(rect.width) - sizeRef.current.width) > 4 ||
          Math.abs(Math.round(rect.height) - sizeRef.current.height) > 4
        ) {
          initializeCanvas(true)
        }
      }, 140)
    })
    ro.observe(container)

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true
        isVisibleRef.current = visible
        if (!visible) {
          stopLoop()
        } else if (
          particlesRef.current.length > 0 ||
          heatNodesRef.current.length > 0 ||
          dissolvingRef.current
        ) {
          startLoop()
        }
      },
      { rootMargin: '120px 0px' }
    )
    io.observe(container)

    return () => {
      window.clearTimeout(resizeTimer)
      ro.disconnect()
      io.disconnect()
      stopLoop()
    }
  }, [initializeCanvas, startLoop, stopLoop])

  const getLocalPoint = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return null
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    }
  }

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || isRevealedRef.current) return
    const pt = getLocalPoint(e.clientX, e.clientY)
    if (!pt) return
    lastPointerRef.current = pt

    // Subtle welcome disturbance indicating the volcanic ash surface is tactile
    const budget = budgetRef.current
    const rng = rngRef.current
    heatNodesRef.current.push({
      x: pt.x,
      y: pt.y,
      radius: 36,
      intensity: 0.55,
      age: 0,
      maxAge: 0.65,
    })
    const welcome = spawnDisturbedParticles({
      x: pt.x,
      y: pt.y,
      dirX: 0,
      dirY: -1,
      speed: 10,
      radius: 24,
      count: Math.round(7 * budget.spawnMultiplier),
      maxParticles: budget.maxParticles,
      currentCount: particlesRef.current.length,
      rng,
      emberChance: 0.2,
    })
    particlesRef.current = particlesRef.current.concat(welcome)
    startLoop()
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.closest('button')) return
    const pt = getLocalPoint(e.clientX, e.clientY)
    if (!pt) return
    lastPointerRef.current = pt
    tapOriginRef.current = { x: pt.x, y: pt.y, time: performance.now() }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isRevealedRef.current) return
    const pt = getLocalPoint(e.clientX, e.clientY)
    if (!pt) return

    const prev = lastPointerRef.current
    if (!prev) {
      lastPointerRef.current = pt
      return
    }

    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y)
    if (dist < 2.2) return

    applyAshDisturbance(prev.x, prev.y, pt.x, pt.y, e.pointerType === 'touch' ? 1.25 : 1)
    lastPointerRef.current = pt
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.closest('button')) return
    const origin = tapOriginRef.current
    tapOriginRef.current = null
    if (!origin || isRevealedRef.current) return

    const pt = getLocalPoint(e.clientX, e.clientY)
    if (!pt) return
    const moved = Math.hypot(pt.x - origin.x, pt.y - origin.y)
    const elapsed = performance.now() - origin.time

    // Tactile tap-to-sweep reveal (vital on touchscreens & effortless on desktop clicks)
    if (moved < 12 && elapsed < 360) {
      tapCountRef.current += 1
      const { width, height } = sizeRef.current
      if (tapCountRef.current >= 3) {
        triggerCompleteReveal()
        return
      }
      // Organic diagonal ashfall sweep radiating from tap position
      const sweepSpanX = width * 0.34
      const sweepSpanY = height * 0.2
      const startX = Math.max(18, pt.x - sweepSpanX * 0.65)
      const startY = Math.min(height - 18, pt.y + sweepSpanY * 0.4)
      const endX = Math.min(width - 18, pt.x + sweepSpanX * 0.85)
      const endY = Math.max(18, pt.y - sweepSpanY * 0.55)
      applyAshDisturbance(startX, startY, endX, endY, 1.55)
    }
  }

  const handlePointerLeave = () => {
    // Persistent clearing: NEVER reset revealed areas when cursor leaves
    lastPointerRef.current = null
    tapOriginRef.current = null
  }

  const handleToggleReveal = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    if (isRevealed) {
      initializeCanvas(false)
      setIsRevealed(false)
      setRevealPercent(0)
    } else {
      triggerCompleteReveal()
    }
  }

  return (
    <article
      ref={containerRef}
      data-testid={`ash-card-${entry.id}`}
      data-revealed={isRevealed ? 'true' : 'false'}
      data-reveal-pct={revealPercent}
      data-sim-active={simActive ? 'true' : 'false'}
      onPointerEnter={handlePointerEnter}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
      className={`group relative overflow-hidden rounded-[3px] min-h-[268px] sm:min-h-[286px] flex flex-col justify-between p-6 sm:p-8 select-none transition-colors duration-500 ${
        isRevealed
          ? 'bg-[#110F0C] border border-[#A98743]/50'
          : 'bg-[#0F0D0B] border border-[#80643B]/36 hover:border-[#A98743]/55 cursor-crosshair'
      }`}
      style={{ touchAction: 'pan-y' }}
    >
      {/* Subtle warm ember undertone inside the revealed plate */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 82% 18%, rgba(145, 75, 44, 0.09), transparent 54%), radial-gradient(circle at 12% 88%, rgba(6, 21, 11, 0.34), transparent 58%)',
        }}
      />

      {/* BENEATH THE ASH — Sharp, Legible Native Performer Schedule Typography */}
      <div className="relative z-[1] flex flex-col justify-between h-full gap-6">
        {/* Top Schedule Block: PERFORMANCE DATE */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono-meta text-[10px] tracking-[0.2em] uppercase text-[#A98743]">
              Performance Date
            </span>
            <span className="font-mono-meta text-[10px] tracking-[0.16em] uppercase text-[#9A8C70] tabular-nums">
              {entry.indexLabel}
            </span>
          </div>
          <p className="font-body text-[13.5px] sm:text-[14.5px] font-medium tracking-[0.04em] text-[#D3BA7A]">
            {entry.performanceDate}
          </p>
        </div>

        {/* Restrained Antique-Gold Structural Divider */}
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-[#A98743]/55 via-[#914B2C]/32 to-transparent"
        />

        {/* Primary Focal Block: PERFORMER */}
        <div className="space-y-1.5 pb-10">
          <p className="font-mono-meta text-[10px] tracking-[0.2em] uppercase text-[#A98743]">
            Performer
          </p>
          <h3 className="font-display text-[clamp(2rem,3.3vw,2.85rem)] font-semibold tracking-[-0.01em] text-[#E9E1CC] leading-[1.04]">
            {entry.performerName}
          </h3>
          <p className="font-body text-[13px] text-[#E9E1CC]/75 leading-relaxed pt-0.5">
            {entry.profession}
            <span className="mx-2 text-[#A98743]/60" aria-hidden="true">
              ·
            </span>
            <span className="text-[#D3BA7A]/85">{entry.eventAssociation}</span>
          </p>
        </div>
      </div>

      {/* INTERACTIVE VOLCANIC ASH & EMBER CANVAS LAYER */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 w-full h-full block"
      />

      {/* QUIET ACCESSIBLE FALLBACK ACTION (Keyboard & Touch Accessibility) */}
      <div className="absolute bottom-3.5 right-4 z-20 flex items-center">
        <button
          type="button"
          onClick={handleToggleReveal}
          aria-label={
            isRevealed
              ? `Restore ash over ${entry.performerName}`
              : `Reveal performer ${entry.performerName}`
          }
          className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-[2px] font-mono-meta text-[10px] tracking-[0.16em] uppercase text-[#D3BA7A]/80 hover:text-[#E9E1CC] bg-[#080706]/72 hover:bg-[#15120D]/90 border border-[#80643B]/35 hover:border-[#A98743]/65 transition-colors cursor-pointer whitespace-nowrap"
        >
          {isRevealed ? (
            <>
              <RotateCcw className="w-3 h-3 text-[#A98743]" aria-hidden="true" />
              <span>Restore Ash</span>
            </>
          ) : (
            <>
              <Eye className="w-3 h-3 text-[#A98743]" aria-hidden="true" />
              <span>Reveal</span>
            </>
          )}
        </button>
      </div>
    </article>
  )
}
