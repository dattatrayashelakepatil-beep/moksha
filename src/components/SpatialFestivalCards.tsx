import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { ArrowUpRight, Eye, RotateCcw, Sparkles } from 'lucide-react'
import {
  SPATIAL_FESTIVAL_CARDS,
  type ProjectedSpatialCard,
  type SpatialFestivalCard,
} from '../engine/CinematicFlightTimeline'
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
  onNavigate: (targetId: string) => void
  /** Compact static vertical deck mode for mobile / prefers-reduced-motion */
  mode?: 'spatial-3d' | 'mobile-stack'
}

const GRID_COLS = 14
const GRID_ROWS = 9
const AUTO_CLEAR_THRESHOLD = 0.48

interface SavedAshRecord {
  coverage: Float32Array
  /** Normalized carve stamps [nx, ny, nr] so partial sweeps re-render seamlessly on reverse scroll */
  stamps: Array<[number, number, number]>
}

const ASH_PROGRESS_STORE = new Map<string, SavedAshRecord>()

/**
 * Lightweight, reusable Ashfall Volcanic-Ash Canvas Overlay powered by ashRebirthEngine.
 * Mounts only when a performer card is within active interactive proximity (max 3 simultaneously)
 * and persists both partial and full reveal states cleanly across forward/reverse scroll.
 */
