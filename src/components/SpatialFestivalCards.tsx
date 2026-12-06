import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { Eye, RotateCcw } from 'lucide-react'
import {
  SPATIAL_FESTIVAL_CARDS,
  type ProjectedSpatialCard,
  type SpatialFestivalCard,
} from '../engine/CinematicFlightTimeline'
import { DEMO_DATA } from '../config/demoLineupData'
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
  type FissureSegment,
  type HeatNode,
} from '../utils/ashRebirthEngine'

export interface SpatialCardsHandle {
  updateFrame: (
    cards: readonly ProjectedSpatialCard[],
    journeyProgress: number,
    inJourneyZone: boolean
  ) => void
}

interface SpatialFestivalCardsProps {
  onNavigate?: (targetId: string) => void
  onRelicReveal?: (cardId: string, ratio: number) => void
  /** Compact static vertical deck mode for mobile / prefers-reduced-motion */
  mode?: 'spatial-3d' | 'mobile-stack'
}

const GRID_COLS = 12
const GRID_ROWS = 14
const AUTO_CLEAR_THRESHOLD = 0.30

interface AmberPulseRing {
  x: number
  y: number
  radius: number
  maxRadius: number
  age: number
  maxAge: number
}

interface SavedAshRecord {
  coverage: Float32Array
  /** Normalized carve stamps [nx, ny, nr] so partial sweeps persist on reverse scroll */
  stamps: Array<[number, number, number]>
}

const ASH_PROGRESS_STORE = new Map<string, SavedAshRecord>()

// ============================================================================
// 6 CONTROLLED TALL VERTICAL BEVELED CRYSTAL SILHOUETTES (PRESERVED PROPORTIONS)
// Elongated vertical prism silhouettes matching the 3D transparent glass prisms.
// ============================================================================

interface CrystalPrismProfile {
  clipPath: string
  outline: string
  facets: string[]
  veins: string[]
}

const CRYSTAL_PRISM_PROFILES: readonly CrystalPrismProfile[] = [
  {
    clipPath: 'polygon(47% 2%, 91% 17%, 95% 84%, 58% 98%, 9% 90%, 6% 20%)',
    outline: '103,8 200,65 209,319 128,372 20,342 13,76',
    facets: [
      'M103,8 L108,82 L200,65',
      'M103,8 L56,84 L13,76',
      'M108,82 L114,328',
      'M56,84 L58,312 L20,342',
      'M114,328 L128,372',
      'M114,328 L209,319',
    ],
    veins: ['M56,118 L92,166 L108,196', 'M166,144 L134,186 L112,216'],
  },
  {
    clipPath: 'polygon(54% 2%, 93% 19%, 92% 89%, 44% 98%, 7% 85%, 9% 16%)',
    outline: '119,8 205,72 202,338 97,372 15,323 20,61',
    facets: [
      'M119,8 L112,78 L20,61',
      'M119,8 L166,86 L205,72',
      'M112,78 L104,330',
      'M166,86 L160,316 L202,338',
      'M104,330 L97,372',
      'M104,330 L15,323',
    ],
    veins: ['M156,110 L128,168 L112,198', 'M54,154 L88,196 L106,228'],
  },
  {
    clipPath: 'polygon(49% 1%, 90% 18%, 96% 82%, 55% 99%, 8% 91%, 5% 21%)',
    outline: '108,4 198,68 211,312 121,376 18,346 11,80',
    facets: [
      'M108,4 L106,86 L198,68',
      'M108,4 L54,88 L11,80',
      'M106,86 L112,332',
      'M54,88 L56,318 L18,346',
      'M112,332 L121,376',
    ],
    veins: ['M62,108 L94,160 L108,198', 'M170,136 L136,188 L114,224'],
  },
  {
    clipPath: 'polygon(53% 2%, 94% 17%, 91% 88%, 46% 98%, 6% 86%, 8% 18%)',
    outline: '117,8 207,65 200,334 101,372 13,327 18,68',
    facets: [
      'M117,8 L114,80 L18,68',
      'M117,8 L168,84 L207,65',
      'M114,80 L108,326',
      'M168,84 L164,312 L200,334',
      'M108,326 L101,372',
    ],
    veins: ['M162,122 L130,174 L112,202', 'M48,148 L84,198 L108,226'],
  },
  {
    clipPath: 'polygon(46% 2%, 92% 16%, 94% 85%, 56% 98%, 9% 89%, 6% 19%)',
    outline: '101,8 202,61 207,323 123,372 20,338 13,72',
    facets: [
      'M101,8 L106,82 L202,61',
      'M101,8 L52,82 L13,72',
      'M106,82 L114,328',
      'M52,82 L56,314 L20,338',
      'M114,328 L123,372',
    ],
    veins: ['M58,116 L90,166 L108,198', 'M164,140 L132,190 L112,222'],
  },
  {
    clipPath: 'polygon(52% 2%, 91% 18%, 93% 87%, 48% 98%, 7% 87%, 9% 17%)',
    outline: '114,8 200,68 205,331 106,372 15,331 20,65',
    facets: [
      'M114,8 L110,80 L20,65',
      'M114,8 L164,84 L200,68',
      'M110,80 L108,326',
      'M164,84 L158,314 L205,331',
      'M108,326 L106,372',
    ],
    veins: ['M154,114 L126,172 L110,202', 'M52,150 L84,198 L106,226'],
  },
]

