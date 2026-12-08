import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import {
  SPATIAL_FESTIVAL_CARDS,
  type ProjectedSpatialCard,
  type SpatialFestivalCard,
} from '../engine/CinematicFlightTimeline'
import type { CrystalRevealStroke } from '../engine/AshboundEmberRelics'
import { soundEngine } from '../engine/SoundEngine'
import {
  buildOrganicStampLobes,
  computeCentralTextRevealRatio,
  computeFissureHeat,
  computeRevealRatio,
  createCoverageGrid,
  createSeededRng,
  generateFissureNetwork,
  hashStringToSeed,
  interpolateStrokePoints,
  isUvInsideCrystalSilhouette,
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
  onRelicReveal?: (cardId: string, ratio: number, stroke?: CrystalRevealStroke) => void
  /** Compact static vertical deck mode for prefers-reduced-motion */
  mode?: 'spatial-3d' | 'mobile-stack'
}

const GRID_COLS = 12
const GRID_ROWS = 14
const OVERALL_CLEAR_THRESHOLD = 0.28
const CENTRAL_TEXT_CLEAR_THRESHOLD = 0.38

interface AmberPulseRing {
  x: number
  y: number
  radius: number
  maxRadius: number
  age: number
  maxAge: number
}

interface SavedCrystalRevealRecord {
  coverage: Float32Array
  cleared: boolean
  /** Normalized rub stamps [u, v, radiusNorm] so partial and completed reveals persist */
  stamps: Array<[number, number, number]>
}

const CRYSTAL_REVEAL_STORE = new Map<string, SavedCrystalRevealRecord>()

// ============================================================================
// 6 NATURAL MINERAL FACET PROFILES MATCHING /assets/crystal.glb SILHOUETTE
// Used for subtle front-facet champagne-gold glass refraction over interior text
// ============================================================================

interface CrystalPrismProfile {
  clipPath: string
  outline: string
  facets: string[]
  veins: string[]
}

const CRYSTAL_PRISM_PROFILES: readonly CrystalPrismProfile[] = [
  {
    clipPath: 'polygon(50% 2%, 88% 18%, 93% 82%, 52% 98%, 10% 84%, 12% 19%)',
    outline: '110,8 194,68 205,312 114,372 22,319 26,72',
    facets: [
      'M110,8 L112,82 L194,68',
      'M110,8 L58,84 L26,72',
      'M112,82 L114,318',
      'M58,84 L60,308 L22,319',
      'M114,318 L114,372',
      'M114,318 L205,312',
    ],
    veins: ['M58,118 L92,166 L110,196', 'M164,144 L134,186 L112,216'],
  },
  {
    clipPath: 'polygon(52% 2%, 90% 19%, 91% 85%, 48% 98%, 9% 83%, 11% 17%)',
    outline: '114,8 198,72 200,323 106,372 20,315 24,65',
    facets: [
      'M114,8 L110,78 L24,65',
      'M114,8 L164,86 L198,72',
      'M110,78 L106,322',
      'M164,86 L158,312 L200,323',
      'M106,322 L106,372',
      'M106,322 L20,315',
    ],
    veins: ['M156,110 L128,168 L112,198', 'M54,154 L88,196 L106,228'],
  },
  {
    clipPath: 'polygon(49% 2%, 89% 18%, 94% 82%, 53% 98%, 9% 85%, 10% 20%)',
    outline: '108,8 196,68 207,312 117,372 20,323 22,76',
    facets: [
      'M108,8 L106,86 L196,68',
      'M108,8 L56,88 L22,76',
      'M106,86 L112,324',
      'M56,88 L58,312 L20,323',
      'M112,324 L117,372',
    ],
    veins: ['M62,108 L94,160 L108,198', 'M168,136 L136,188 L114,224'],
  },
  {
    clipPath: 'polygon(51% 2%, 91% 17%, 90% 85%, 47% 98%, 8% 84%, 11% 18%)',
    outline: '112,8 200,65 198,323 103,372 18,319 24,68',
    facets: [
      'M112,8 L112,80 L24,68',
      'M112,8 L166,84 L200,65',
      'M112,80 L108,320',
      'M166,84 L162,310 L198,323',
      'M108,320 L103,372',
    ],
    veins: ['M160,122 L130,174 L112,202', 'M50,148 L84,198 L108,226'],
  },
  {
    clipPath: 'polygon(48% 2%, 90% 17%, 92% 84%, 54% 98%, 10% 85%, 10% 19%)',
    outline: '106,8 198,65 202,319 119,372 22,323 22,72',
    facets: [
      'M106,8 L108,82 L198,65',
      'M106,8 L54,82 L22,72',
      'M108,82 L114,322',
      'M54,82 L58,310 L22,323',
      'M114,322 L119,372',
    ],
    veins: ['M58,116 L90,166 L108,198', 'M162,140 L132,190 L112,222'],
  },
  {
    clipPath: 'polygon(51% 2%, 89% 18%, 92% 85%, 49% 98%, 9% 84%, 11% 17%)',
    outline: '112,8 196,68 202,323 108,372 20,319 24,65',
    facets: [
      'M112,8 L110,80 L24,65',
      'M112,8 L162,84 L196,68',
      'M110,80 L108,322',
      'M162,84 L156,310 L202,323',
      'M108,322 L108,372',
    ],
    veins: ['M154,114 L126,172 L110,202', 'M52,150 L84,198 L106,226'],
  },
]