function SpatialAshOverlay({
  cardId,
  performerName,
  category,
  cleared,
  onClearedChange,
}: {
  cardId: string
  performerName: string
  category: string
  cleared: boolean
  onClearedChange: (isCleared: boolean) => void
}) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const ashLayerRef = useRef<HTMLCanvasElement | null>(null)
  const sizeRef = useRef({ w: 0, h: 0 })
  const rafRef = useRef(0)
  const lastFrameRef = useRef(0)
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null)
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
  const [revealPercent, setRevealPercent] = useState(() => {
    if (cleared) return 100
    if (!savedRecord) return 0
    const initialRatio = computeRevealRatio(savedRecord.coverage, GRID_COLS, GRID_ROWS)
    return Math.min(100, Math.round((initialRatio / AUTO_CLEAR_THRESHOLD) * 100))
  })

  useEffect(() => {
    clearedRef.current = cleared
  }, [cleared])

  const paintVolcanicCrust = useCallback(
    (w: number, h: number) => {
      const off = ashLayerRef.current ?? document.createElement('canvas')
      ashLayerRef.current = off
      off.width = Math.max(1, Math.round(w))
      off.height = Math.max(1, Math.round(h))
      const ctx = off.getContext('2d')
      if (!ctx) return

      const seed = hashStringToSeed(cardId)
      const rng = createSeededRng(seed)
      rngRef.current = rng
      const budget = resolveAshQualityBudget(
        typeof window !== 'undefined' ? window.innerWidth : 1280,
        typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
      )

      // Midnight Forest + Charcoal volcanic ash crust
      const baseGrad = ctx.createLinearGradient(0, 0, w, h)
      baseGrad.addColorStop(0, '#09150E')
      baseGrad.addColorStop(0.5, '#121512')
      baseGrad.addColorStop(1, '#08110B')
      ctx.fillStyle = baseGrad
      ctx.fillRect(0, 0, w, h)

      // Fine matte volcanic ash grain clusters
      const grains = Math.min(950, Math.round(budget.ashGrainCount * 0.42))
      for (let i = 0; i < grains; i++) {
        const x = rng() * w
        const y = rng() * h
        const r = 0.7 + rng() * 2.2
        const lum = 14 + Math.floor(rng() * 28)
        ctx.fillStyle = `rgba(${lum}, ${lum + 3}, ${lum - 2}, ${(0.28 + rng() * 0.42).toFixed(2)})`
        ctx.fillRect(x, y, r, r * (0.7 + rng() * 0.7))
      }

      // Subtle charred-feather veins & faint antique-gold fissures
      const veins = generateFeatherVeins(w, h, seed, Math.min(3, budget.featherCount))
      for (const vein of veins) {
        ctx.lineWidth = vein.width
        ctx.strokeStyle = `rgba(34, 42, 34, ${(vein.alpha * 1.4).toFixed(2)})`
        ctx.beginPath()
        ctx.moveTo(vein.x1, vein.y1)
        ctx.quadraticCurveTo(vein.cx, vein.cy, vein.x2, vein.y2)
        ctx.stroke()
      }

      fissuresRef.current = generateFissureNetwork(w, h, seed, Math.min(5, budget.fissureRoots))
      ctx.strokeStyle = 'rgba(169, 135, 67, 0.16)'
      ctx.lineWidth = 0.9
      for (const seg of fissuresRef.current) {
        ctx.beginPath()
        ctx.moveTo(seg.x1, seg.y1)
        ctx.lineTo(seg.x2, seg.y2)
        ctx.stroke()
      }

      // Subtle invitation etched into the ash surface
      ctx.fillStyle = 'rgba(211, 186, 122, 0.78)'
      ctx.font = '500 10px "IBM Plex Mono", monospace'
      ctx.textAlign = 'center'
      ctx.fillText(category, w * 0.5, h * 0.42)

      ctx.fillStyle = 'rgba(233, 225, 204, 0.92)'
      ctx.font = '600 17px "Cormorant Garamond", Georgia, serif'
      ctx.fillText('Sweep Ashes to Reveal', w * 0.5, h * 0.54)

      ctx.fillStyle = 'rgba(169, 135, 67, 0.70)'
      ctx.font = '500 9px "IBM Plex Mono", monospace'
      ctx.fillText('ASHES OF REBIRTH · PHOENIX', w * 0.5, h * 0.65)

      // Replay any persisted partial carve stamps when remounting during reverse scroll
      const persisted = ASH_PROGRESS_STORE.get(cardId)
      if (persisted && persisted.stamps.length > 0) {
        ctx.save()
        ctx.globalCompositeOperation = 'destination-out'
        for (const [nx, ny, nr] of persisted.stamps) {
          const sx = nx * w
          const sy = ny * h
          const sr = Math.max(8, nr * w)
          const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr)
          g.addColorStop(0, 'rgba(0,0,0,0.95)')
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
    [cardId, category]
  )

  const renderCanvasFrame = useCallback(() => {
    const canvas = canvasRef.current
    const ashLayer = ashLayerRef.current
    if (!canvas || !ashLayer) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { w, h } = sizeRef.current
    ctx.clearRect(0, 0, w, h)

    if (!clearedRef.current) {
      ctx.drawImage(ashLayer, 0, 0, w, h)

      // Subtle glowing ember fissures near cursor heat nodes
      const heatNodes = heatNodesRef.current
      if (heatNodes.length > 0) {
        for (const seg of fissuresRef.current) {
          const heat = computeFissureHeat(seg, heatNodes)
          if (heat <= 0.04) continue
          ctx.strokeStyle = `rgba(211, 186, 122, ${(heat * 0.62).toFixed(3)})`
          ctx.lineWidth = 1.15 + heat * 1.1
          ctx.beginPath()
          ctx.moveTo(seg.x1, seg.y1)
          ctx.lineTo(seg.x2, seg.y2)
          ctx.stroke()
        }
      }
    }

    // Active disturbed ash shards & rising ember pinpoints
    for (const p of particlesRef.current) {
      const lifeRatio = 1 - p.age / Math.max(p.life, 0.01)
      if (lifeRatio <= 0.01) continue
      const alpha = lifeRatio * p.alpha
      if (p.kind === 'ember') {
        ctx.save()
        ctx.globalAlpha = Math.min(1, alpha * 1.1)
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * 0.9, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      } else {
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rotation)
        ctx.globalAlpha = alpha
        ctx.fillStyle = p.emberFlash > 0.25 ? '#A98743' : p.color
        ctx.fillRect(-p.size * 0.65, -p.size * 0.45, p.size * 1.3, p.size * 0.9)
        ctx.restore()
      }
    }
  }, [])

  const startLoop = useCallback(() => {
    if (rafRef.current) return
    lastFrameRef.current = performance.now()

    const step = (now: number) => {
      const dt = Math.min((now - lastFrameRef.current) * 0.001, 0.05)
      lastFrameRef.current = now

      const res = stepSimulation(particlesRef.current, heatNodesRef.current, dt)
      particlesRef.current = res.particles
      heatNodesRef.current = res.heatNodes
      renderCanvasFrame()

      if (!res.isIdle) {
        rafRef.current = window.requestAnimationFrame(step)
      } else {
        rafRef.current = 0
      }
    }
    rafRef.current = window.requestAnimationFrame(step)
  }, [renderCanvasFrame])

  const disturbAt = useCallback(
    (x: number, y: number, dirX: number, dirY: number, speed: number, brushScale = 1.0) => {
      if (clearedRef.current) return
      const ashLayer = ashLayerRef.current
      if (!ashLayer) return
      const actx = ashLayer.getContext('2d')
      if (!actx) return

      const { w, h } = sizeRef.current
      if (w < 1 || h < 1) return
      const budget = resolveAshQualityBudget(window.innerWidth, false)
      const radius = (isTouchDeviceRef.current ? 32 : 26) * brushScale

      // Carve organic non-circular ash dispersion lobes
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
        (radius * 0.95) / w,
        (radius * 0.95) / h,
        0.82
      )

      // Persist partial progress & carve stamp so scrolling away and back retains revealed ash openings
      let saved = ASH_PROGRESS_STORE.get(cardId)
      if (!saved) {
        saved = { coverage: coverageRef.current, stamps: [] }
        ASH_PROGRESS_STORE.set(cardId, saved)
      }
      if (saved.stamps.length < 180) {
        saved.stamps.push([x / w, y / h, (radius * 1.15) / w])
      }

      const ratio = computeRevealRatio(coverageRef.current, GRID_COLS, GRID_ROWS)
      setRevealPercent(Math.min(100, Math.round((ratio / AUTO_CLEAR_THRESHOLD) * 100)))

      const spawned = spawnDisturbedParticles({
        x,
        y,
        dirX,
        dirY,
        speed,
        radius,
        count: Math.max(4, Math.round(9 * budget.spawnMultiplier)),
        maxParticles: Math.min(130, budget.maxParticles),
        currentCount: particlesRef.current.length,
        rng: rngRef.current,
      })
      for (const p of spawned) particlesRef.current.push(p)

      heatNodesRef.current.push({
        x,
        y,
        radius: radius * 1.9,
        intensity: 0.95,
        age: 0,
        maxAge: 0.72,
      })
      if (heatNodesRef.current.length > 10) heatNodesRef.current.shift()

      if (ratio >= AUTO_CLEAR_THRESHOLD) {
        clearedRef.current = true
        setRevealPercent(100)
        onClearedChange(true)
      }

      startLoop()
    },
    [cardId, onClearedChange, startLoop]
  )

  useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) return

    const syncSize = () => {
      const rect = host.getBoundingClientRect()
      const w = Math.max(180, Math.round(rect.width))
      const h = Math.max(140, Math.round(rect.height))
      if (sizeRef.current.w === w && sizeRef.current.h === h) return
      sizeRef.current = { w, h }
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      const ctx = canvas.getContext('2d')
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
      paintVolcanicCrust(w, h)
      renderCanvasFrame()
    }

    syncSize()
    const ro = new ResizeObserver(syncSize)
    ro.observe(host)
    return () => {
      ro.disconnect()
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current)
    }
  }, [paintVolcanicCrust, renderCanvasFrame])

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (clearedRef.current) return
    isTouchDeviceRef.current = e.pointerType === 'touch'
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const prev = lastPointerRef.current
    if (!prev) {
      lastPointerRef.current = { x, y }
      disturbAt(x, y, 0.7, -0.7, 16)
      return
    }
    const pts = interpolateStrokePoints(prev.x, prev.y, x, y, 12, 8)
    for (const pt of pts) {
      disturbAt(pt.x, pt.y, pt.dirX, pt.dirY, pt.speed)
    }
    lastPointerRef.current = { x, y }
  }

  const handleTapSweep = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (clearedRef.current) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    // Generous organic burst sweep on click/tap (ideal for touch & quick exploration)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2
      disturbAt(
        x + Math.cos(a) * 18,
        y + Math.sin(a) * 14,
        Math.cos(a),
        Math.sin(a),
        32,
        1.35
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
        }}
        className="block w-full h-full cursor-crosshair touch-pan-y"
        aria-label={`Interactive volcanic ash surface concealing ${performerName}. Move cursor or tap to scatter ashes and reveal.`}
      />
    </div>
  )
}