/**
 * THE AMBER AWAKENING — 6-Stage Transparent Glass & Translucent Dust Reveal
 *
 * Stage 1 (Dormant): Translucent fine mineral dust over visible transparent glass + glowing amber core.
 * Stage 2 (Cursor Activation): Localized warm amber glow + expanding light pulse ring across glass.
 * Stage 3 (Surface Clearing): Organic feathered dust clearing + dispersing amber sparks & fine dust.
 * Stage 4 (Internal Awakening): Illuminating golden veins converge toward crystal center.
 * Stage 5 (Information Reveal): Typography materializes inside transparent glass once cleared.
 * Stage 6 (Completed): Permanently clear glass & illuminated amber core (never resets on cursor leave).
 */
function CrystalAmberAwakeningOverlay({
  cardId,
  performerName,
  crystalCode,
  cleared,
  onProgress,
  onClearedChange,
}: {
  cardId: string
  performerName: string
  crystalCode: string
  cleared: boolean
  onProgress: (ratio: number) => void
  onClearedChange: (isCleared: boolean) => void
}) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const dustLayerRef = useRef<HTMLCanvasElement | null>(null)
  const sizeRef = useRef({ w: 0, h: 0 })
  const rafRef = useRef(0)
  const lastFrameRef = useRef(0)
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null)
  const hoverCursorRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })
  const lastPulseAtRef = useRef(0)
  const pulseRingsRef = useRef<AmberPulseRing[]>([])
  const isTouchDeviceRef = useRef(false)
  const particlesRef = useRef<AshParticle[]>([])
  const heatNodesRef = useRef<HeatNode[]>([])
  const fissuresRef = useRef<FissureSegment[]>([])
  const savedRecord = ASH_PROGRESS_STORE.get(cardId)
  const coverageRef = useRef<Float32Array>(
    savedRecord ? savedRecord.coverage : createCoverageGrid(GRID_COLS, GRID_ROWS)
  )
  const rngRef = useRef<() => number>(() => 0.5)
  const clearedRef = useRef(cleared)
  const revealRatioRef = useRef<number>(
    cleared
      ? 1
      : savedRecord
        ? Math.min(
            1,
            computeRevealRatio(savedRecord.coverage, GRID_COLS, GRID_ROWS) / AUTO_CLEAR_THRESHOLD
          )
        : 0
  )
  const [revealPercent, setRevealPercent] = useState(() => {
    if (cleared) return 100
    if (!savedRecord) return 0
    const initialRatio = computeRevealRatio(savedRecord.coverage, GRID_COLS, GRID_ROWS)
    return Math.min(100, Math.round((initialRatio / AUTO_CLEAR_THRESHOLD) * 100))
  })

  useEffect(() => {
    clearedRef.current = cleared
    if (cleared) revealRatioRef.current = 1
  }, [cleared])

  const paintTranslucentMineralDust = useCallback(
    (w: number, h: number) => {
      const off = dustLayerRef.current ?? document.createElement('canvas')
      dustLayerRef.current = off
      off.width = Math.max(1, Math.round(w))
      off.height = Math.max(1, Math.round(h))
      const ctx = off.getContext('2d')
      if (!ctx) return

      ctx.clearRect(0, 0, w, h)

      const seed = hashStringToSeed(cardId)
      const rng = createSeededRng(seed)
      rngRef.current = rng
      const budget = resolveAshQualityBudget(
        typeof window !== 'undefined' ? window.innerWidth : 1280,
        typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
      )

      // Stage 1: Translucent frosted mineral-dust patina so the 3D transparent glass crystal
      // & its faint glowing amber core ALWAYS remain visible beneath the dust!
      const baseGrad = ctx.createLinearGradient(0, 0, w, h)
      baseGrad.addColorStop(0, 'rgba(22, 15, 10, 0.34)')
      baseGrad.addColorStop(0.5, 'rgba(28, 19, 12, 0.44)')
      baseGrad.addColorStop(1, 'rgba(18, 12, 8, 0.38)')
      ctx.fillStyle = baseGrad
      ctx.fillRect(0, 0, w, h)

      // Organic wispy dust clusters across glass facets (irregular, never solid black block!)
      for (let i = 0; i < 16; i++) {
        const cx = rng() * w
        const cy = rng() * h
        const rad = 18 + rng() * 44
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad)
        const isAmberDust = rng() > 0.65
        g.addColorStop(0, isAmberDust ? 'rgba(169, 67, 18, 0.22)' : 'rgba(42, 34, 26, 0.36)')
        g.addColorStop(0.6, isAmberDust ? 'rgba(242, 163, 58, 0.08)' : 'rgba(24, 18, 13, 0.16)')
        g.addColorStop(1, 'rgba(12, 9, 7, 0)')
        ctx.fillStyle = g
        ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2)
      }

      // Fine dusty mineral & warm gold micro-grains resting on the glass facets
      const grains = Math.min(620, Math.round(budget.ashGrainCount * 0.32))
      for (let i = 0; i < grains; i++) {
        const x = rng() * w
        const y = rng() * h
        const r = 0.65 + rng() * 1.65
        const isGoldSpec = rng() > 0.82
        if (isGoldSpec) {
          ctx.fillStyle = `rgba(242, 163, 58, ${(0.18 + rng() * 0.34).toFixed(2)})`
        } else {
          const lum = 32 + Math.floor(rng() * 34)
          ctx.fillStyle = `rgba(${lum + 8}, ${lum + 2}, ${lum - 5}, ${(0.22 + rng() * 0.36).toFixed(2)})`
        }
        ctx.fillRect(x, y, r, r * (0.7 + rng() * 0.6))
      }

      // Delicate dormant amber vein network inside the glass
      const veins = generateFeatherVeins(w, h, seed, Math.min(2, budget.featherCount))
      for (const vein of veins) {
        ctx.lineWidth = vein.width * 0.72
        ctx.strokeStyle = `rgba(217, 92, 24, ${(vein.alpha * 0.9).toFixed(2)})`
        ctx.beginPath()
        ctx.moveTo(vein.x1, vein.y1)
        ctx.quadraticCurveTo(vein.cx, vein.cy, vein.x2, vein.y2)
        ctx.stroke()
      }

      fissuresRef.current = generateFissureNetwork(w, h, seed, Math.min(6, budget.fissureRoots))
      ctx.strokeStyle = 'rgba(242, 163, 58, 0.24)'
      ctx.lineWidth = 0.85
      for (const seg of fissuresRef.current) {
        ctx.beginPath()
        ctx.moveTo(seg.x1, seg.y1)
        ctx.lineTo(seg.x2, seg.y2)
        ctx.stroke()
      }

      // Replay persisted carve stamps when re-entering on reverse scroll
      const persisted = ASH_PROGRESS_STORE.get(cardId)
      if (persisted && persisted.stamps.length > 0) {
        ctx.save()
        ctx.globalCompositeOperation = 'destination-out'
        for (const [nx, ny, nr] of persisted.stamps) {
          const sx = nx * w
          const sy = ny * h
          const sr = Math.max(8, nr * w)
          const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr)
          g.addColorStop(0, 'rgba(0,0,0,0.96)')
          g.addColorStop(0.65, 'rgba(0,0,0,0.62)')
          g.addColorStop(1, 'rgba(0,0,0,0)')
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.arc(sx, sy, sr, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }
    },
    [cardId]
  )

  const renderCanvasFrame = useCallback(() => {
    const canvas = canvasRef.current
    const dustLayer = dustLayerRef.current
    if (!canvas || !dustLayer) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { w, h } = sizeRef.current
    ctx.clearRect(0, 0, w, h)

    if (!clearedRef.current) {
      ctx.drawImage(dustLayer, 0, 0, w, h)

      // Stage 2: Localized warm amber-gold cursor glow directly on the glass surface
      const cursor = hoverCursorRef.current
      if (cursor.active) {
        const g = ctx.createRadialGradient(cursor.x, cursor.y, 0, cursor.x, cursor.y, 64)
        g.addColorStop(0, 'rgba(255, 240, 214, 0.42)')
        g.addColorStop(0.32, 'rgba(255, 193, 90, 0.28)')
        g.addColorStop(0.68, 'rgba(242, 163, 58, 0.12)')
        g.addColorStop(1, 'rgba(217, 92, 24, 0)')
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(cursor.x, cursor.y, 64, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      // Stage 2 & 4: Expanding warm amber light pulses traveling across the glass
      if (pulseRingsRef.current.length > 0) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        for (const ring of pulseRingsRef.current) {
          const p = Math.min(1, ring.age / Math.max(ring.maxAge, 0.01))
          const alpha = (1 - p) * (1 - p) * 0.56
          if (alpha <= 0.01) continue
          const curR = ring.radius + (ring.maxRadius - ring.radius) * (1 - Math.pow(1 - p, 2.2))
          ctx.strokeStyle = `rgba(255, 193, 90, ${alpha.toFixed(3)})`
          ctx.lineWidth = 1.8 * (1 - p * 0.55)
          ctx.beginPath()
          ctx.arc(ring.x, ring.y, curR, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.restore()
      }

      // Stage 4: Internal golden veins illuminating along active cursor strokes
      const heatNodes = heatNodesRef.current
      const baseAwaken = revealRatioRef.current
      if (heatNodes.length > 0 || baseAwaken > 0.06) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        for (const seg of fissuresRef.current) {
          const heat = heatNodes.length > 0 ? computeFissureHeat(seg, heatNodes) : 0
          const strength = Math.max(heat, baseAwaken * 0.55)
          if (strength <= 0.05) continue
          ctx.strokeStyle = `rgba(255, 193, 90, ${Math.min(0.92, strength * 0.85).toFixed(3)})`
          ctx.lineWidth = 0.9 + strength * 1.45
          ctx.beginPath()
          ctx.moveTo(seg.x1, seg.y1)
          ctx.lineTo(seg.x2, seg.y2)
          ctx.stroke()
        }
        ctx.restore()
      }

      // Subtle Stage 1 crystal whisper — fades away immediately as visitor begins awakening the amber
      const promptAlpha = Math.max(0, 1 - revealRatioRef.current * 4.5)
      if (promptAlpha > 0.02) {
        ctx.save()
        ctx.globalAlpha = promptAlpha
        ctx.textAlign = 'center'
        ctx.shadowColor = 'rgba(8, 6, 4, 0.92)'
        ctx.shadowBlur = 10

        ctx.fillStyle = 'rgba(232, 201, 141, 0.94)'
        ctx.font = '500 9px "Manrope", sans-serif'
        ctx.fillText(crystalCode, w * 0.5, h * 0.44)

        ctx.fillStyle = 'rgba(255, 240, 214, 0.96)'
        ctx.font = '500 13px "Cinzel", Georgia, serif'
        ctx.fillText(isTouchDeviceRef.current ? 'Tap or Sweep' : 'Sweep to Awaken', w * 0.5, h * 0.52)
        ctx.restore()
      }
    }

    // Stage 3: Dispersed fine mineral dust & warm amber micro-sparks
    for (const p of particlesRef.current) {
      const lifeRatio = 1 - p.age / Math.max(p.life, 0.01)
      if (lifeRatio <= 0.01) continue
      const alpha = lifeRatio * p.alpha
      if (p.kind === 'ember') {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = Math.min(1, alpha * 1.15)
        ctx.fillStyle = '#FFC15A'
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * 0.92, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      } else {
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rotation)
        ctx.globalAlpha = alpha * 0.85
        ctx.fillStyle = p.emberFlash > 0.25 ? '#F2A33A' : p.color
        ctx.fillRect(-p.size * 0.55, -p.size * 0.35, p.size * 1.1, p.size * 0.7)
        ctx.restore()
      }
    }
  }, [crystalCode])

  const startLoop = useCallback(() => {
    if (rafRef.current) return
    lastFrameRef.current = performance.now()

    const step = (now: number) => {
      const dt = Math.min((now - lastFrameRef.current) * 0.001, 0.05)
      lastFrameRef.current = now

      const res = stepSimulation(particlesRef.current, heatNodesRef.current, dt)
      particlesRef.current = res.particles
      heatNodesRef.current = res.heatNodes

      // Advance expanding Stage 2 amber pulse rings
      const nextRings: AmberPulseRing[] = []
      for (const ring of pulseRingsRef.current) {
        ring.age += dt
        if (ring.age < ring.maxAge) nextRings.push(ring)
      }
      pulseRingsRef.current = nextRings

      renderCanvasFrame()

      if (!res.isIdle || nextRings.length > 0 || hoverCursorRef.current.active) {
        rafRef.current = window.requestAnimationFrame(step)
      } else {
        rafRef.current = 0
      }
    }
    rafRef.current = window.requestAnimationFrame(step)
  }, [renderCanvasFrame])

  const spawnAmberPulse = useCallback((x: number, y: number, maxRadius = 110) => {
    const now = performance.now()
    if (now - lastPulseAtRef.current < 170) return
    lastPulseAtRef.current = now
    pulseRingsRef.current.push({
      x,
      y,
      radius: 10,
      maxRadius,
      age: 0,
      maxAge: 0.72,
    })
    if (pulseRingsRef.current.length > 6) pulseRingsRef.current.shift()
  }, [])

  const disturbAt = useCallback(
    (x: number, y: number, dirX: number, dirY: number, speed: number, brushScale = 1.0) => {
      if (clearedRef.current) return
      const dustLayer = dustLayerRef.current
      if (!dustLayer) return
      const actx = dustLayer.getContext('2d')
      if (!actx) return

      const { w, h } = sizeRef.current
      if (w < 1 || h < 1) return
      const budget = resolveAshQualityBudget(window.innerWidth, false)
      const radius = (isTouchDeviceRef.current ? 36 : 30) * brushScale

      const lobes = buildOrganicStampLobes(x, y, radius, dirX, dirY, rngRef.current)
      actx.save()
      actx.globalCompositeOperation = 'destination-out'
      for (const lobe of lobes) {
        const maxR = Math.max(lobe.rx, lobe.ry, 1)
        const g = actx.createRadialGradient(lobe.x, lobe.y, 0, lobe.x, lobe.y, maxR)
        g.addColorStop(0, `rgba(0,0,0,${lobe.alpha.toFixed(2)})`)
        g.addColorStop(0.62, `rgba(0,0,0,${(lobe.alpha * 0.68).toFixed(2)})`)
        g.addColorStop(1, 'rgba(0,0,0,0)')
        actx.fillStyle = g
        actx.beginPath()
        actx.ellipse(lobe.x, lobe.y, lobe.rx, lobe.ry, lobe.rotation, 0, Math.PI * 2)
        actx.fill()
      }
      actx.restore()

      markCoverageCells(
        coverageRef.current,
        GRID_COLS,
        GRID_ROWS,
        x / w,
        y / h,
        (radius * 0.98) / w,
        (radius * 0.98) / h,
        0.88
      )

      let saved = ASH_PROGRESS_STORE.get(cardId)
      if (!saved) {
        saved = { coverage: coverageRef.current, stamps: [] }
        ASH_PROGRESS_STORE.set(cardId, saved)
      }
      if (saved.stamps.length < 180) {
        saved.stamps.push([x / w, y / h, (radius * 1.1) / w])
      }

      const ratio = computeRevealRatio(coverageRef.current, GRID_COLS, GRID_ROWS)
      const normalized = Math.min(1, ratio / AUTO_CLEAR_THRESHOLD)
      revealRatioRef.current = normalized
      setRevealPercent(Math.round(normalized * 100))
      onProgress(normalized)

      spawnAmberPulse(x, y, 95 + normalized * 45)

      const spawned = spawnDisturbedParticles({
        x,
        y,
        dirX,
        dirY,
        speed,
        radius,
        count: Math.max(4, Math.round(8 * budget.spawnMultiplier)),
        maxParticles: Math.min(110, budget.maxParticles),
        currentCount: particlesRef.current.length,
        rng: rngRef.current,
      })
      for (const p of spawned) particlesRef.current.push(p)

      heatNodesRef.current.push({
        x,
        y,
        radius: radius * 2.0,
        intensity: 1.0,
        age: 0,
        maxAge: 0.78,
      })
      if (heatNodesRef.current.length > 8) heatNodesRef.current.shift()

      if (ratio >= AUTO_CLEAR_THRESHOLD) {
        clearedRef.current = true
        setRevealPercent(100)
        onProgress(1)
        onClearedChange(true)
      }

      startLoop()
    },
    [cardId, onClearedChange, onProgress, spawnAmberPulse, startLoop]
  )

  useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) return

    const syncSize = () => {
      const rect = host.getBoundingClientRect()
      const w = Math.max(120, Math.round(rect.width))
      const h = Math.max(200, Math.round(rect.height))
      if (sizeRef.current.w === w && sizeRef.current.h === h) return
      sizeRef.current = { w, h }
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      const ctx = canvas.getContext('2d')
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
      paintTranslucentMineralDust(w, h)
      renderCanvasFrame()
    }

    syncSize()
    const ro = new ResizeObserver(syncSize)
    ro.observe(host)
    return () => {
      ro.disconnect()
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current)
    }
  }, [paintTranslucentMineralDust, renderCanvasFrame])

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (clearedRef.current) return
    isTouchDeviceRef.current = e.pointerType === 'touch'
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    hoverCursorRef.current = { x, y, active: true }
    const prev = lastPointerRef.current
    if (!prev) {
      lastPointerRef.current = { x, y }
      disturbAt(x, y, 0.7, -0.7, 18)
      return
    }
    const pts = interpolateStrokePoints(prev.x, prev.y, x, y, 10, 8)
    for (const pt of pts) {
      disturbAt(pt.x, pt.y, pt.dirX, pt.dirY, pt.speed)
    }
    lastPointerRef.current = { x, y }
  }

  const handleTapSweep = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (clearedRef.current) return
    isTouchDeviceRef.current = e.pointerType === 'touch'
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    hoverCursorRef.current = { x, y, active: true }
    const burstPoints = e.pointerType === 'touch' ? 6 : 4
    const brushScale = e.pointerType === 'touch' ? 1.65 : 1.35
    for (let i = 0; i < burstPoints; i++) {
      const a = (i / burstPoints) * Math.PI * 2
      disturbAt(
        x + Math.cos(a) * (e.pointerType === 'touch' ? 22 : 16),
        y + Math.sin(a) * (e.pointerType === 'touch' ? 22 : 16),
        Math.cos(a),
        Math.sin(a),
        32,
        brushScale
      )
    }
  }

  if (cleared) return null

  return (
    <div
      ref={hostRef}
      className="absolute inset-0 z-20 overflow-hidden"
      data-ash-card-overlay={cardId}
      data-reveal-percent={revealPercent}
    >
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handleTapSweep}
        onPointerLeave={() => {
          lastPointerRef.current = null
          hoverCursorRef.current.active = false
        }}
        className="block w-full h-full cursor-crosshair touch-pan-y"
        aria-label={`Translucent mineral dust on ${crystalCode} concealing ${performerName}. Sweep cursor across transparent amber glass crystal to awaken artist details.`}
      />
    </div>
  )
}