function wrapArtistLines(
  ctx: CanvasRenderingContext2D,
  title: string,
  maxWidth: number
): string[] {
  const words = title.trim().split(/\s+/)
  if (words.length <= 1) return [title]
  const lines: string[] = []
  let current = words[0]
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = words[i]
    }
  }
  lines.push(current)
  return lines
}

/**
 * Renders the suspended interior performer inscription onto an offscreen canvas:
 * - Centered Artist Name in Cinzel (#E8C98D Champagne Gold + subtle #FFF0D6 warm-white top highlight
 *   + controlled warm amber emissive glow).
 * - Performance Date (DAY 01 / DAY 02 / DAY 03) directly underneath in smaller Cinzel typography.
 */
function paintSuspendedInteriorInscription(
  canvas: HTMLCanvasElement,
  w: number,
  h: number,
  artistName: string,
  scheduleDay: string
): void {
  canvas.width = Math.max(1, Math.round(w))
  canvas.height = Math.max(1, Math.round(h))
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.clearRect(0, 0, w, h)

  const cx = w * 0.5
  const cy = h * 0.49

  // Subtle internal warm amber core radiance surrounding the suspended engraving
  const coreGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, w * 0.44)
  coreGrad.addColorStop(0, 'rgba(242, 163, 58, 0.24)')
  coreGrad.addColorStop(0.48, 'rgba(217, 92, 24, 0.12)')
  coreGrad.addColorStop(0.82, 'rgba(169, 67, 18, 0.04)')
  coreGrad.addColorStop(1, 'rgba(8, 6, 4, 0)')
  ctx.fillStyle = coreGrad
  ctx.fillRect(0, 0, w, h)

  // Calibrate Cormorant Garamond font size to fit cleanly inside the central crystal volume
  const maxTextWidth = w * 0.68
  const baseFontPx = artistName.length > 14 ? Math.round(w * 0.095) : Math.round(w * 0.112)
  const fontPx = Math.max(18, Math.min(26, baseFontPx))
  ctx.font = `600 ${fontPx}px "Cormorant Garamond", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const lines = wrapArtistLines(ctx, artistName, maxTextWidth)
  const lineHeight = fontPx * 1.24
  const totalTitleH = lines.length * lineHeight
  const blockStartY = cy - totalTitleH * 0.5 - 10

  // Delicate upper & lower internal gold filament hairlines framing the suspended engraving
  const ruleHalfW = Math.min(w * 0.28, 56)
  const topRuleY = blockStartY - 14
  const bottomRuleY = blockStartY + totalTitleH + 28

  const ruleGrad = ctx.createLinearGradient(cx - ruleHalfW, 0, cx + ruleHalfW, 0)
  ruleGrad.addColorStop(0, 'rgba(232, 201, 141, 0)')
  ruleGrad.addColorStop(0.5, 'rgba(232, 201, 141, 0.62)')
  ruleGrad.addColorStop(1, 'rgba(232, 201, 141, 0)')
  ctx.strokeStyle = ruleGrad
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cx - ruleHalfW, topRuleY)
  ctx.lineTo(cx + ruleHalfW, topRuleY)
  ctx.moveTo(cx - ruleHalfW, bottomRuleY)
  ctx.lineTo(cx + ruleHalfW, bottomRuleY)
  ctx.stroke()

  // Render Artist Name lines suspended inside the crystal volume
  for (let i = 0; i < lines.length; i++) {
    const ly = blockStartY + (i + 0.5) * lineHeight

    // 1. Deep obsidian readability halo + controlled warm amber emissive aura
    ctx.save()
    ctx.font = `600 ${fontPx}px "Cormorant Garamond", Georgia, serif`
    ctx.shadowColor = 'rgba(8, 6, 4, 0.94)'
    ctx.shadowBlur = 10
    ctx.fillStyle = 'rgba(217, 92, 24, 0.55)'
    ctx.fillText(lines[i], cx, ly + 0.5)
    ctx.restore()

    // 2. Controlled warm amber inner glow
    ctx.save()
    ctx.font = `600 ${fontPx}px "Cormorant Garamond", Georgia, serif`
    ctx.shadowColor = 'rgba(242, 163, 58, 0.65)'
    ctx.shadowBlur = 12
    const goldGrad = ctx.createLinearGradient(0, ly - fontPx * 0.55, 0, ly + fontPx * 0.55)
    goldGrad.addColorStop(0, '#FFF0D6') // Subtle warm-white top highlight
    goldGrad.addColorStop(0.38, '#E8C98D') // Primary Champagne Gold
    goldGrad.addColorStop(1, '#F2A33A') // Warm Amber lower refraction
    ctx.fillStyle = goldGrad
    ctx.fillText(lines[i], cx, ly)
    ctx.restore()
  }

  // Render Performance Date (DAY 01 / DAY 02 / DAY 03) directly underneath in restrained IBM Plex Mono
  const dayFontPx = Math.max(10, Math.min(12, Math.round(fontPx * 0.48)))
  const dayY = blockStartY + totalTitleH + 13
  ctx.save()
  ctx.font = `500 ${dayFontPx}px "IBM Plex Mono", ui-monospace, monospace`
  ctx.shadowColor = 'rgba(8, 6, 4, 0.95)'
  ctx.shadowBlur = 8
  const dayGrad = ctx.createLinearGradient(0, dayY - dayFontPx * 0.5, 0, dayY + dayFontPx * 0.5)
  dayGrad.addColorStop(0, '#FFF0D6')
  dayGrad.addColorStop(0.55, '#E8C98D')
  dayGrad.addColorStop(1, '#D8C5A5')
  ctx.fillStyle = dayGrad
  // Add subtle letter spacing for royal editorial balance
  const spacedDay = scheduleDay.trim().split('').join('\u200A')
  ctx.fillText(spacedDay, cx, dayY)
  ctx.restore()
}

/**
 * Interactive Rub-to-Reveal & Suspended Interior Inscription Canvas.
 *
 * - Initial State (revealPercent === 0): 100% transparent canvas (0 text pixels, 0 buttons, 0 labels),
 *   so the 3D `/assets/crystal.glb` is completely opaque, shiny smoky amber glass concealing the name.
 * - While Rubbing: The visitor's cursor/finger path stamps `maskCanvas` and updates the 3D crystal's
 *   `uRevealMask`. The exact same `maskCanvas` masks `inscriptionCanvas` via `destination-in`, so the
 *   suspended artist name and performance date emerge progressively from INSIDE the crystal volume!
 * - Front-facet champagne-gold refraction lines are composited over the revealed letters so the text
 *   visibly sits inside the 3D crystal volume rather than pasted on top.
 */
function CrystalSuspendedInteriorCanvas({
  card,
  interactive,
  showFallbackPrism,
  onRelicReveal,
}: {
  card: SpatialFestivalCard
  interactive: boolean
  showFallbackPrism?: boolean
  onRelicReveal?: (cardId: string, ratio: number, stroke?: CrystalRevealStroke) => void
}) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const inscriptionCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null)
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
  const rngRef = useRef<() => number>(() => 0.5)

  const savedRecord = CRYSTAL_REVEAL_STORE.get(card.id)
  const initialCleared = Boolean(savedRecord?.cleared)
  const initialRevealRatio = initialCleared
    ? 1
    : savedRecord
      ? Math.min(
          1,
          Math.max(
            computeRevealRatio(savedRecord.coverage, GRID_COLS, GRID_ROWS) /
              OVERALL_CLEAR_THRESHOLD,
            computeCentralTextRevealRatio(savedRecord.coverage, GRID_COLS, GRID_ROWS) /
              CENTRAL_TEXT_CLEAR_THRESHOLD
          )
        )
      : 0

  const coverageRef = useRef<Float32Array>(
    savedRecord ? savedRecord.coverage : createCoverageGrid(GRID_COLS, GRID_ROWS)
  )
  const clearedRef = useRef<boolean>(initialCleared)
  const revealRatioRef = useRef<number>(initialRevealRatio)

  const [revealPercent, setRevealPercent] = useState<number>(() =>
    Math.round(initialRevealRatio * 100)
  )
  const [isCleared, setIsCleared] = useState<boolean>(initialCleared)

  const shape = CRYSTAL_PRISM_PROFILES[card.crystalVariant % CRYSTAL_PRISM_PROFILES.length]

  const initializeOffscreenLayers = useCallback(
    (w: number, h: number) => {
      const seed = hashStringToSeed(card.id)
      rngRef.current = createSeededRng(seed)
      const budget = resolveAshQualityBudget(
        typeof window !== 'undefined' ? window.innerWidth : 1280,
        typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
      )
      fissuresRef.current = generateFissureNetwork(w, h, seed, Math.min(7, budget.fissureRoots))

      // 1. Suspended Interior Inscription Layer (Artist Name + Performance Date)
      const insc = inscriptionCanvasRef.current ?? document.createElement('canvas')
      inscriptionCanvasRef.current = insc
      paintSuspendedInteriorInscription(insc, w, h, card.title, card.scheduleLabel)

      // 2. Dynamic Rub-to-Reveal Mask Layer (0 alpha initially -> 1 alpha along cursor rub trajectory)
      const mask = maskCanvasRef.current ?? document.createElement('canvas')
      maskCanvasRef.current = mask
      mask.width = Math.max(1, Math.round(w))
      mask.height = Math.max(1, Math.round(h))
      const mctx = mask.getContext('2d')
      if (mctx) {
        mctx.clearRect(0, 0, w, h)
        const persisted = CRYSTAL_REVEAL_STORE.get(card.id)
        if (persisted?.cleared || clearedRef.current) {
          const g = mctx.createRadialGradient(
            w * 0.5,
            h * 0.5,
            8,
            w * 0.5,
            h * 0.5,
            Math.max(w, h) * 0.55
          )
          g.addColorStop(0, 'rgba(255, 255, 255, 1)')
          g.addColorStop(0.82, 'rgba(255, 255, 255, 0.98)')
          g.addColorStop(1, 'rgba(255, 255, 255, 0)')
          mctx.fillStyle = g
          mctx.fillRect(0, 0, w, h)
        } else if (persisted && persisted.stamps.length > 0) {
          for (const [nu, nv, nr] of persisted.stamps) {
            const sx = nu * w
            const sy = nv * h
            const sr = Math.max(14, nr * w)
            const g = mctx.createRadialGradient(sx, sy, 0, sx, sy, sr)
            g.addColorStop(0, 'rgba(255, 255, 255, 0.96)')
            g.addColorStop(0.62, 'rgba(255, 255, 255, 0.68)')
            g.addColorStop(1, 'rgba(255, 255, 255, 0)')
            mctx.fillStyle = g
            mctx.beginPath()
            mctx.arc(sx, sy, sr, 0, Math.PI * 2)
            mctx.fill()
          }
        }
      }

      // 3. Scratch compositing canvas for pixel-accurate `destination-in` masking
      const work = workCanvasRef.current ?? document.createElement('canvas')
      workCanvasRef.current = work
      work.width = Math.max(1, Math.round(w))
      work.height = Math.max(1, Math.round(h))
    },
    [card.id, card.scheduleLabel, card.title]
  )

  const renderCanvasFrame = useCallback(() => {
    const canvas = canvasRef.current
    const mask = maskCanvasRef.current
    const insc = inscriptionCanvasRef.current
    const work = workCanvasRef.current
    if (!canvas || !mask || !insc || !work) return
    const ctx = canvas.getContext('2d')
    const wctx = work.getContext('2d')
    if (!ctx || !wctx) return

    const { w, h } = sizeRef.current
    if (w < 1 || h < 1) return

    ctx.clearRect(0, 0, w, h)

    const awaken = revealRatioRef.current
    const hasProgress = awaken > 0.005 || clearedRef.current

    // In reduced-motion 2D fallback stack (where 3D WebGL is hidden), draw the smoky amber crystal body
    if (showFallbackPrism) {
      const smokyGrad = ctx.createLinearGradient(0, 0, w, h)
      const baseAlpha = clearedRef.current ? 0.38 : 0.92 - awaken * 0.48
      smokyGrad.addColorStop(0, `rgba(42, 16, 6, ${baseAlpha.toFixed(2)})`)
      smokyGrad.addColorStop(0.48, `rgba(169, 67, 18, ${(baseAlpha * 0.88).toFixed(2)})`)
      smokyGrad.addColorStop(1, `rgba(21, 12, 7, ${baseAlpha.toFixed(2)})`)
      ctx.fillStyle = smokyGrad
      ctx.fillRect(0, 0, w, h)
    }

    // 1. Internal Golden Veins illuminating as the visitor rubs the crystal
    const heatNodes = heatNodesRef.current
    if (heatNodes.length > 0 || hasProgress) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      for (const seg of fissuresRef.current) {
        const heat = heatNodes.length > 0 ? computeFissureHeat(seg, heatNodes) : 0
        const veinStrength = clearedRef.current
          ? 0.28
          : Math.max(heat * 0.92, awaken * 0.42)
        if (veinStrength <= 0.03) continue
        ctx.strokeStyle = `rgba(255, 193, 90, ${Math.min(0.85, veinStrength).toFixed(3)})`
        ctx.lineWidth = 0.85 + veinStrength * 1.25
        ctx.beginPath()
        ctx.moveTo(seg.x1, seg.y1)
        ctx.lineTo(seg.x2, seg.y2)
        ctx.stroke()
      }
      ctx.restore()
    }

    // 2. Suspended Interior Performer Inscription masked by the exact Rub-to-Reveal mask!
    // Zero visible text in the initial state (awaken === 0); letters emerge stroke-by-stroke inside the crystal.
    if (hasProgress) {
      wctx.clearRect(0, 0, w, h)
      wctx.globalCompositeOperation = 'source-over'
      wctx.drawImage(insc, 0, 0, w, h)
      wctx.globalCompositeOperation = 'destination-in'
      wctx.drawImage(mask, 0, 0, w, h)

      ctx.save()
      ctx.drawImage(work, 0, 0, w, h)
      ctx.restore()

      // Subtle front-facet champagne-gold glass reflection passing OVER the interior letters
      // so the name visibly sits suspended INSIDE the 3D crystal volume behind the front mineral facets!
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const facetAlpha = Math.min(0.24, awaken * 0.24)
      const facetGrad = ctx.createLinearGradient(w * 0.18, h * 0.22, w * 0.82, h * 0.78)
      facetGrad.addColorStop(0, 'rgba(232, 201, 141, 0)')
      facetGrad.addColorStop(0.46, `rgba(232, 201, 141, ${(facetAlpha * 0.65).toFixed(3)})`)
      facetGrad.addColorStop(0.5, `rgba(255, 240, 214, ${facetAlpha.toFixed(3)})`)
      facetGrad.addColorStop(0.54, `rgba(242, 163, 58, ${(facetAlpha * 0.55).toFixed(3)})`)
      facetGrad.addColorStop(1, 'rgba(232, 201, 141, 0)')
      ctx.strokeStyle = facetGrad
      ctx.lineWidth = 1.15
      ctx.beginPath()
      ctx.moveTo(w * 0.5, h * 0.14)
      ctx.lineTo(w * 0.52, h * 0.86)
      ctx.moveTo(w * 0.24, h * 0.34)
      ctx.lineTo(w * 0.78, h * 0.64)
      ctx.stroke()
      ctx.restore()
    }

    // 3. Subtle Golden Light following the visitor's cursor while rubbing the crystal
    const cursor = hoverCursorRef.current
    if (cursor.active) {
      const g = ctx.createRadialGradient(cursor.x, cursor.y, 0, cursor.x, cursor.y, 58)
      g.addColorStop(0, 'rgba(255, 240, 214, 0.44)')
      g.addColorStop(0.34, 'rgba(255, 193, 90, 0.28)')
      g.addColorStop(0.7, 'rgba(242, 163, 58, 0.11)')
      g.addColorStop(1, 'rgba(217, 92, 24, 0)')
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(cursor.x, cursor.y, 58, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // 4. Expanding warm amber resonance ripples along active rub strokes
    if (pulseRingsRef.current.length > 0) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      for (const ring of pulseRingsRef.current) {
        const p = Math.min(1, ring.age / Math.max(ring.maxAge, 0.01))
        const alpha = (1 - p) * (1 - p) * 0.48
        if (alpha <= 0.01) continue
        const curR = ring.radius + (ring.maxRadius - ring.radius) * (1 - Math.pow(1 - p, 2.2))
        ctx.strokeStyle = `rgba(232, 201, 141, ${alpha.toFixed(3)})`
        ctx.lineWidth = 1.5 * (1 - p * 0.55)
        ctx.beginPath()
        ctx.arc(ring.x, ring.y, curR, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    }

    // 5. Fine amber particles dispersing naturally as the visitor rubs the crystal surface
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
        ctx.fillStyle = p.emberFlash > 0.25 ? '#F2A33A' : '#E8C98D'
        ctx.fillRect(-p.size * 0.55, -p.size * 0.35, p.size * 1.1, p.size * 0.7)
        ctx.restore()
      }
    }
  }, [showFallbackPrism])

  const startLoop = useCallback(() => {
    if (rafRef.current) return
    lastFrameRef.current = performance.now()

    const step = (now: number) => {
      const dt = Math.min((now - lastFrameRef.current) * 0.001, 0.05)
      lastFrameRef.current = now

      const res = stepSimulation(particlesRef.current, heatNodesRef.current, dt)
      particlesRef.current = res.particles
      heatNodesRef.current = res.heatNodes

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

  const spawnAmberPulse = useCallback((x: number, y: number, maxRadius = 96) => {
    const now = performance.now()
    if (now - lastPulseAtRef.current < 180) return
    lastPulseAtRef.current = now
    pulseRingsRef.current.push({
      x,
      y,
      radius: 8,
      maxRadius,
      age: 0,
      maxAge: 0.68,
    })
    if (pulseRingsRef.current.length > 5) pulseRingsRef.current.shift()
  }, [])

  const applyRubAt = useCallback(
    (x: number, y: number, dirX: number, dirY: number, speed: number, brushScale = 1.0) => {
      const { w, h } = sizeRef.current
      if (w < 1 || h < 1) return

      const u = x / w
      const v = y / h
      // Raycast/silhouette check: only clear when rubbing across the actual crystal mineral silhouette
      if (!isUvInsideCrystalSilhouette(u, v)) return

      const mask = maskCanvasRef.current
      if (!mask) return
      const mctx = mask.getContext('2d')
      if (!mctx) return

      const budget = resolveAshQualityBudget(window.innerWidth, false)
      const radius = (isTouchDeviceRef.current ? 38 : 32) * brushScale
      const radiusNorm = (radius * 1.05) / w

      if (!clearedRef.current) {
        const lobes = buildOrganicStampLobes(x, y, radius, dirX, dirY, rngRef.current)
        mctx.save()
        mctx.globalCompositeOperation = 'lighter'
        for (const lobe of lobes) {
          const maxR = Math.max(lobe.rx, lobe.ry, 1)
          const g = mctx.createRadialGradient(lobe.x, lobe.y, 0, lobe.x, lobe.y, maxR)
          const peakAlpha = Math.min(0.95, lobe.alpha * 0.92)
          g.addColorStop(0, `rgba(255,255,255,${peakAlpha.toFixed(2)})`)
          g.addColorStop(0.58, `rgba(255,255,255,${(peakAlpha * 0.65).toFixed(2)})`)
          g.addColorStop(1, 'rgba(255,255,255,0)')
          mctx.fillStyle = g
          mctx.beginPath()
          mctx.ellipse(lobe.x, lobe.y, lobe.rx, lobe.ry, lobe.rotation, 0, Math.PI * 2)
          mctx.fill()
        }
        mctx.restore()

        markCoverageCells(
          coverageRef.current,
          GRID_COLS,
          GRID_ROWS,
          u,
          v,
          (radius * 0.98) / w,
          (radius * 0.98) / h,
          0.88
        )

        let saved = CRYSTAL_REVEAL_STORE.get(card.id)
        if (!saved) {
          saved = { coverage: coverageRef.current, cleared: false, stamps: [] }
          CRYSTAL_REVEAL_STORE.set(card.id, saved)
        }
        if (saved.stamps.length < 220) {
          saved.stamps.push([u, v, radiusNorm])
        }

        const overallRatio = computeRevealRatio(coverageRef.current, GRID_COLS, GRID_ROWS)
        const centralRatio = computeCentralTextRevealRatio(
          coverageRef.current,
          GRID_COLS,
          GRID_ROWS
        )
        const normalized = Math.min(
          1,
          Math.max(
            overallRatio / OVERALL_CLEAR_THRESHOLD,
            centralRatio / CENTRAL_TEXT_CLEAR_THRESHOLD
          )
        )

        revealRatioRef.current = normalized
        const nextPct = Math.round(normalized * 100)
        setRevealPercent(nextPct)

        // Throttled crystal rub glass resonance + golden shimmer audio feedback
        soundEngine.playCrystalRub(normalized, speed)

        if (
          centralRatio >= CENTRAL_TEXT_CLEAR_THRESHOLD ||
          overallRatio >= OVERALL_CLEAR_THRESHOLD
        ) {
          clearedRef.current = true
          saved.cleared = true
          revealRatioRef.current = 1
          setRevealPercent(100)
          setIsCleared(true)

          // Complete the central window mask smoothly so the entire artist name & date are crisp
          const cg = mctx.createRadialGradient(
            w * 0.5,
            h * 0.5,
            8,
            w * 0.5,
            h * 0.5,
            Math.max(w, h) * 0.55
          )
          cg.addColorStop(0, 'rgba(255, 255, 255, 1)')
          cg.addColorStop(0.82, 'rgba(255, 255, 255, 0.98)')
          cg.addColorStop(1, 'rgba(255, 255, 255, 0)')
          mctx.save()
          mctx.globalCompositeOperation = 'lighter'
          mctx.fillStyle = cg
          mctx.fillRect(0, 0, w, h)
          mctx.restore()

          soundEngine.playCrystalRevealComplete()
          onRelicReveal?.(card.id, 1, { u, v, radius: radiusNorm, cleared: true })
        } else {
          onRelicReveal?.(card.id, normalized, { u, v, radius: radiusNorm, cleared: false })
        }
      } else {
        onRelicReveal?.(card.id, 1, { u, v, radius: radiusNorm, cleared: true })
      }

      spawnAmberPulse(x, y, 88 + revealRatioRef.current * 42)

      const spawned = spawnDisturbedParticles({
        x,
        y,
        dirX,
        dirY,
        speed,
        radius,
        count: Math.max(3, Math.round(7 * budget.spawnMultiplier)),
        maxParticles: Math.min(96, budget.maxParticles),
        currentCount: particlesRef.current.length,
        rng: rngRef.current,
      })
      for (const p of spawned) particlesRef.current.push(p)

      heatNodesRef.current.push({
        x,
        y,
        radius: radius * 1.9,
        intensity: 1.0,
        age: 0,
        maxAge: 0.75,
      })
      if (heatNodesRef.current.length > 8) heatNodesRef.current.shift()

      startLoop()
    },
    [card.id, onRelicReveal, spawnAmberPulse, startLoop]
  )

  useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) return

    const syncSize = () => {
      const rect = host.getBoundingClientRect()
      const w = Math.max(140, Math.round(rect.width))
      const h = Math.max(220, Math.round(rect.height))
      if (sizeRef.current.w === w && sizeRef.current.h === h) return
      sizeRef.current = { w, h }
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      const ctx = canvas.getContext('2d')
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
      initializeOffscreenLayers(w, h)
      renderCanvasFrame()
    }

    syncSize()
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        const { w, h } = sizeRef.current
        if (w > 0 && h > 0 && inscriptionCanvasRef.current) {
          paintSuspendedInteriorInscription(
            inscriptionCanvasRef.current,
            w,
            h,
            card.title,
            card.scheduleLabel
          )
          renderCanvasFrame()
        }
      })
    }

    const ro = new ResizeObserver(syncSize)
    ro.observe(host)
    return () => {
      ro.disconnect()
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current)
    }
  }, [card.scheduleLabel, card.title, initializeOffscreenLayers, renderCanvasFrame])

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive) return
    isTouchDeviceRef.current = e.pointerType === 'touch'
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    hoverCursorRef.current = { x, y, active: true }
    const prev = lastPointerRef.current
    if (!prev) {
      lastPointerRef.current = { x, y }
      applyRubAt(x, y, 0.7, -0.7, 20)
      return
    }
    const pts = interpolateStrokePoints(prev.x, prev.y, x, y, 10, 8)
    for (const pt of pts) {
      applyRubAt(pt.x, pt.y, pt.dirX, pt.dirY, pt.speed)
    }
    lastPointerRef.current = { x, y }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive) return
    isTouchDeviceRef.current = e.pointerType === 'touch'
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    hoverCursorRef.current = { x, y, active: true }
    lastPointerRef.current = { x, y }

    // Accessible mobile tap & click rub-to-reveal burst across the tapped crystal region
    const burstPoints = e.pointerType === 'touch' ? 7 : 5
    const brushScale = e.pointerType === 'touch' ? 1.72 : 1.42
    const spread = e.pointerType === 'touch' ? 24 : 18
    applyRubAt(x, y, 0.7, -0.7, 34, brushScale)
    for (let i = 0; i < burstPoints; i++) {
      const a = (i / burstPoints) * Math.PI * 2
      applyRubAt(
        x + Math.cos(a) * spread,
        y + Math.sin(a) * spread,
        Math.cos(a),
        Math.sin(a),
        34,
        brushScale
      )
    }
  }

  return (
    <div
      className={`relative flex items-center justify-center ${
        showFallbackPrism ? 'w-[280px] h-[380px]' : 'w-[228px] h-[380px]'
      }`}
    >
      <article
        ref={hostRef}
        className="relative w-[224px] h-[372px] overflow-hidden select-none"
        style={{
          clipPath: showFallbackPrism ? shape.clipPath : undefined,
        }}
        data-spatial-card-id={card.id}
        data-relic-shape="crystal-glb-overlay"
        data-ash-card-overlay={card.id}
        data-reveal-percent={revealPercent}
        data-ash-revealed={String(isCleared)}
      >
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerLeave={() => {
            lastPointerRef.current = null
            hoverCursorRef.current.active = false
            startLoop()
          }}
          className="block w-full h-full cursor-pointer touch-pan-y"
          aria-label={
            isCleared
              ? `Crystal revealed: ${card.title}, ${card.scheduleLabel}`
              : `Smoky amber crystal ${card.crystalCode}. Rub or tap crystal surface to reveal hidden performer inside.`
          }
        />

        {/* Reduced-motion 2D fallback facet lines when WebGL is disabled */}
        {showFallbackPrism && (
          <svg
            viewBox="0 0 220 380"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 z-20 w-full h-full"
            aria-hidden="true"
          >
            {shape.facets.map((d, idx) => (
              <path
                key={`f-${idx}`}
                d={d}
                fill="none"
                stroke={isCleared ? 'rgba(255, 240, 214, 0.38)' : 'rgba(232, 201, 141, 0.28)'}
                strokeWidth="0.9"
              />
            ))}
            <polygon
              points={shape.outline}
              fill="none"
              stroke={isCleared ? 'rgba(255, 240, 214, 0.72)' : 'rgba(232, 201, 141, 0.56)'}
              strokeWidth="1.4"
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
    const activeInteractiveKeyRef = useRef<string>('')
    const [interactiveIds, setInteractiveIds] = useState<Record<string, boolean>>({})

    useImperativeHandle(
      ref,
      () => ({
        updateFrame(cards, _journeyProgress, inJourneyZone) {
          if (mode !== 'spatial-3d') return
          const container = containerRef.current
          if (container) {
            container.style.visibility = inJourneyZone ? 'visible' : 'hidden'
          }

          let activeKey = ''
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

            if (c.interactive) {
              activeKey += `${c.id}|`
            }
          }

          if (activeKey !== activeInteractiveKeyRef.current) {
            activeInteractiveKeyRef.current = activeKey
            const nextMap: Record<string, boolean> = {}
            for (let i = 0; i < cards.length; i++) {
              if (cards[i].interactive) nextMap[cards[i].id] = true
            }
            setInteractiveIds(nextMap)
          }
        },
      }),
      [mode]
    )

    if (mode === 'mobile-stack') {
      return (
        <div
          className="relative z-20 mx-auto max-w-md px-4 pt-16 pb-12 flex flex-col items-center gap-6"
          aria-label="MOKSHA X Smoky Amber Crystal Lineup"
        >
          {SPATIAL_FESTIVAL_CARDS.map((card) => (
            <div key={card.id} className="w-full flex justify-center">
              <CrystalSuspendedInteriorCanvas
                card={card}
                interactive
                showFallbackPrism
                onRelicReveal={onRelicReveal}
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
        aria-label="Floating 3D Smoky Amber Glass Performer Crystals"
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
            <CrystalSuspendedInteriorCanvas
              card={card}
              interactive={Boolean(interactiveIds[card.id])}
              onRelicReveal={onRelicReveal}
            />
          </div>
        ))}
      </div>
    )
  }
)