function SpatialCardBody({
  card,
  ashActive,
  cleared,
  onToggleCleared,
  onNavigate,
}: {
  card: SpatialFestivalCard
  ashActive: boolean
  cleared: boolean
  onToggleCleared: (next: boolean) => void
  onNavigate: (targetId: string) => void
}) {
  return (
    <article
      className="relative w-[300px] sm:w-[336px] overflow-hidden rounded-[3px] border border-[#A98743]/55 bg-[#06150B]/95 text-[#E9E1CC] shadow-[0_24px_60px_rgba(0,0,0,0.68)]"
      data-spatial-card-id={card.id}
      data-ash-revealed={card.hasAshReveal ? String(cleared) : 'na'}
    >
      {/* Top Antique Gold hairline accent */}
      <div
        className="h-[2px] w-full"
        style={{
          background:
            'linear-gradient(90deg, rgba(145,75,44,0.25), rgba(169,135,67,0.92), rgba(211,186,122,0.5))',
        }}
        aria-hidden="true"
      />

      {/* Media / Performer Portrait Strip (real local festival photos only) */}
      {card.hasLocalPhoto && card.photoUrl && (
        <div className="relative h-36 sm:h-40 w-full overflow-hidden bg-[#07351A]/40">
          <img
            src={card.photoUrl}
            alt={`${card.title} — ${card.subtitle}`}
            loading="lazy"
            className="w-full h-full object-cover object-top"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(6,21,11,0.12) 0%, rgba(6,21,11,0.45) 65%, rgba(6,21,11,0.96) 100%)',
            }}
            aria-hidden="true"
          />
          <span className="absolute top-2.5 left-3 font-mono-meta text-[10px] tracking-[0.16em] uppercase px-2 py-0.5 bg-[#06150B]/90 border border-[#A98743]/55 text-[#D3BA7A]">
            {card.statusBadge}
          </span>
        </div>
      )}

      {/* Top-right Reveal / Restore Ash toggle (never overlaps centered volcanic-ash prompt) */}
      {card.hasAshReveal && (
        <button
          type="button"
          onClick={() => onToggleCleared(!cleared)}
          className="absolute top-2.5 right-3 z-30 inline-flex items-center gap-1 rounded-[2px] font-mono-meta text-[10px] tracking-[0.12em] uppercase text-[#D3BA7A] hover:text-[#E9E1CC] border border-[#A98743]/55 px-2.5 py-1 bg-[#06150B]/95 cursor-pointer transition-colors"
          aria-label={cleared ? `Restore ash over ${card.title}` : `Reveal ${card.title}`}
        >
          {cleared ? (
            <>
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Ash</span>
            </>
          ) : (
            <>
              <Eye className="w-2.5 h-2.5" />
              <span>Reveal</span>
            </>
          )}
        </button>
      )}

      {/* Card Editorial Content */}
      <div className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="font-mono-meta text-[10px] tracking-[0.18em] uppercase text-[#A98743]">
            {card.category}
          </span>
        </div>

        <h3 className="font-display text-2xl sm:text-[1.65rem] font-semibold leading-tight text-[#E9E1CC]">
          {card.title}
        </h3>
        <p className="mt-1 text-xs font-medium text-[#D3BA7A]">{card.subtitle}</p>

        <div className="mt-3 pt-2.5 border-t border-[#A98743]/28">
          <p className="font-mono-meta text-[10px] tracking-[0.12em] uppercase text-[#A98743] flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 shrink-0 text-[#D3BA7A]" />
            <span className="truncate">{card.scheduleLabel}</span>
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#E9E1CC]/80 line-clamp-2">
            {card.details}
          </p>
        </div>

        <div className="mt-3.5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate(card.actionTargetId)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D3BA7A] hover:text-[#E9E1CC] cursor-pointer transition-colors"
          >
            <span>{card.actionLabel}</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#A98743]" />
          </button>
        </div>
      </div>

      {/* Lightweight static volcanic-ash veil for approaching performer cards before interactive canvas mounts */}
      {card.hasAshReveal && !cleared && !ashActive && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-20 flex flex-col items-center justify-center px-5 text-center pointer-events-none"
          style={{
            background:
              'linear-gradient(145deg, #09150E 0%, #121512 52%, #08110B 100%)',
          }}
        >
          <span className="font-mono-meta text-[10px] tracking-[0.18em] uppercase text-[#D3BA7A]/75">
            {card.category}
          </span>
          <span className="mt-1.5 font-display text-lg font-semibold text-[#E9E1CC]/88">
            Sweep Ashes to Reveal
          </span>
          <span className="mt-1.5 font-mono-meta text-[9px] tracking-[0.18em] uppercase text-[#A98743]/65">
            ASHES OF REBIRTH · PHOENIX
          </span>
        </div>
      )}

      {/* Ashfall Volcanic Ash Overlay (mounted only for active foreground performer cards) */}
      {card.hasAshReveal && ashActive && !cleared && (
        <SpatialAshOverlay
          cardId={card.id}
          performerName={card.title}
          category={card.category}
          cleared={cleared}
          onClearedChange={onToggleCleared}
        />
      )}
    </article>
  )
}