/**
 * Transparent Amber Glass Crystal Overlay locked onto the 3D WebGL optical glass prism.
 * Desktop mode keeps background 100% transparent so the real 3D MeshPhysicalMaterial glass
 * and internal glowing amber core shine straight through!
 */
function TransparentAmberCrystalBody({
  card,
  ashActive,
  cleared,
  revealRatio,
  showMobileCage,
  onProgress,
  onToggleCleared,
}: {
  card: SpatialFestivalCard
  ashActive: boolean
  cleared: boolean
  revealRatio: number
  showMobileCage?: boolean
  onProgress: (ratio: number) => void
  onToggleCleared: (next: boolean) => void
}) {
  const shape = CRYSTAL_PRISM_PROFILES[card.crystalVariant % CRYSTAL_PRISM_PROFILES.length]
  const awaken = cleared ? 1.0 : revealRatio
  // Stage 1 -> Stage 5 progressive typography materialization inside the illuminated crystal
  const infoOpacity = cleared ? 1 : Math.max(0, (revealRatio - 0.25) / 0.75) * 0.85

  return (
    <div
      className={`relative flex items-center justify-center ${
        showMobileCage ? 'w-[300px] h-[390px]' : 'w-[216px] h-[366px]'
      }`}
    >
      {/* Mobile-only delicate antique-gold geodesic cage echoing the 3D desktop WebGL cage */}
      {showMobileCage && (
        <svg
          viewBox="0 0 300 390"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <g stroke="rgba(232, 201, 141, 0.36)" strokeWidth="0.85" fill="none">
            <polygon points="150,16 256,82 284,195 256,308 150,374 44,308 16,195 44,82" />
            <polygon points="150,48 232,116 244,242 150,340 56,242 68,116" />
            <line x1="150" y1="16" x2="150" y2="48" />
            <line x1="256" y1="82" x2="232" y2="116" />
            <line x1="284" y1="195" x2="244" y2="242" />
            <line x1="256" y1="308" x2="150" y2="340" />
            <line x1="44" y1="308" x2="150" y2="340" />
            <line x1="16" y1="195" x2="56" y2="242" />
            <line x1="44" y1="82" x2="68" y2="116" />
            <line x1="68" y1="116" x2="256" y2="82" />
            <line x1="44" y1="82" x2="232" y2="116" />
            <line x1="56" y1="242" x2="256" y2="308" />
            <line x1="44" y1="308" x2="244" y2="242" />
          </g>
        </svg>
      )}

      <article
        className="relative w-[212px] h-[358px] text-[#FFF0D6] overflow-hidden"
        style={{
          clipPath: showMobileCage ? shape.clipPath : undefined,
          borderRadius: showMobileCage ? undefined : '28% 28% 24% 24% / 14% 14% 12% 12%',
          // Spatial-3D: fully transparent over real 3D crystal.glb mineral geometry & textures.
          // Reduced-motion fallback stack: subtle dark amber mineral tint.
          background: showMobileCage
            ? 'linear-gradient(160deg, rgba(255, 240, 214, 0.14) 0%, rgba(242, 163, 58, 0.12) 48%, rgba(21, 16, 12, 0.56) 100%)'
            : 'transparent',
        }}
        data-spatial-card-id={card.id}
        data-relic-shape={showMobileCage ? `amber-glass-prism-${card.crystalVariant}` : 'crystal-glb-overlay'}
        data-ash-revealed={String(cleared)}
      >
        {/* Subtle internal amber core optical radiance responding to dust awakening */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-500"
          style={{
            background: `radial-gradient(ellipse at 50% 48%, rgba(255, 193, 90, ${(
              0.08 +
              awaken * 0.22
            ).toFixed(2)}) 0%, rgba(240, 120, 34, ${(0.05 + awaken * 0.14).toFixed(
              2
            )}) 40%, rgba(169, 67, 18, ${(0.02 + awaken * 0.06).toFixed(
              2
            )}) 68%, rgba(8, 6, 4, 0) 100%)`,
          }}
          aria-hidden="true"
        />

        {/* Stage 5 & 6: Suspended Typography Materializing Directly Inside the 3D crystal.glb */}
        <div
          className="relative z-10 flex flex-col items-center justify-between h-full px-5 pt-14 pb-12 text-center transition-all duration-500"
          style={{
            opacity: infoOpacity,
            transform: cleared ? 'scale(1)' : `scale(${(0.95 + awaken * 0.05).toFixed(3)})`,
            filter: cleared ? 'none' : `blur(${((1 - infoOpacity) * 3.5).toFixed(1)}px)`,
            background:
              infoOpacity > 0.1
                ? `radial-gradient(ellipse at 50% 50%, rgba(8, 6, 4, ${(
                    0.68 * infoOpacity
                  ).toFixed(2)}) 0%, rgba(8, 6, 4, ${(0.34 * infoOpacity).toFixed(
                    2
                  )}) 56%, transparent 100%)`
                : 'none',
          }}
        >
          {/* Upper performance day */}
          <div>
            <p className="type-meta text-[#E8C98D] [text-shadow:0_1px_10px_rgba(8,6,4,0.95)]">
              {card.scheduleLabel}
            </p>
          </div>

          {/* Centered Artist Name — Cinzel Ivory + Manrope Gold/Muted Champagne */}
          <div className="w-full py-3.5 border-y border-[#E8C98D]/45">
            <h3 className="font-display text-[1.45rem] font-medium tracking-[0.06em] leading-[1.12] text-[#FFF0D6] [text-shadow:0_2px_14px_rgba(8,6,4,0.95)]">
              {card.title}
            </h3>
            <p className="mt-2 type-meta text-[#E8C98D] [text-shadow:0_1px_10px_rgba(8,6,4,0.95)]">
              {card.category}
            </p>
            <p className="mt-1.5 font-body text-[12px] font-normal leading-snug text-[#D8C5A5] px-1 [text-shadow:0_1px_10px_rgba(8,6,4,0.95)]">
              {card.details}
            </p>
          </div>

          <div className="pb-6" aria-hidden="true" />
        </div>

        {/* Accessible Reveal / Restore Dust toggle tucked cleanly inside lower mineral zone */}
        <button
          type="button"
          onClick={() => onToggleCleared(!cleared)}
          className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-30 inline-flex items-center justify-center gap-1.5 font-mono-meta text-[9px] tracking-[0.16em] uppercase text-[#FFF0D6] hover:text-[#FFC15A] border border-[#F2A33A]/70 px-3.5 min-h-[34px] sm:min-h-[28px] bg-[#080604]/80 backdrop-blur-[2px] cursor-pointer transition-colors whitespace-nowrap"
          aria-label={cleared ? `Reset dust on ${card.title}` : `Awaken ${card.title}`}
        >
          {cleared ? (
            <>
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Dust</span>
            </>
          ) : (
            <>
              <Eye className="w-2.5 h-2.5" />
              <span>Reveal</span>
            </>
          )}
        </button>

        {/* Translucent Stage 1 Dormant Dust Veil while approaching from afar */}
        {!cleared && !ashActive && (
          <div
            aria-hidden="true"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, rgba(21,16,12,0.42) 0%, rgba(16,11,8,0.22) 66%, transparent 100%)',
            }}
          >
            <span className="type-meta text-[#E8C98D] [text-shadow:0_1px_10px_rgba(8,6,4,0.95)]">
              {card.crystalCode}
            </span>
            <span className="mt-1 font-display text-sm font-medium tracking-[0.06em] text-[#FFF0D6] [text-shadow:0_1px_12px_rgba(8,6,4,0.95)]">
              Sweep to Awaken
            </span>
          </div>
        )}

        {/* Live Tactile Amber Awakening Dust & Light-Pulse Canvas */}
        {ashActive && !cleared && (
          <CrystalAmberAwakeningOverlay
            cardId={card.id}
            performerName={card.title}
            crystalCode={card.crystalCode}
            cleared={cleared}
            onProgress={onProgress}
            onClearedChange={onToggleCleared}
          />
        )}

        {/* Facet SVG overlay ONLY in reduced-motion 2D fallback stack (spatial-3d uses real 3D crystal.glb + 3D gold cage) */}
        {showMobileCage && (
          <svg
            viewBox="0 0 220 380"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 z-25 w-full h-full"
            aria-hidden="true"
          >
            {shape.facets.map((d, idx) => (
              <path
                key={`f-${idx}`}
                d={d}
                fill="none"
                stroke={cleared ? 'rgba(255, 240, 214, 0.38)' : 'rgba(255, 224, 174, 0.28)'}
                strokeWidth="0.9"
              />
            ))}
            {shape.veins.map((d, idx) => (
              <path
                key={`v-${idx}`}
                d={d}
                fill="none"
                stroke={
                  cleared
                    ? 'rgba(255, 193, 90, 0.72)'
                    : `rgba(242, 163, 58, ${(0.24 + awaken * 0.52).toFixed(2)})`
                }
                strokeWidth={cleared ? '1.3' : '0.95'}
                strokeLinecap="round"
              />
            ))}
            <polygon
              points={shape.outline}
              fill="none"
              stroke={cleared ? 'rgba(255, 240, 214, 0.78)' : 'rgba(255, 193, 90, 0.58)'}
              strokeWidth="1.45"
            />
          </svg>
        )}
      </article>
    </div>
  )
}