export const SpatialFestivalCards = forwardRef<SpatialCardsHandle, SpatialFestivalCardsProps>(
  function SpatialFestivalCards({ onNavigate, mode = 'spatial-3d' }, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null)
    const nodeRefs = useRef<Record<string, HTMLDivElement | null>>({})
    const activeAshKeyRef = useRef<string>('')
    const [activeAshIds, setActiveAshIds] = useState<Record<string, boolean>>({})
    const [clearedIds, setClearedIds] = useState<Record<string, boolean>>({})

    const handleToggleCleared = useCallback((cardId: string, next: boolean) => {
      if (!next) {
        ASH_PROGRESS_STORE.delete(cardId)
      }
      setClearedIds((prev) => (prev[cardId] === next ? prev : { ...prev, [cardId]: next }))
    }, [])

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

          // Only sync React state when the active Ashfall subset changes (<= 6 times across entire journey!)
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

    // Mobile & Reduced-Motion Simplified Vertical Sequence (legible, touch-friendly, zero horizontal overflow)
    if (mode === 'mobile-stack') {
      return (
        <div
          className="relative z-20 mx-auto max-w-md px-4 py-8 flex flex-col gap-5"
          aria-label="Festival highlights and performer showcase"
        >
          {SPATIAL_FESTIVAL_CARDS.map((card) => (
            <div key={card.id} className="w-full flex justify-center">
              <SpatialCardBody
                card={card}
                ashActive={card.hasAshReveal}
                cleared={Boolean(clearedIds[card.id])}
                onToggleCleared={(next) => handleToggleCleared(card.id, next)}
                onNavigate={onNavigate}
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
        aria-label="Floating 3D Festival Universe"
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
            <SpatialCardBody
              card={card}
              ashActive={Boolean(activeAshIds[card.id])}
              cleared={Boolean(clearedIds[card.id])}
              onToggleCleared={(next) => handleToggleCleared(card.id, next)}
              onNavigate={onNavigate}
            />
          </div>
        ))}
      </div>
    )
  }
)