export const SpatialFestivalCards = forwardRef<SpatialCardsHandle, SpatialFestivalCardsProps>(
  function SpatialFestivalCards({ onRelicReveal, mode = 'spatial-3d' }, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null)
    const nodeRefs = useRef<Record<string, HTMLDivElement | null>>({})
    const activeAshKeyRef = useRef<string>('')
    const [activeAshIds, setActiveAshIds] = useState<Record<string, boolean>>({})
    const [clearedIds, setClearedIds] = useState<Record<string, boolean>>({})
    const [revealRatios, setRevealRatios] = useState<Record<string, number>>({})

    const handleRelicProgress = useCallback(
      (cardId: string, ratio: number) => {
        onRelicReveal?.(cardId, ratio)
        setRevealRatios((prev) => {
          const cur = prev[cardId] ?? 0
          if (Math.abs(cur - ratio) < 0.06 && ratio < 1) return prev
          return { ...prev, [cardId]: ratio }
        })
      },
      [onRelicReveal]
    )

    const handleToggleCleared = useCallback(
      (cardId: string, next: boolean) => {
        if (!next) {
          ASH_PROGRESS_STORE.delete(cardId)
        }
        onRelicReveal?.(cardId, next ? 1 : 0)
        setRevealRatios((prev) => ({ ...prev, [cardId]: next ? 1 : 0 }))
        setClearedIds((prev) => (prev[cardId] === next ? prev : { ...prev, [cardId]: next }))
      },
      [onRelicReveal]
    )

    useImperativeHandle(
      ref,
      () => ({
        updateFrame(cards, _journeyProgress, inJourneyZone) {
          if (mode !== 'spatial-3d') return
          const container = containerRef.current
          if (container) {
            container.style.visibility = inJourneyZone ? 'visible' : 'hidden'
          }

          let ashKey = ''
          for (let i = 0; i < cards.length; i++) {
            const c = cards[i]
            const el = nodeRefs.current[c.id]
            if (!el) continue

            if (!inJourneyZone || !c.visible || c.opacity <= 0.02) {
              el.style.opacity = '0'
              el.style.pointerEvents = 'none'
              el.style.visibility = 'hidden'
              continue
            }

            el.style.visibility = 'visible'
            el.style.opacity = c.opacity.toFixed(3)
            el.style.zIndex = String(c.zIndex)
            el.style.pointerEvents = c.interactive ? 'auto' : 'none'
            el.style.transform = `translate3d(${c.pxX.toFixed(1)}px, ${c.pxY.toFixed(1)}px, 0) translate(-50%, -50%) scale(${c.scale.toFixed(3)}) rotateY(${c.tiltDeg.toFixed(2)}deg)`

            if (c.ashActive) {
              ashKey += `${c.id}|`
            }
          }

          if (ashKey !== activeAshKeyRef.current) {
            activeAshKeyRef.current = ashKey
            const nextMap: Record<string, boolean> = {}
            for (let i = 0; i < cards.length; i++) {
              if (cards[i].ashActive) nextMap[cards[i].id] = true
            }
            setActiveAshIds(nextMap)
          }
        },
      }),
      [mode]
    )

    // Compact Mobile & Reduced-Motion Geodesic Transparent Amber Crystal Vertical Showcase
    if (mode === 'mobile-stack') {
      return (
        <div
          className="relative z-20 mx-auto max-w-md px-4 pt-24 pb-12 flex flex-col items-center gap-6"
          aria-label="MOKSHA X Amber Crystal Prototype Lineup"
        >
          <p className="font-mono-meta text-[10px] tracking-[0.18em] uppercase text-[#E8C98D] text-center">
            {DEMO_DATA.disclaimer}
          </p>
          {SPATIAL_FESTIVAL_CARDS.map((card) => (
            <div key={card.id} className="w-full flex justify-center">
              <TransparentAmberCrystalBody
                card={card}
                ashActive
                cleared={Boolean(clearedIds[card.id])}
                revealRatio={revealRatios[card.id] ?? 0}
                showMobileCage
                onProgress={(ratio) => handleRelicProgress(card.id, ratio)}
                onToggleCleared={(next) => handleToggleCleared(card.id, next)}
              />
            </div>
          ))}
        </div>
      )
    }

    return (
      <div
        ref={containerRef}
        className="fixed inset-0 z-20 pointer-events-none overflow-hidden"
        style={{ perspective: '1100px', visibility: 'hidden' }}
        aria-label="Floating 3D Transparent Amber Glass Performer Crystals"
      >
        {SPATIAL_FESTIVAL_CARDS.map((card) => (
          <div
            key={card.id}
            ref={(el) => {
              nodeRefs.current[card.id] = el
            }}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              opacity: 0,
              visibility: 'hidden',
              pointerEvents: 'none',
              willChange: 'transform, opacity',
            }}
          >
            <TransparentAmberCrystalBody
              card={card}
              ashActive={Boolean(activeAshIds[card.id])}
              cleared={Boolean(clearedIds[card.id])}
              revealRatio={revealRatios[card.id] ?? 0}
              onProgress={(ratio) => handleRelicProgress(card.id, ratio)}
              onToggleCleared={(next) => handleToggleCleared(card.id, next)}
            />
          </div>
        ))}
      </div>
    )
  }
)
