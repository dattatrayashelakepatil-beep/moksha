import * as THREE from 'three'
import type { QualityTier, ViewportTier } from './types'
import {
  getUniverseSplinePoint,
  getUniverseSplineTangent,
  UNIVERSE_STATIONS,
  type UniverseEnvWeights,
  type UniverseStationId,
} from './FlightUniverseTimeline'
import { STATION_ORDER, UniverseAssetManager } from './UniverseAssetManager'
import { HISTORICAL_ARTISTS, type PortraitTreatment } from '../config/historicalArtistsData'
import { GALLERY_PHOTOS } from '../config/galleryData'

function createRng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

const SPLINE_DUST_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uIntensity;

  varying float vAlpha;
  varying float vSeed;

  void main() {
    vec3 pos = position;
    pos.y += sin(uTime * 0.55 + aSeed * 20.0) * 0.16;
    pos.x += cos(uTime * 0.42 + aSeed * 15.0) * 0.12;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float dist = -mv.z;
    float distFade = smoothstep(2.5, 8.0, dist) * (1.0 - smoothstep(52.0, 96.0, dist));
    vAlpha = distFade * (0.28 + 0.36 * sin(uTime * 1.1 + aSeed * 24.0)) * uIntensity;
    vSeed = aSeed;

    gl_PointSize = clamp(aSize * uPixelRatio * (16.0 / max(dist, 1.0)), 1.4, 11.0);
  }
`

const SPLINE_DUST_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying float vSeed;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float soft = smoothstep(0.5, 0.08, d);
    vec3 col = mix(vec3(0.85, 0.42, 0.12), vec3(1.0, 0.82, 0.48), vSeed);
    gl_FragColor = vec4(col, soft * vAlpha);
  }
`

const TERRAIN_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vViewDist;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vec4 mv = viewMatrix * wp;
    vViewDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const TERRAIN_FRAGMENT = /* glsl */ `
  uniform sampler2D uGroundTex;
  uniform float uHasGroundTex;
  uniform float uDawnBlend;

  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vViewDist;

  void main() {
    vec2 tileUv = vWorldPos.xz * 0.055;
    vec3 rock = vec3(0.030, 0.020, 0.014);
    if (uHasGroundTex > 0.5) {
      vec3 texCol = texture2D(uGroundTex, tileUv).rgb;
      // Convert sRGB ground sample to linear-friendly dark volcanic basalt
      vec3 linTex = pow(max(texCol, vec3(0.001)), vec3(2.2));
      rock = linTex * vec3(0.28, 0.19, 0.13);
    }

    // Subtle warm amber bounce near corridor centerline & dawn horizon lift
    float centerGlow = exp(-abs(vWorldPos.x) * 0.032) * 0.028;
    vec3 col = rock + vec3(0.20, 0.085, 0.024) * (centerGlow + uDawnBlend * 0.030);

    // Distance fog dissolves floor smoothly into obsidian horizon mist matching mountain silhouettes
    float fog = smoothstep(24.0, 96.0, vViewDist);
    vec3 horizonFog = mix(vec3(0.022, 0.014, 0.010), vec3(0.078, 0.044, 0.020), uDawnBlend);
    col = mix(col, horizonFog, fog);

    float alpha = 1.0 - smoothstep(90.0, 145.0, vViewDist);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

function fitTextFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  baseSize: number,
  fontFamily: string,
  maxWidth: number
): number {
  let size = baseSize
  while (size > 14) {
    ctx.font = `600 ${size}px ${fontFamily}`
    if (ctx.measureText(text).width <= maxWidth) break
    size = Math.round(size * 0.9)
  }
  return size
}

/**
 * Generates a high-DPI world-locked architectural signage texture (obsidian & gold)
 * designed to mount permanently onto 3D monuments — never floating or billboarding.
 */
function createArchitecturalBannerTexture(params: {
  kicker: string
  title: string
  subtitle?: string
  accent?: string
  width?: number
  height?: number
}): THREE.CanvasTexture {
  const w = params.width ?? 1536
  const h = params.height ?? 448
  const isPortrait = h > w
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, '#100A07')
    grad.addColorStop(0.5, '#1B110A')
    grad.addColorStop(1, '#090604')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    const pad = Math.round(Math.min(w, h) * 0.055)
    ctx.strokeStyle = 'rgba(232, 201, 141, 0.85)'
    ctx.lineWidth = Math.max(4, Math.round(Math.min(w, h) * 0.018))
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2)

    const corner = Math.round(Math.min(w, h) * 0.095)
    ctx.strokeStyle = params.accent ?? '#FFC15A'
    ctx.lineWidth = Math.max(5, Math.round(Math.min(w, h) * 0.022))
    ctx.beginPath()
    ctx.moveTo(pad, pad + corner)
    ctx.lineTo(pad, pad)
    ctx.lineTo(pad + corner, pad)
    ctx.moveTo(w - pad - corner, pad)
    ctx.lineTo(w - pad, pad)
    ctx.lineTo(w - pad, pad + corner)
    ctx.moveTo(pad, h - pad - corner)
    ctx.lineTo(pad, h - pad)
    ctx.lineTo(pad + corner, h - pad)
    ctx.moveTo(w - pad - corner, h - pad)
    ctx.lineTo(w - pad, h - pad)
    ctx.lineTo(w - pad, h - pad - corner)
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const safeW = w - pad * 2.8

    if (isPortrait) {
      const kickerSize = fitTextFontSize(
        ctx,
        params.kicker.toUpperCase(),
        Math.round(w * 0.09),
        '"IBM Plex Mono", ui-monospace, monospace',
        safeW
      )
      ctx.fillStyle = params.accent ?? '#FFD07B'
      ctx.font = `600 ${kickerSize}px "IBM Plex Mono", ui-monospace, monospace`
      ctx.fillText(params.kicker.toUpperCase(), w * 0.5, h * 0.21)

      const words = params.title.split(' ')
      const titleFont = 'Cinzel, Georgia, serif'
      const lineBase = Math.round(w * 0.22)
      if (words.length >= 2) {
        const l1 = words[0]
        const l2 = words.slice(1).join(' ')
        const s1 = fitTextFontSize(ctx, l1, lineBase, titleFont, safeW)
        const s2 = fitTextFontSize(ctx, l2, Math.round(lineBase * 1.15), titleFont, safeW)
        ctx.fillStyle = '#FFF7E8'
        ctx.font = `700 ${s1}px ${titleFont}`
        ctx.fillText(l1, w * 0.5, h * 0.40)
        ctx.fillStyle = '#F0D090'
        ctx.font = `700 ${s2}px ${titleFont}`
        ctx.fillText(l2, w * 0.5, h * 0.54)
      } else {
        const s = fitTextFontSize(ctx, params.title, lineBase, titleFont, safeW)
        ctx.fillStyle = '#FFF7E8'
        ctx.font = `700 ${s}px ${titleFont}`
        ctx.fillText(params.title, w * 0.5, h * 0.47)
      }

      if (params.subtitle) {
        const subSize = fitTextFontSize(
          ctx,
          params.subtitle,
          Math.round(w * 0.082),
          'Manrope, sans-serif',
          safeW
        )
        ctx.fillStyle = '#EAD8B8'
        ctx.font = `600 ${subSize}px Manrope, sans-serif`
        ctx.fillText(params.subtitle, w * 0.5, h * 0.75)
      }
    } else {
      const kickerSize = fitTextFontSize(
        ctx,
        params.kicker.toUpperCase(),
        Math.round(h * 0.145),
        '"IBM Plex Mono", ui-monospace, monospace',
        safeW
      )
      ctx.fillStyle = params.accent ?? '#FFD07B'
      ctx.font = `600 ${kickerSize}px "IBM Plex Mono", ui-monospace, monospace`
      ctx.fillText(params.kicker.toUpperCase(), w * 0.5, h * 0.23)

      const titleSize = fitTextFontSize(
        ctx,
        params.title,
        Math.round(h * 0.34),
        'Cinzel, Georgia, serif',
        safeW
      )
      ctx.fillStyle = '#FFF7E8'
      ctx.font = `700 ${titleSize}px Cinzel, Georgia, serif`
      ctx.fillText(params.title, w * 0.5, params.subtitle ? h * 0.53 : h * 0.62)

      if (params.subtitle) {
        const subSize = fitTextFontSize(
          ctx,
          params.subtitle,
          Math.round(h * 0.135),
          'Manrope, sans-serif',
          safeW
        )
        ctx.fillStyle = '#EAD8B8'
        ctx.font = `600 ${subSize}px Manrope, sans-serif`
        ctx.fillText(params.subtitle, w * 0.5, h * 0.80)
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

const INDEX_BOARD_CANVAS_W = 768
const INDEX_BOARD_CANVAS_H = 960
const INDEX_ROW_TOP = 118
const INDEX_ROW_H = 98

/**
 * Generates the MOKSHA X Index billboard texture (obsidian panel, gold editorial rows)
 * mounted permanently on a basalt pillar in the Home environment.
 */
function createIndexBillboardTexture(): THREE.CanvasTexture {
  const w = INDEX_BOARD_CANVAS_W
  const h = INDEX_BOARD_CANVAS_H
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, '#0D0906')
    grad.addColorStop(0.5, '#140D08')
    grad.addColorStop(1, '#080604')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    const pad = 22
    ctx.strokeStyle = 'rgba(169, 135, 67, 0.55)'
    ctx.lineWidth = 3
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2)

    const corner = 34
    ctx.strokeStyle = '#FFC15A'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(pad, pad + corner)
    ctx.lineTo(pad, pad)
    ctx.lineTo(pad + corner, pad)
    ctx.moveTo(w - pad - corner, pad)
    ctx.lineTo(w - pad, pad)
    ctx.lineTo(w - pad, pad + corner)
    ctx.moveTo(pad, h - pad - corner)
    ctx.lineTo(pad, h - pad)
    ctx.lineTo(pad + corner, h - pad)
    ctx.moveTo(w - pad - corner, h - pad)
    ctx.lineTo(w - pad, h - pad)
    ctx.lineTo(w - pad, h - pad - corner)
    ctx.stroke()

    const x0 = 52
    const x1 = w - 52

    // Header
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillStyle = '#FFC15A'
    ctx.font = '600 25px "IBM Plex Mono", ui-monospace, monospace'
    ctx.fillText('MOKSHA X · INDEX', x0, 74)
    ctx.textAlign = 'right'
    ctx.fillStyle = 'rgba(216, 197, 165, 0.7)'
    ctx.font = '500 22px "IBM Plex Mono", ui-monospace, monospace'
    ctx.fillText('01–08', x1, 74)

    ctx.strokeStyle = 'rgba(169, 135, 67, 0.35)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x0, 100)
    ctx.lineTo(x1, 100)
    ctx.stroke()

    // Rows
    const rowTop = INDEX_ROW_TOP
    const rowH = INDEX_ROW_H
    UNIVERSE_STATIONS.forEach((st, idx) => {
      const num = String(idx + 1).padStart(2, '0')
      const cy = rowTop + idx * rowH
      if (idx > 0) {
        ctx.strokeStyle = 'rgba(169, 135, 67, 0.18)'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(x0, cy)
        ctx.lineTo(x1, cy)
        ctx.stroke()
      }

      ctx.textAlign = 'left'
      ctx.fillStyle = '#FFC15A'
      ctx.font = '500 23px "IBM Plex Mono", ui-monospace, monospace'
      ctx.fillText(num, x0, cy + 34)

      ctx.fillStyle = 'rgba(169, 135, 67, 0.55)'
      ctx.font = '400 20px "IBM Plex Mono", ui-monospace, monospace'
      ctx.fillText('—', x0 + 52, cy + 34)

      ctx.fillStyle = '#FFF0D6'
      ctx.font = '700 33px Cinzel, Georgia, serif'
      ctx.fillText(st.navLabel.toUpperCase(), x0 + 92, cy + 32)

      ctx.fillStyle = 'rgba(216, 197, 165, 0.65)'
      ctx.font = '500 20px Manrope, sans-serif'
      ctx.fillText(st.title, x0 + 92, cy + 66)

      // Arrow (top-right of row)
      const ax = x1 - 6
      const ay = cy + 24
      ctx.strokeStyle = 'rgba(169, 135, 67, 0.75)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(ax - 18, ay + 18)
      ctx.lineTo(ax, ay)
      ctx.moveTo(ax - 14, ay)
      ctx.lineTo(ax, ay)
      ctx.lineTo(ax, ay + 14)
      ctx.stroke()
    })

    ctx.strokeStyle = 'rgba(169, 135, 67, 0.35)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x0, rowTop + UNIVERSE_STATIONS.length * rowH)
    ctx.lineTo(x1, rowTop + UNIVERSE_STATIONS.length * rowH)
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.fillStyle = 'rgba(216, 197, 165, 0.55)'
    ctx.font = '500 19px "IBM Plex Mono", ui-monospace, monospace'
    ctx.fillText('SELECT A DESTINATION', w * 0.5, h - 46)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/**
 * Generates an exhibition display plaque texture for Artists Monoliths or Gallery Alcoves.
 */
function createExhibitPlaqueTexture(params: {
  kicker: string
  title: string
  subtitle: string
  monogram: string
  portrait?: HTMLImageElement | null
  treatment?: PortraitTreatment
  width?: number
  height?: number
}): THREE.CanvasTexture {
  const w = params.width ?? 512
  const h = params.height ?? 640
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#100B08'
    ctx.fillRect(0, 0, w, h)

    if (params.portrait && params.portrait.naturalWidth > 0) {
      const iw = params.portrait.naturalWidth
      const ih = params.portrait.naturalHeight
      const targetH = Math.round(h * 0.68)
      const tr = params.treatment
      const zoom = tr?.zoom ?? 1.0
      const baseScale = Math.max(w / iw, targetH / ih) * zoom
      const dw = iw * baseScale
      const dh = ih * baseScale
      const fx = (tr?.focusX ?? 50) / 100
      const fy = (tr?.focusY ?? 15) / 100
      const dx = THREE.MathUtils.clamp((w - dw) * fx, w - dw, 0)
      const dy = THREE.MathUtils.clamp((targetH - dh) * fy, targetH - dh, 0)

      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, w, targetH)
      ctx.clip()
      if (tr) {
        ctx.filter = `brightness(${tr.exposure}) contrast(${tr.contrast}) saturate(${tr.saturate})`
      } else {
        ctx.filter = 'brightness(0.9) contrast(1.05) saturate(0.96)'
      }
      ctx.drawImage(params.portrait, dx, dy, dw, dh)
      ctx.filter = 'none'
      ctx.restore()

      // Soft studio-edge vignette so bright backgrounds never overpower the face
      const edgeVig = ctx.createRadialGradient(
        w * 0.5,
        targetH * 0.42,
        w * 0.22,
        w * 0.5,
        targetH * 0.46,
        w * 0.68
      )
      edgeVig.addColorStop(0, 'rgba(16, 11, 8, 0.0)')
      edgeVig.addColorStop(1, 'rgba(16, 11, 8, 0.52)')
      ctx.fillStyle = edgeVig
      ctx.fillRect(0, 0, w, targetH + 2)

      const vig = ctx.createLinearGradient(0, targetH * 0.48, 0, targetH)
      vig.addColorStop(0, 'rgba(16, 11, 8, 0.0)')
      vig.addColorStop(1, 'rgba(16, 11, 8, 0.98)')
      ctx.fillStyle = vig
      ctx.fillRect(0, 0, w, targetH + 4)
    } else {
      const rad = ctx.createRadialGradient(w * 0.5, h * 0.34, 18, w * 0.5, h * 0.34, 210)
      rad.addColorStop(0, 'rgba(217, 92, 24, 0.32)')
      rad.addColorStop(1, 'rgba(16, 11, 8, 0.0)')
      ctx.fillStyle = rad
      ctx.fillRect(0, 0, w, Math.round(h * 0.68))

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#E8C98D'
      ctx.font = '600 132px Cinzel, Georgia, serif'
      ctx.fillText(params.monogram, w * 0.5, h * 0.34)
    }

    ctx.strokeStyle = 'rgba(232, 201, 141, 0.62)'
    ctx.lineWidth = 6
    ctx.strokeRect(18, 18, w - 36, h - 36)

    ctx.fillStyle = '#100B08'
    ctx.fillRect(22, Math.round(h * 0.68), w - 44, Math.round(h * 0.29))

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const safeW = w - 68
    const kSize = fitTextFontSize(ctx, params.kicker.toUpperCase(), 22, '"IBM Plex Mono", monospace', safeW)
    ctx.fillStyle = '#FFC15A'
    ctx.font = `600 ${kSize}px "IBM Plex Mono", monospace`
    ctx.fillText(params.kicker.toUpperCase(), w * 0.5, h * 0.74)

    const tSize = fitTextFontSize(ctx, params.title, 36, 'Cinzel, Georgia, serif', safeW)
    ctx.fillStyle = '#FFF0D6'
    ctx.font = `600 ${tSize}px Cinzel, Georgia, serif`
    ctx.fillText(params.title, w * 0.5, h * 0.82)

    const sSize = fitTextFontSize(ctx, params.subtitle, 22, 'Manrope, sans-serif', safeW)
    ctx.fillStyle = '#D8C5A5'
    ctx.font = `500 ${sSize}px Manrope, sans-serif`
    ctx.fillText(params.subtitle, w * 0.5, h * 0.895)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/**
 * 2D + 3D Hybrid MOKSHA X Flight Universe.
 *
 * Strictly world-locked architecture, panoramic 2D landscapes/skies, and stationary
 * architectural signage attached to monuments outside the flight corridor.
 * Nothing moves, enlarges, or billboards toward the camera — the Phoenix flies past the world.
 */
export class FlightUniverseWorld {
  public readonly group = new THREE.Group()

  private readonly backdropGroup = new THREE.Group()
  private readonly homeGroup = new THREE.Group()
  private readonly aboutGroup = new THREE.Group()
  private readonly eventsGroup = new THREE.Group()
  private readonly artistsGroup = new THREE.Group()
  private readonly legacyGroup = new THREE.Group()
  private readonly galleryGroup = new THREE.Group()
  private readonly visitGroup = new THREE.Group()
  private readonly closingGroup = new THREE.Group()
  private readonly passageGroup = new THREE.Group()
  private readonly indexGroup = new THREE.Group()

  private readonly skyCosmosMat: THREE.MeshBasicMaterial
  private readonly skyTwilightMat: THREE.MeshBasicMaterial
  private readonly skyGoldenMat: THREE.MeshBasicMaterial
  private readonly mountainRingMat: THREE.MeshBasicMaterial
  private readonly terrainMat: THREE.ShaderMaterial
  private readonly skylineMats: THREE.MeshBasicMaterial[] = []
  private readonly mistMats: THREE.MeshBasicMaterial[] = []
  private readonly passageVeilMats: THREE.MeshBasicMaterial[] = []

  private readonly splineDustMat: THREE.ShaderMaterial
  private readonly splineDustGeo: THREE.BufferGeometry
  private readonly splineDustMaxCount: number

  private readonly assetManager: UniverseAssetManager
  private rendererRef: THREE.WebGLRenderer | null = null
  private cameraRef: THREE.PerspectiveCamera | null = null
  private firstEnvPromise: Promise<void> | null = null
  private progressiveStarted = false
  private readonly stationPromises = new Map<UniverseStationId, Promise<void>>()
  private readonly stationReady: Record<UniverseStationId, boolean> = {
    home: false,
    about: false,
    events: false,
    artists: false,
    legacy: false,
    gallery: false,
    visit: false,
    closing: false,
  }
  private readonly stationFade: Record<UniverseStationId, number> = {
    home: 0,
    about: 0,
    events: 0,
    artists: 0,
    legacy: 0,
    gallery: 0,
    visit: 0,
    closing: 0,
  }

  private readonly disposables: Array<{ dispose: () => void }> = []
  private readonly createdMaterials: THREE.Material[] = []
  private readonly styledMaterialCache = new Map<string, THREE.Material>()
  private readonly passageSegments: Array<{ group: THREE.Group; p: number }> = []
  private readonly createdTextures: THREE.Texture[] = []
  private readonly interactiveBanners: THREE.Object3D[] = []
  private readonly raycaster = new THREE.Raycaster()
  private readonly stationFocusFrames: Partial<
    Record<
      UniverseStationId,
      { pos: [number, number, number]; lookAt: [number, number, number]; fov: number }
    >
  > = {}

  private disposed = false
  private qualityScale = 1.0
  private readonly isCompact: boolean

  // Scratch vectors (zero per-frame allocations)
  private readonly _pt = new THREE.Vector3()
  private readonly _tan = new THREE.Vector3()
  private readonly _right = new THREE.Vector3()
  private readonly _up = new THREE.Vector3()
  private readonly _worldUp = new THREE.Vector3(0, 1, 0)
  private readonly _altUp = new THREE.Vector3(0, 0, -1)

  constructor(viewportTier: ViewportTier, qualityTier: QualityTier) {
    this.group.name = 'MokshaFlightUniverseWorld'
    this.isCompact = viewportTier === 'mobile' || qualityTier === 'performance'
    this.assetManager = new UniverseAssetManager(this.isCompact ? 2 : 3)

    // Keep station groups hidden until their essential assets are verified ready
    this.homeGroup.visible = false
    this.aboutGroup.visible = false
    this.eventsGroup.visible = false
    this.artistsGroup.visible = false
    this.legacyGroup.visible = false
    this.galleryGroup.visible = false
    this.visitGroup.visible = false
    this.closingGroup.visible = false

    // ---------------------------------------------------------------------
    // LAYER 1: 2D STATIONARY PANORAMIC SKIES, MOUNTAIN RINGS & CLOUDS
    // Calibrated tints match MOKSHA's volcanic obsidian & warm-amber lighting
    // ---------------------------------------------------------------------
    this.skyCosmosMat = new THREE.MeshBasicMaterial({
      color: '#cbb49a',
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      fog: false,
    })
    this.skyTwilightMat = new THREE.MeshBasicMaterial({
      color: '#d4a379',
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      fog: false,
    })
    this.skyGoldenMat = new THREE.MeshBasicMaterial({
      color: '#dfb37c',
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      fog: false,
    })
    this.mountainRingMat = new THREE.MeshBasicMaterial({
      color: '#5a4030',
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      fog: false,
    })
    this.createdMaterials.push(
      this.skyCosmosMat,
      this.skyTwilightMat,
      this.skyGoldenMat,
      this.mountainRingMat
    )

    const skyCylinderGeo = new THREE.CylinderGeometry(290, 290, 250, 48, 1, true)
    const mountainRingGeo = new THREE.CylinderGeometry(245, 245, 58, 64, 1, true)
    this.disposables.push(skyCylinderGeo, mountainRingGeo)

    const skyCosmosMesh = new THREE.Mesh(skyCylinderGeo, this.skyCosmosMat)
    skyCosmosMesh.position.set(0, 20, -170)
    skyCosmosMesh.rotation.y = Math.PI * 0.45
    skyCosmosMesh.renderOrder = -7
    skyCosmosMesh.frustumCulled = false

    const skyTwilightMesh = new THREE.Mesh(skyCylinderGeo, this.skyTwilightMat)
    skyTwilightMesh.position.set(0, 20, -230)
    skyTwilightMesh.rotation.y = Math.PI * 0.12
    skyTwilightMesh.renderOrder = -6
    skyTwilightMesh.frustumCulled = false

    const skyGoldenMesh = new THREE.Mesh(skyCylinderGeo, this.skyGoldenMat)
    skyGoldenMesh.position.set(0, 18, -320)
    skyGoldenMesh.rotation.y = Math.PI * 0.52
    skyGoldenMesh.renderOrder = -5
    skyGoldenMesh.frustumCulled = false

    // Seamless 360-degree mountain ridge rings (no plane side edges!)
    const mountainRing1 = new THREE.Mesh(mountainRingGeo, this.mountainRingMat)
    mountainRing1.position.set(0, 5.5, -110)
    mountainRing1.renderOrder = -4
    mountainRing1.frustumCulled = false

    const mountainRing2 = new THREE.Mesh(mountainRingGeo, this.mountainRingMat)
    mountainRing2.position.set(0, 6.0, -310)
    mountainRing2.rotation.y = Math.PI * 0.35
    mountainRing2.renderOrder = -4
    mountainRing2.frustumCulled = false

    // Grounded textured obsidian valley terrain following the spline elevation
    const groundGeo = new THREE.PlaneGeometry(300, 540, 26, 84)
    groundGeo.rotateX(-Math.PI * 0.5)
    const gPos = groundGeo.attributes.position as THREE.BufferAttribute
    const samplePt = new THREE.Vector3()
    for (let i = 0; i < gPos.count; i++) {
      const gx = gPos.getX(i)
      const gz = gPos.getZ(i) - 210
      gPos.setZ(i, gz)
      const pApprox = THREE.MathUtils.clamp(-gz / 382, 0, 1)
      getUniverseSplinePoint(pApprox, samplePt)
      const latDist = Math.abs(gx - samplePt.x)
      // Gentle valley banks so monuments sit grounded without blocking distant horizons
      const flankRise = latDist > 12 ? Math.min(3.8, Math.pow((latDist - 12) * 0.05, 1.2) * 2.2) : 0
      const undulation = Math.sin(gx * 0.07 + gz * 0.04) * 0.28 + Math.cos(gx * 0.12 - gz * 0.06) * 0.18
      // Keep Home opening vista deep so the Phoenix & cosmic sky breathe freely
      const homeDrop = pApprox < 0.08 ? (1 - pApprox / 0.08) * 1.4 : 0
      gPos.setY(i, samplePt.y - 6.3 - homeDrop + flankRise + undulation * (latDist > 8 ? 0.8 : 0.15))
    }
    groundGeo.computeVertexNormals()
    this.terrainMat = new THREE.ShaderMaterial({
      uniforms: {
        uGroundTex: { value: null },
        uHasGroundTex: { value: 0.0 },
        uDawnBlend: { value: 0.0 },
      },
      vertexShader: TERRAIN_VERTEX,
      fragmentShader: TERRAIN_FRAGMENT,
      transparent: true,
    })
    const groundMesh = new THREE.Mesh(groundGeo, this.terrainMat)
    groundMesh.frustumCulled = false
    this.disposables.push(groundGeo, this.terrainMat)

    this.backdropGroup.add(
      skyCosmosMesh,
      skyTwilightMesh,
      skyGoldenMesh,
      mountainRing1,
      mountainRing2,
      groundMesh
    )

    this.buildLayered2DHorizons()
    this.buildTransitionPassages()

    // ---------------------------------------------------------------------
    // SUBTLE AMBIENT STATIONARY VALLEY DUST (NO RUSHING-AT-CAMERA STREAKS)
    // ---------------------------------------------------------------------
    const rng = createRng(92713)
    this.splineDustMaxCount = this.isCompact ? 160 : 340
    const dustPos = new Float32Array(this.splineDustMaxCount * 3)
    const dustSize = new Float32Array(this.splineDustMaxCount)
    const dustSeed = new Float32Array(this.splineDustMaxCount)
    for (let i = 0; i < this.splineDustMaxCount; i++) {
      const p = 0.02 + rng() * 0.97
      this.sampleFrame(p)
      const theta = rng() * Math.PI * 2
      const r = 6.5 + Math.pow(rng(), 0.72) * 18.0
      dustPos[i * 3] = this._pt.x + (this._right.x * Math.cos(theta) + this._up.x * Math.sin(theta)) * r
      dustPos[i * 3 + 1] = this._pt.y + (this._right.y * Math.cos(theta) + this._up.y * Math.sin(theta)) * r
      dustPos[i * 3 + 2] = this._pt.z + (this._right.z * Math.cos(theta) + this._up.z * Math.sin(theta)) * r
      dustSize[i] = 1.2 + rng() * 2.0
      dustSeed[i] = rng()
    }
    this.splineDustGeo = new THREE.BufferGeometry()
    this.splineDustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
    this.splineDustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1))
    this.splineDustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1))
    this.splineDustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uIntensity: { value: 0 },
      },
      vertexShader: SPLINE_DUST_VERTEX,
      fragmentShader: SPLINE_DUST_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const splineDust = new THREE.Points(this.splineDustGeo, this.splineDustMat)
    splineDust.frustumCulled = false
    this.disposables.push(this.splineDustGeo, this.splineDustMat)

    this.group.add(
      this.backdropGroup,
      this.passageGroup,
      this.indexGroup,
      this.homeGroup,
      this.aboutGroup,
      this.eventsGroup,
      this.artistsGroup,
      this.legacyGroup,
      this.galleryGroup,
      this.visitGroup,
      this.closingGroup,
      splineDust
    )

    // Kick off first-environment preload immediately; PhoenixEngine awaits preloadFirstEnvironment()
    void this.preloadFirstEnvironment()
  }

  private buildLayered2DHorizons(): void {
    const skylineGeo = new THREE.PlaneGeometry(135, 34)
    const mistGeo = new THREE.PlaneGeometry(92, 34)
    this.disposables.push(skylineGeo, mistGeo)

    // Distant Illuminated Cultural Horizon Skylines grounded softly along valley flanks
    const skylineConfigs: Array<[number, number, number, number]> = [
      [-92, -0.8, -135, Math.PI * 0.36],
      [94, 0.4, -205, -Math.PI * 0.36],
      [-88, -1.5, -355, Math.PI * 0.34],
    ]
    for (const [x, y, z, ry] of skylineConfigs) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#c28b56',
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      this.createdMaterials.push(mat)
      this.skylineMats.push(mat)
      const mesh = new THREE.Mesh(skylineGeo, mat)
      mesh.position.set(x, y, z)
      mesh.rotation.y = ry
      mesh.renderOrder = -2
      this.backdropGroup.add(mesh)
    }

    // Stationary Atmospheric Valley Mist Clouds tucked cleanly between midground & distant peaks
    const mistConfigs: Array<[number, number, number, number]> = [
      [-64, -1.5, -62, Math.PI * 0.25],
      [66, 0.5, -148, -Math.PI * 0.25],
      [-64, 2.2, -235, Math.PI * 0.28],
      [60, 1.2, -315, -Math.PI * 0.24],
    ]
    for (const [x, y, z, ry] of mistConfigs) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#8f5228',
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      this.createdMaterials.push(mat)
      this.mistMats.push(mat)
      const mesh = new THREE.Mesh(mistGeo, mat)
      mesh.position.set(x, y, z)
      mesh.rotation.y = ry
      mesh.renderOrder = -1
      this.backdropGroup.add(mesh)
    }
  }

  /**
   * Builds 7 long, varied world-locked occlusion passages along the curved spline:
   * volcanic rock corridors, curved basalt-gold tunnels, cloud-covered colonnades,
   * dark ember shroud passages, and atmospheric mist thresholds.
   * Each passage blocks forward sightlines long enough for upcoming assets to be
   * verified ready before the Phoenix emerges.
   */
  private buildTransitionPassages(): void {
    const veilGeo = new THREE.PlaneGeometry(24.0, 16.0)
    this.disposables.push(veilGeo)

    const passageSpecs: Array<{
      startP: number
      endP: number
      count: number
      baseVeil: number
      veilColor: string
    }> = [
      { startP: 0.062, endP: 0.128, count: 9, baseVeil: 0.42, veilColor: '#1e1008' },
      { startP: 0.215, endP: 0.295, count: 11, baseVeil: 0.42, veilColor: '#241309' },
      { startP: 0.395, endP: 0.475, count: 9, baseVeil: 0.44, veilColor: '#26140b' },
      { startP: 0.555, endP: 0.635, count: 10, baseVeil: 0.52, veilColor: '#221007' },
      { startP: 0.705, endP: 0.775, count: 9, baseVeil: 0.42, veilColor: '#24140c' },
      { startP: 0.845, endP: 0.895, count: 7, baseVeil: 0.40, veilColor: '#28160c' },
      { startP: 0.935, endP: 0.975, count: 6, baseVeil: 0.34, veilColor: '#3a1f0e' },
    ]

    for (const spec of passageSpecs) {
      const passageVeilMat = new THREE.MeshBasicMaterial({
        color: spec.veilColor,
        transparent: true,
        opacity: spec.baseVeil,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      this.createdMaterials.push(passageVeilMat)
      this.passageVeilMats.push(passageVeilMat)

      for (let i = 1; i <= spec.count - 2; i += 2) {
        const u = spec.count > 1 ? i / (spec.count - 1) : 0.5
        const p = THREE.MathUtils.lerp(spec.startP, spec.endP, u)
        const { pos, quat } = this.placeAlongStation(p, 0, -0.4, 0)
        const veil = new THREE.Mesh(veilGeo, passageVeilMat)
        veil.position.copy(pos)
        veil.position.y += 0.6
        veil.quaternion.copy(quat)
        veil.renderOrder = 2
        this.passageGroup.add(veil)
      }
    }
  }

  private async populatePassages(priority = 1): Promise<void> {
    const [archTemplate, cliffTemplate, boulderTemplate] = await Promise.all([
      this.loadGltfCached('/assets/universe/blender/moksha_passage_arch.glb', priority),
      this.loadGltfCached('/assets/universe/sourced/ph_cliff_rock.glb', priority),
      this.loadGltfCached('/assets/universe/sourced/ph_boulder.glb', priority),
    ])
    if (this.disposed) return

    type PassageStyle = 'canyon' | 'tunnel' | 'colonnade' | 'ember-tunnel' | 'cloud-gate' | 'sanctuary' | 'mist'
    const passageSpecs: Array<{
      style: PassageStyle
      startP: number
      endP: number
      count: number
      radius: number
    }> = [
      { style: 'canyon', startP: 0.062, endP: 0.128, count: 9, radius: 7.4 },
      { style: 'tunnel', startP: 0.215, endP: 0.295, count: 9, radius: 6.4 },
      { style: 'colonnade', startP: 0.395, endP: 0.475, count: 7, radius: 6.8 },
      { style: 'ember-tunnel', startP: 0.555, endP: 0.635, count: 9, radius: 6.5 },
      { style: 'cloud-gate', startP: 0.705, endP: 0.775, count: 7, radius: 6.8 },
      { style: 'sanctuary', startP: 0.845, endP: 0.895, count: 6, radius: 6.5 },
      { style: 'mist', startP: 0.935, endP: 0.975, count: 5, radius: 8.2 },
    ]

    for (const spec of passageSpecs) {
      for (let i = 0; i < spec.count; i++) {
        const u = spec.count > 1 ? i / (spec.count - 1) : 0.5
        const p = THREE.MathUtils.lerp(spec.startP, spec.endP, u)
        const { pos, quat } = this.placeAlongStation(p, 0, -0.4, 0)

        const seg = new THREE.Group()
        seg.position.copy(pos)
        seg.quaternion.copy(quat)

        if (spec.style === 'canyon' || spec.style === 'mist') {
          for (const side of [-1, 1]) {
            const rockSrc = i % 2 === 0 ? cliffTemplate : boulderTemplate
            if (rockSrc) {
              const rock = rockSrc.clone()
              this.styleSourcedGroup(rock, '#302018', 0.16)
              const radialOffset =
                spec.style === 'canyon' && side === 1 && p < 0.12
                  ? spec.radius + 3.4
                  : spec.radius + (i % 2) * 1.4
              rock.position.set(side * radialOffset, -6.4, 0)
              rock.scale.setScalar(i % 2 === 0 ? 1.15 : 1.7)
              rock.rotation.y = side * 0.65 + i * 0.35
              seg.add(rock)
            }
          }
          if (spec.style === 'canyon' && i % 2 === 1 && archTemplate) {
            const arch = archTemplate.clone()
            this.styleSourcedGroup(arch, '#b89f86', 0.26)
            arch.position.set(0, -1.2, 0)
            arch.scale.setScalar(1.02)
            seg.add(arch)
          }
        } else if (archTemplate) {
          const arch = archTemplate.clone()
          this.styleSourcedGroup(arch, '#b89f86', 0.28)
          arch.position.set(0, -1.2, 0)
          arch.scale.set(spec.radius / 6.5, 1.0, 1.0)
          seg.add(arch)
        }

        this.passageGroup.add(seg)
        this.passageSegments.push({ group: seg, p })
      }
    }
  }

  private loadTextureAsync(
    url: string,
    repeatX = 1,
    priority = 5,
    colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace
  ): Promise<THREE.Texture | null> {
    return this.assetManager.loadTexture(url, {
      priority,
      repeatX,
      colorSpace,
      renderer: this.rendererRef,
    })
  }

  private loadGltfCached(url: string, priority = 5): Promise<THREE.Group | null> {
    return this.assetManager.loadGltf(url, priority)
  }

  /**
   * Unified PBR material calibration across all sourced & Blender GLBs:
   * - Enforces correct linear vs sRGB texture color spaces.
   * - Prevents washed-out white surfaces, crushed black silhouettes, and uncontrolled emissives.
   * - Keeps IBL & roughness balanced with MOKSHA's volcanic obsidian and warm amber palette.
   */
  private styleSourcedGroup(
    group: THREE.Object3D,
    hexTint = '#ffffff',
    envMapIntensity = 0.26,
    isMetallicAccent = false
  ): void {
    let tint: THREE.Color | null = null
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        const cloned = mats.map((m) => {
          if (!m) return m
          const cacheKey = `${m.uuid}|${hexTint}|${envMapIntensity.toFixed(2)}|${isMetallicAccent ? 1 : 0}`
          const cached = this.styledMaterialCache.get(cacheKey)
          if (cached) return cached
          if (!tint) tint = new THREE.Color(hexTint)
          const c = m.clone() as THREE.MeshStandardMaterial
          if (c.map && c.map.colorSpace !== THREE.SRGBColorSpace) {
            c.map.colorSpace = THREE.SRGBColorSpace
            c.map.needsUpdate = true
          }
          if (c.emissiveMap && c.emissiveMap.colorSpace !== THREE.SRGBColorSpace) {
            c.emissiveMap.colorSpace = THREE.SRGBColorSpace
            c.emissiveMap.needsUpdate = true
          }
          for (const dataMap of [c.normalMap, c.roughnessMap, c.metalnessMap, c.aoMap, c.bumpMap]) {
            if (dataMap && dataMap.colorSpace !== THREE.NoColorSpace) {
              dataMap.colorSpace = THREE.NoColorSpace
              dataMap.needsUpdate = true
            }
          }
          if (c.color) {
            c.color.multiply(tint)
            // Guard against overly bright chalky albedo or pitch-black crushed surfaces
            const lum = c.color.r * 0.2126 + c.color.g * 0.7152 + c.color.b * 0.0722
            if (lum > 0.78) {
              c.color.multiplyScalar(0.78 / lum)
            } else if (lum < 0.028 && !c.map) {
              c.color.setRGB(
                Math.max(c.color.r, 0.032),
                Math.max(c.color.g, 0.024),
                Math.max(c.color.b, 0.018)
              )
            }
          }
          if (typeof c.roughness === 'number') {
            c.roughness = THREE.MathUtils.clamp(c.roughness, isMetallicAccent ? 0.24 : 0.36, 0.94)
          }
          if (typeof c.metalness === 'number') {
            c.metalness = THREE.MathUtils.clamp(c.metalness, 0.0, isMetallicAccent ? 0.85 : 0.72)
          }
          if (typeof c.emissiveIntensity === 'number' && c.emissiveIntensity > 0) {
            c.emissiveIntensity = Math.min(c.emissiveIntensity, 0.28)
          }
          if (typeof c.envMapIntensity === 'number') {
            c.envMapIntensity = envMapIntensity
          }
          c.needsUpdate = true
          this.createdMaterials.push(c)
          this.styledMaterialCache.set(cacheKey, c)
          return c
        })
        mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0]
      }
    })
  }

  private loadHtmlImage(url: string, priority = 6): Promise<HTMLImageElement | null> {
    return this.assetManager.loadHtmlImage(url, priority)
  }

  private applyTextureToNamedMesh(
    root: THREE.Object3D,
    meshName: string,
    tex: THREE.Texture,
    emissiveBoost = 0.34,
    flipY = false,
    photographic = false
  ): void {
    const target = root.getObjectByName(meshName) as THREE.Mesh | undefined
    if (!target || !target.isMesh) return
    tex.flipY = flipY
    tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    const mat = photographic
      ? new THREE.MeshBasicMaterial({
          map: tex,
          color: new THREE.Color('#dad0c2'),
          toneMapped: true,
        })
      : new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color('#ffe8c8'),
          emissiveIntensity: Math.min(emissiveBoost, 0.36),
          roughness: 0.44,
          metalness: 0.06,
          envMapIntensity: 0.16,
        })
    this.createdMaterials.push(mat)
    this.assetManager.preinitTexture(this.rendererRef, tex)
    target.material = mat
  }

  private registerInteractiveBanner(
    obj: THREE.Object3D,
    stationId: UniverseStationId,
    label: string,
    extra?: {
      artistIndex?: number
      legacyIndex?: number
      festivalTab?: 'events' | 'competitions' | 'merch'
      openIndex?: boolean
    }
  ): void {
    obj.traverse((child) => {
      child.userData.universeStationId = stationId
      child.userData.bannerLabel = label
      if (extra?.artistIndex !== undefined) child.userData.artistIndex = extra.artistIndex
      if (extra?.legacyIndex !== undefined) child.userData.legacyIndex = extra.legacyIndex
      if (extra?.festivalTab) child.userData.festivalTab = extra.festivalTab
      if (extra?.openIndex) child.userData.openIndex = true
    })
    this.interactiveBanners.push(obj)
  }

  public pickInteractiveBanner(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera
  ): {
    stationId: UniverseStationId
    label: string
    artistIndex?: number
    legacyIndex?: number
    festivalTab?: 'events' | 'competitions' | 'merch'
    openIndex?: boolean
  } | null {
    if (this.interactiveBanners.length === 0) return null
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera)
    const hits = this.raycaster.intersectObjects(this.interactiveBanners, true)
    for (const hit of hits) {
      let cur: THREE.Object3D | null = hit.object
      let visible = true
      while (cur) {
        if (!cur.visible) {
          visible = false
          break
        }
        cur = cur.parent
      }
      if (!visible) continue
      // Index billboard rows fly directly to their station; other areas open the full overlay
      if (hit.object.userData.indexBillboard === true && hit.uv) {
        const canvasY = (1 - hit.uv.y) * INDEX_BOARD_CANVAS_H
        const row = Math.floor((canvasY - INDEX_ROW_TOP) / INDEX_ROW_H)
        if (canvasY >= INDEX_ROW_TOP && row >= 0 && row < UNIVERSE_STATIONS.length) {
          const meta = UNIVERSE_STATIONS[row]
          return { stationId: meta.id, label: meta.navLabel }
        }
      }
      const st = hit.object.userData.universeStationId as UniverseStationId | undefined
      if (st) {
        return {
          stationId: st,
          label: String(hit.object.userData.bannerLabel || st.toUpperCase()),
          artistIndex:
            typeof hit.object.userData.artistIndex === 'number'
              ? hit.object.userData.artistIndex
              : undefined,
          legacyIndex:
            typeof hit.object.userData.legacyIndex === 'number'
              ? hit.object.userData.legacyIndex
              : undefined,
          festivalTab:
            hit.object.userData.festivalTab === 'events' ||
            hit.object.userData.festivalTab === 'competitions' ||
            hit.object.userData.festivalTab === 'merch'
              ? hit.object.userData.festivalTab
              : undefined,
          openIndex: hit.object.userData.openIndex === true ? true : undefined,
        }
      }
    }
    return null
  }

  public getStationFocusFrame(stationId: UniverseStationId) {
    return this.stationFocusFrames[stationId] ?? null
  }

  private async prewarmStation(group: THREE.Group): Promise<void> {
    const rendererAny = this.rendererRef as (THREE.WebGLRenderer & {
      compileAsync?: (scene: THREE.Object3D, cam: THREE.Camera) => Promise<void>
    }) | null
    if (!rendererAny || typeof rendererAny.compileAsync !== 'function' || !this.cameraRef || this.disposed) {
      return
    }
    const prevVis = group.visible
    group.visible = true
    await Promise.race([
      rendererAny.compileAsync(group, this.cameraRef).catch(() => {}),
      new Promise<void>((r) => window.setTimeout(r, 350)),
    ])
    if (!this.disposed) group.visible = prevVis
  }

  private createBasaltPedestal(
    pedestalTemplate: THREE.Group | null,
    width = 2.6,
    height = 1.6,
    depth = 2.4
  ): THREE.Object3D {
    if (pedestalTemplate) {
      const ped = pedestalTemplate.clone()
      this.styleSourcedGroup(ped, '#b89f86', 0.28)
      ped.scale.set(width / 2.6, height / 1.9, depth / 2.6)
      return ped
    }
    const geo = new THREE.BoxGeometry(width, height, depth)
    const mat = new THREE.MeshStandardMaterial({
      color: '#140d09',
      roughness: 0.72,
      metalness: 0.25,
      envMapIntensity: 0.25,
    })
    this.disposables.push(geo)
    this.createdMaterials.push(mat)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.y = height * 0.5
    return mesh
  }

  private placeAlongStation(
    progress: number,
    lateralOffset: number,
    heightOffset: number,
    yawAngle = 0
  ): { pos: THREE.Vector3; quat: THREE.Quaternion } {
    this.sampleFrame(progress)
    const pos = this._pt
      .clone()
      .addScaledVector(this._right, lateralOffset)
      .addScaledVector(this._up, heightOffset)
    const flatForward = new THREE.Vector3(this._tan.x, 0, this._tan.z)
    if (flatForward.lengthSq() < 1e-4) flatForward.set(0, 0, -1)
    flatForward.normalize()
    const baseYaw = Math.atan2(-flatForward.x, -flatForward.z)
    const quat = new THREE.Quaternion().setFromAxisAngle(this._worldUp, baseYaw + yawAngle)
    return { pos, quat }
  }

  /**
   * Preloads and decodes the 2D backdrop + Home (first) environment before entry,
   * ensuring zero pop-in on boot, then triggers progressive background preloading.
   */
  public async preloadFirstEnvironment(
    renderer?: THREE.WebGLRenderer | null,
    camera?: THREE.PerspectiveCamera | null
  ): Promise<void> {
    if (renderer) this.rendererRef = renderer
    if (camera) this.cameraRef = camera

    if (!this.firstEnvPromise) {
      this.firstEnvPromise = (async () => {
        // Priority 0: Essential 2D cosmos sky, mountain silhouettes, valley mist & terrain
        const [cosmosSky, mountainsTex, mistTex, groundTex] = await Promise.all([
          this.loadTextureAsync('/assets/universe/2d/sky_cosmos_ridge.webp', 2, 0),
          this.loadTextureAsync('/assets/universe/2d/layer_tripura_mountains.webp', 3, 0),
          this.loadTextureAsync('/assets/universe/2d/layer_amber_mist.webp', 1, 0),
          this.loadTextureAsync('/assets/world/2.5d/ash_ground.webp', 1, 0),
        ])
        if (this.disposed) return

        if (cosmosSky) {
          this.skyCosmosMat.map = cosmosSky
          this.skyCosmosMat.needsUpdate = true
        }
        if (mountainsTex) {
          this.mountainRingMat.map = mountainsTex
          this.mountainRingMat.opacity = 0.82
          this.mountainRingMat.needsUpdate = true
        }
        if (mistTex) {
          for (const m of this.mistMats) {
            m.map = mistTex
            m.opacity = 0.28
            m.needsUpdate = true
          }
        }
        if (groundTex) {
          groundTex.wrapS = THREE.RepeatWrapping
          groundTex.wrapT = THREE.RepeatWrapping
          this.terrainMat.uniforms.uGroundTex.value = groundTex
          this.terrainMat.uniforms.uHasGroundTex.value = 1.0
        }

        // Priority 0: First environment (Home) 3D assets
        await this.ensureStationLoaded('home', 0)
        if (this.disposed) return

        // Non-blocking shader pre-warm for backdrop & home if compileAsync is supported
        const rendererAny = this.rendererRef as (THREE.WebGLRenderer & {
          compileAsync?: (scene: THREE.Object3D, cam: THREE.Camera) => Promise<void>
        }) | null
        if (rendererAny && typeof rendererAny.compileAsync === 'function' && this.cameraRef) {
          const prevHomeVis = this.homeGroup.visible
          this.homeGroup.visible = true
          await Promise.race([
            rendererAny.compileAsync(this.homeGroup, this.cameraRef).catch(() => {}),
            new Promise<void>((r) => window.setTimeout(r, 450)),
          ])
          if (!this.disposed) this.homeGroup.visible = prevHomeVis
        }
      })()
    }

    await this.firstEnvPromise
    if (!this.disposed && !this.progressiveStarted) {
      this.progressiveStarted = true
      void this.preloadSecondaryAndProgressive()
    }
  }

  private async preloadSecondaryAndProgressive(): Promise<void> {
    // Load remaining distant 2D horizons, transition passages, and all stations immediately in priority order
    const texturesTask = Promise.all([
      this.loadTextureAsync('/assets/universe/2d/sky_twilight_silhouettes.webp', 2, 2),
      this.loadTextureAsync('/assets/universe/2d/sky_golden_horizon.webp', 2, 3),
      this.loadTextureAsync('/assets/universe/2d/layer_festival_silhouette.webp', 1, 2),
    ]).then(([twilightSky, goldenSky, skylineTex]) => {
      if (this.disposed) return
      if (twilightSky) {
        this.skyTwilightMat.map = twilightSky
        this.skyTwilightMat.needsUpdate = true
      }
      if (goldenSky) {
        this.skyGoldenMat.map = goldenSky
        this.skyGoldenMat.needsUpdate = true
      }
      if (skylineTex) {
        for (const m of this.skylineMats) {
          m.map = skylineTex
          m.opacity = 0.56
          m.needsUpdate = true
        }
      }
    })

    const passagesTask = this.populatePassages(1).then(() => this.prewarmStation(this.passageGroup))
    const stationTasks = STATION_ORDER.slice(1).map((id, idx) =>
      this.ensureStationLoaded(id, idx + 2)
    )
    await Promise.all([texturesTask, passagesTask, ...stationTasks])
  }

  private ensureStationLoaded(id: UniverseStationId, priority = 4): Promise<void> {
    const existing = this.stationPromises.get(id)
    if (existing) {
      return existing
    }

    const run = async () => {
      try {
        switch (id) {
          case 'home':
            await this.populateHomeOrigin(priority)
            break
          case 'about':
            await this.populateAboutGateway(priority)
            await this.prewarmStation(this.aboutGroup)
            break
          case 'events':
            await this.populateEventsFestivalWorld(priority)
            await this.prewarmStation(this.eventsGroup)
            break
          case 'artists':
            await this.populateArtistsCorridor(priority)
            await this.prewarmStation(this.artistsGroup)
            break
          case 'legacy':
            await this.populateLegacyArchive(priority)
            await this.prewarmStation(this.legacyGroup)
            break
          case 'gallery':
            await this.populateGalleryUniverse(priority)
            await this.prewarmStation(this.galleryGroup)
            break
          case 'visit':
          case 'closing':
            await this.populateVisitAndClosing(priority)
            await this.prewarmStation(this.visitGroup)
            await this.prewarmStation(this.closingGroup)
            this.stationReady.visit = true
            this.stationReady.closing = true
            break
        }
        if (!this.disposed) {
          this.stationReady[id] = true
        }
      } catch (err) {
        console.warn(`[FlightUniverseWorld] Station "${id}" load degraded:`, err)
        if (!this.disposed) {
          this.stationReady[id] = true
        }
      }
    }

    const promise = run()
    this.stationPromises.set(id, promise)
    if (id === 'visit') this.stationPromises.set('closing', promise)
    if (id === 'closing') this.stationPromises.set('visit', promise)
    return promise
  }

  private async populateHomeOrigin(priority = 0): Promise<void> {
    const [firePit, boulder, pedestalTemplate] = await Promise.all([
      this.loadGltfCached('/assets/universe/sourced/ph_stone_fire_pit.glb', priority),
      this.loadGltfCached('/assets/universe/sourced/ph_boulder.glb', priority),
      this.loadGltfCached('/assets/universe/blender/moksha_basalt_pedestal.glb', priority),
    ])
    if (this.disposed) return

    // Subtle dark volcanic braziers & boulders set far down the valley ahead (keeping Home corners clean)
    for (const side of [-1, 1]) {
      if (boulder) {
        const b = boulder.clone()
        this.styleSourcedGroup(b, '#2e1f17', 0.16)
        b.position.set(side * 13.5, -7.0, -18.5)
        b.scale.setScalar(1.35)
        b.rotation.y = side * 0.8
        this.homeGroup.add(b)
      }
      if (firePit) {
        const fp = firePit.clone()
        this.styleSourcedGroup(fp, '#3d2a20', 0.2)
        fp.position.set(side * 10.6, -6.5, -16.0)
        fp.scale.setScalar(1.1)
        this.homeGroup.add(fp)
      }
    }

    // MOKSHA X Index billboard: an obsidian screen mounted on a basalt pillar,
    // standing roadside in the Home environment (replaces the floating HTML rail).
    const indexTex = createIndexBillboardTexture()
    this.createdTextures.push(indexTex)
    const monument = new THREE.Group()

    monument.add(this.createBasaltPedestal(pedestalTemplate, 2.4, 1.2, 2.4))

    const pillarGeo = new THREE.BoxGeometry(1.5, 2.8, 0.55)
    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#17100B',
      roughness: 0.58,
      metalness: 0.32,
      envMapIntensity: 0.25,
    })
    this.disposables.push(pillarGeo)
    this.createdMaterials.push(pillarMat)
    const pillar = new THREE.Mesh(pillarGeo, pillarMat)
    pillar.position.y = 2.6
    monument.add(pillar)

    const boardW = 3.0
    const boardH = 3.75
    const boardGeo = new THREE.PlaneGeometry(boardW, boardH)
    const boardMat = new THREE.MeshBasicMaterial({ map: indexTex, toneMapped: true })
    this.disposables.push(boardGeo)
    this.createdMaterials.push(boardMat)
    const board = new THREE.Mesh(boardGeo, boardMat)
    board.position.set(0, 5.525, 0.34)
    board.userData.indexBillboard = true
    monument.add(board)

    const frameGeo = new THREE.BoxGeometry(boardW + 0.24, boardH + 0.24, 0.16)
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#0D0906',
      roughness: 0.5,
      metalness: 0.45,
      envMapIntensity: 0.3,
    })
    this.disposables.push(frameGeo)
    this.createdMaterials.push(frameMat)
    const frame = new THREE.Mesh(frameGeo, frameMat)
    frame.position.set(0, 5.525, 0.2)
    monument.add(frame)

    const { pos, quat } = this.placeAlongStation(0.105, 5.4, -5.6, -0.22)
    monument.position.copy(pos)
    monument.quaternion.copy(quat)
    this.registerInteractiveBanner(monument, 'home', 'MOKSHA X Index', { openIndex: true })
    this.indexGroup.add(monument)
  }

  private async populateAboutGateway(priority = 1): Promise<void> {
    const [fortKit, lion, woodLantern, cliff, ironGate, pedestalTemplate, bannerFrameTemplate] =
      await Promise.all([
        this.loadGltfCached('/assets/universe/sourced/ph_fort_kit.glb', priority),
        this.loadGltfCached('/assets/universe/sourced/ph_lion_guardian.glb', priority),
        this.loadGltfCached('/assets/universe/sourced/ph_wooden_lantern.glb', priority),
        this.loadGltfCached('/assets/universe/sourced/ph_cliff_rock.glb', priority),
        this.loadGltfCached('/assets/universe/sourced/ph_iron_gate.glb', priority),
        this.loadGltfCached('/assets/universe/blender/moksha_basalt_pedestal.glb', priority),
        this.loadGltfCached('/assets/universe/blender/moksha_gateway_banner_frame.glb', priority),
      ])
    if (this.disposed) return

    // Placed at p = 0.188..0.21 so when docked at About (0.16), the Gateway stands majestically ahead
    for (const side of [-1, 1]) {
      if (cliff) {
        const c = cliff.clone()
        this.styleSourcedGroup(c, '#33231a', 0.16)
        const { pos, quat } = this.placeAlongStation(0.205, side * 19.5, -7.2, -side * 0.5)
        c.position.copy(pos)
        c.quaternion.copy(quat)
        c.scale.setScalar(1.25)
        this.aboutGroup.add(c)
      }
      if (fortKit) {
        const towerNode = fortKit.getObjectByName('Fort_Tower')
        const gateNode = fortKit.getObjectByName('Fort_Gateway')
        if (towerNode) {
          const t = towerNode.clone()
          this.styleSourcedGroup(t, '#6a5040', 0.32)
          const { pos, quat } = this.placeAlongStation(0.208, side * 16.5, -6.0, -side * 0.25)
          t.position.copy(pos)
          t.quaternion.copy(quat)
          t.scale.setScalar(0.8)
          this.aboutGroup.add(t)
        }
        if (gateNode) {
          const g = gateNode.clone()
          this.styleSourcedGroup(g, '#6a5040', 0.32)
          const { pos, quat } = this.placeAlongStation(0.192, side * 11.4, -5.8, -side * 0.38)
          g.position.copy(pos)
          g.quaternion.copy(quat)
          g.scale.setScalar(1.15)
          this.aboutGroup.add(g)
        }
      }
      if (ironGate) {
        const ig = ironGate.clone()
        this.styleSourcedGroup(ig, '#6e523a', 0.36)
        const { pos, quat } = this.placeAlongStation(0.184, side * 13.6, -5.8, -side * 0.32)
        ig.position.copy(pos)
        ig.quaternion.copy(quat)
        ig.scale.setScalar(1.45)
        this.aboutGroup.add(ig)
      }
      if (lion) {
        const ped = this.createBasaltPedestal(pedestalTemplate, 2.5, 1.5, 2.5)
        const l = lion.clone()
        this.styleSourcedGroup(l, '#5b4436', 0.34)
        l.position.y = 1.5
        l.scale.setScalar(0.95)
        const holder = new THREE.Group()
        holder.add(ped, l)
        const { pos, quat } = this.placeAlongStation(0.180, side * 9.2, -6.0, -side * 0.42)
        holder.position.copy(pos)
        holder.quaternion.copy(quat)
        this.aboutGroup.add(holder)
      }
      if (woodLantern) {
        const wl = woodLantern.clone()
        this.styleSourcedGroup(wl, '#85664c', 0.32)
        const { pos, quat } = this.placeAlongStation(0.186, side * 8.4, -5.8, 0)
        wl.position.copy(pos)
        wl.quaternion.copy(quat)
        wl.scale.setScalar(1.05)
        this.aboutGroup.add(wl)
      }
    }

    // Carved obsidian & brushed-gold Gateway Banner Frame mounted at starboard Fort_Gateway
    const bannerTex = createArchitecturalBannerTexture({
      kicker: 'THE GATEWAY OF CULTURE',
      title: 'A DECADE AT NIT AGARTALA',
      subtitle: '10th Edition · Gymkhana & Board of Cultural Committee',
      width: 1536,
      height: 410,
    })
    this.createdTextures.push(bannerTex)
    const { pos, quat } = this.placeAlongStation(0.194, 6.4, 3.65, -0.34)
    if (bannerFrameTemplate) {
      const bf = bannerFrameTemplate.clone()
      this.styleSourcedGroup(bf, '#b89f86', 0.28)
      bf.position.copy(pos)
      bf.quaternion.copy(quat)
      this.applyTextureToNamedMesh(bf, 'BannerSurface_About', bannerTex, 0.34, false)
      this.registerInteractiveBanner(bf, 'about', 'About — The Gateway of Culture')
      this.recordStationFocus('about', pos, 0.194, 12.2, 0.5)
      this.aboutGroup.add(bf)
    }
  }

  private recordStationFocus(
    id: UniverseStationId,
    targetPos: THREE.Vector3,
    p: number,
    distBack = 11.5,
    yLift = 0.6
  ): void {
    this.sampleFrame(p)
    const camPos = targetPos
      .clone()
      .addScaledVector(this._tan, -distBack)
      .addScaledVector(this._right, targetPos.x >= 0 ? -1.4 : 1.4)
    camPos.y = Math.max(camPos.y + yLift, this._pt.y + 0.8)
    this.stationFocusFrames[id] = {
      pos: [camPos.x, camPos.y, camPos.z],
      lookAt: [targetPos.x, targetPos.y + 0.4, targetPos.z],
      fov: 40,
    }
  }

  private async populateEventsFestivalWorld(priority = 2): Promise<void> {
    const [stageTemplate, firePit, cliff] = await Promise.all([
      this.loadGltfCached('/assets/universe/blender/moksha_festival_stage.glb', priority),
      this.loadGltfCached('/assets/universe/sourced/ph_stone_fire_pit.glb', priority),
      this.loadGltfCached('/assets/universe/sourced/ph_cliff_rock.glb', priority),
    ])
    if (this.disposed) return

    // Positioned ahead of Events focus (0.32) so both Cultural Festival Stages flank the arena cleanly
    const stageConfigs: Array<{
      p: number
      lat: number
      yaw: number
      kicker: string
      title: string
      sub: string
      bannerLabel: string
      festivalTab: 'events' | 'competitions'
    }> = [
      {
        p: 0.348,
        lat: 13.8,
        yaw: -0.44,
        kicker: 'III · THE FESTIVAL WORLD',
        title: 'MAIN STAGE & ARENAS',
        sub: 'Pro-Nite · DJ Night · Comedy · Elegancia · Aaveg · Malhar',
        bannerLabel: 'Events — The Festival World',
        festivalTab: 'events',
      },
      {
        p: 0.382,
        lat: -14.2,
        yaw: 0.44,
        kicker: 'COMPETITIONS & GEAR',
        title: 'SIX ARENAS · EDITION MERCH',
        sub: 'Dance · Band Battle · Runway · Drama · Campus Collection',
        bannerLabel: 'Events — Competitions & Gear',
        festivalTab: 'competitions',
      },
    ]

    for (const cfg of stageConfigs) {
      if (cliff) {
        const c = cliff.clone()
        this.styleSourcedGroup(c, '#33231a', 0.16)
        const { pos, quat } = this.placeAlongStation(cfg.p, cfg.lat * 1.65, -7.2, cfg.yaw)
        c.position.copy(pos)
        c.quaternion.copy(quat)
        c.scale.setScalar(1.3)
        this.eventsGroup.add(c)
      }
      if (stageTemplate) {
        const stage = stageTemplate.clone()
        this.styleSourcedGroup(stage, '#b89f86', 0.28)
        const { pos, quat } = this.placeAlongStation(cfg.p, cfg.lat, -5.8, cfg.yaw)
        stage.position.copy(pos)
        stage.quaternion.copy(quat)
        stage.scale.setScalar(1.0)
        const bannerTex = createArchitecturalBannerTexture({
          kicker: cfg.kicker,
          title: cfg.title,
          subtitle: cfg.sub,
          width: 1536,
          height: 409,
        })
        this.createdTextures.push(bannerTex)
        this.applyTextureToNamedMesh(stage, 'BannerSurface_Events', bannerTex, 0.34, false)
        this.registerInteractiveBanner(stage, 'events', cfg.bannerLabel, {
          festivalTab: cfg.festivalTab,
        })
        if (cfg.p < 0.36) {
          this.recordStationFocus('events', pos.clone().add(new THREE.Vector3(0, 3.2, 0)), cfg.p, 14.5, 0.8)
        }
        this.eventsGroup.add(stage)
      }
      if (firePit) {
        const fp = firePit.clone()
        this.styleSourcedGroup(fp, '#3d2a20', 0.2)
        const { pos, quat } = this.placeAlongStation(cfg.p - 0.015, cfg.lat * 0.65, -5.8, 0)
        fp.position.copy(pos)
        fp.quaternion.copy(quat)
        fp.scale.setScalar(1.15)
        this.eventsGroup.add(fp)
      }
    }
  }

  private async populateArtistsCorridor(priority = 3): Promise<void> {
    const [monolithTemplate, statue, bust] = await Promise.all([
      this.loadGltfCached('/assets/universe/blender/moksha_artist_monolith.glb', priority),
      this.loadGltfCached('/assets/universe/sourced/ph_monument_statue.glb', priority),
      this.loadGltfCached('/assets/universe/sourced/ph_marble_bust.glb', priority),
    ])
    if (this.disposed) return

    const featured = HISTORICAL_ARTISTS.slice(0, 6)
    const portraitImgs = await Promise.all(
      featured.map((a) =>
        a.hasLocalPhoto && a.imageUrl ? this.loadHtmlImage(a.imageUrl, priority) : Promise.resolve(null)
      )
    )
    if (this.disposed) return

    // Span p = 0.495 .. 0.558 so Performance Corridor opens straight ahead on Artists arrival
    for (let i = 0; i < featured.length; i++) {
      const a = featured[i]
      const side = i % 2 === 0 ? -1 : 1
      const p = 0.495 + (i / (featured.length - 1)) * 0.063
      const lat = side * (10.2 + (i % 2) * 1.4)
      const yaw = -side * 0.46

      if (monolithTemplate) {
        const m = monolithTemplate.clone()
        this.styleSourcedGroup(m, '#b89f86', 0.28)
        const { pos, quat } = this.placeAlongStation(p, lat, -5.8, yaw)
        m.position.copy(pos)
        m.quaternion.copy(quat)
        m.scale.setScalar(1.05)

        const plaqueTex = createExhibitPlaqueTexture({
          kicker: `IV · ${a.editionLabel}`,
          title: a.name,
          subtitle: a.role,
          monogram: a.monogram,
          portrait: portraitImgs[i],
          treatment: a.portraitTreatment,
          width: 512,
          height: 877,
        })
        this.createdTextures.push(plaqueTex)
        this.applyTextureToNamedMesh(m, 'DisplaySurface_Artist', plaqueTex, 0.0, false, true)
        this.registerInteractiveBanner(m, 'artists', `Artists — ${a.name}`, { artistIndex: i })
        if (i === 1) {
          this.recordStationFocus('artists', pos.clone().add(new THREE.Vector3(0, 3.4, 0)), p, 12.5, 0.6)
        }
        this.artistsGroup.add(m)
      }

      const sculpt = i % 2 === 0 ? statue : bust
      if (sculpt) {
        const s = sculpt.clone()
        this.styleSourcedGroup(s, '#6d5545', 0.32)
        const { pos, quat } = this.placeAlongStation(p + 0.008, side * 14.8, -5.8, -side * 0.35)
        s.position.copy(pos)
        s.quaternion.copy(quat)
        s.scale.setScalar(i % 2 === 0 ? 1.15 : 1.05)
        this.artistsGroup.add(s)
      }
    }
  }

  private async populateLegacyArchive(priority = 4): Promise<void> {
    const [steleTemplate, candelabra, fortKit, lion, horseStatue, pedestalTemplate] =
      await Promise.all([
        this.loadGltfCached('/assets/universe/blender/moksha_archive_stele.glb', priority),
        this.loadGltfCached('/assets/universe/sourced/ph_brass_candelabra.glb', priority),
        this.loadGltfCached('/assets/universe/sourced/ph_fort_kit.glb', priority),
        this.loadGltfCached('/assets/universe/sourced/ph_lion_guardian.glb', priority),
        this.loadGltfCached('/assets/universe/sourced/ph_horse_statue.glb', priority),
        this.loadGltfCached('/assets/universe/blender/moksha_basalt_pedestal.glb', priority),
      ])
    if (this.disposed) return

    const milestones = [
      { roman: 'I', note: 'Inaugural Campus Edition' },
      { roman: 'IV', note: 'Vishal Dadlani · Sona Mohapatra' },
      { roman: 'VI', note: "2019 · Nikhil D'Souza" },
      { roman: 'IX', note: '2025 · Yashraj Headline' },
      { roman: 'X', note: '2026 · Decade of Culture' },
    ]

    for (let i = 0; i < milestones.length; i++) {
      const side = i % 2 === 0 ? -1 : 1
      const p = 0.642 + (i / (milestones.length - 1)) * 0.072
      const lat = side * 11.4
      const yaw = -side * 0.40

      if (steleTemplate) {
        const st = steleTemplate.clone()
        this.styleSourcedGroup(st, '#b89f86', 0.28)
        const { pos, quat } = this.placeAlongStation(p, lat, -5.9, yaw)
        st.position.copy(pos)
        st.quaternion.copy(quat)
        st.scale.setScalar(0.92)
        const bannerTex = createArchitecturalBannerTexture({
          kicker: `V · EDITION ${milestones[i].roman}`,
          title: `MOKSHA ${milestones[i].roman}`,
          subtitle: milestones[i].note,
          width: 512,
          height: 1208,
        })
        this.createdTextures.push(bannerTex)
        this.applyTextureToNamedMesh(st, 'BannerSurface_Legacy', bannerTex, 0.32, false)
        const editionIdx = i === 0 ? 0 : i === 1 ? 3 : i === 2 ? 5 : i === 3 ? 8 : 9
        this.registerInteractiveBanner(st, 'legacy', `Legacy — MOKSHA ${milestones[i].roman}`, {
          legacyIndex: editionIdx,
        })
        if (i === 1) {
          this.recordStationFocus('legacy', pos.clone().add(new THREE.Vector3(0, 3.4, 0)), p, 12.5, 0.8)
        }
        this.legacyGroup.add(st)
      }

      if (candelabra && i % 2 === 0) {
        const cb = candelabra.clone()
        this.styleSourcedGroup(cb, '#c89b58', 0.4, true)
        const { pos, quat } = this.placeAlongStation(p - 0.006, side * 9.0, -5.8, 0)
        cb.position.copy(pos)
        cb.quaternion.copy(quat)
        cb.scale.setScalar(1.0)
        this.legacyGroup.add(cb)
      }
    }

    if (fortKit) {
      const wallNode = fortKit.getObjectByName('Fort_Wall')
      if (wallNode) {
        for (const side of [-1, 1]) {
          const w = wallNode.clone()
          this.styleSourcedGroup(w, '#60493b', 0.3)
          const { pos, quat } = this.placeAlongStation(0.678, side * 17.5, -5.9, -side * 0.25)
          w.position.copy(pos)
          w.quaternion.copy(quat)
          w.scale.setScalar(0.85)
          this.legacyGroup.add(w)
        }
      }
    }
    if (lion) {
      const ped = this.createBasaltPedestal(pedestalTemplate, 2.5, 1.4, 2.5)
      const l = lion.clone()
      this.styleSourcedGroup(l, '#5b4436', 0.34)
      l.position.y = 1.4
      l.scale.setScalar(0.9)
      const holder = new THREE.Group()
      holder.add(ped, l)
      const { pos, quat } = this.placeAlongStation(0.672, 9.6, -5.9, -0.45)
      holder.position.copy(pos)
      holder.quaternion.copy(quat)
      this.legacyGroup.add(holder)
    }
    if (horseStatue) {
      const ped = this.createBasaltPedestal(pedestalTemplate, 2.8, 1.4, 2.8)
      const hs = horseStatue.clone()
      this.styleSourcedGroup(hs, '#705845', 0.34)
      hs.position.y = 1.4
      hs.scale.setScalar(1.3)
      const holder = new THREE.Group()
      holder.add(ped, hs)
      const { pos, quat } = this.placeAlongStation(0.692, -9.8, -5.9, 0.45)
      holder.position.copy(pos)
      holder.quaternion.copy(quat)
      this.legacyGroup.add(holder)
    }
  }

  private async populateGalleryUniverse(priority = 5): Promise<void> {
    const [pavilionTemplate, bust, boulder] = await Promise.all([
      this.loadGltfCached('/assets/universe/blender/moksha_gallery_pavilion.glb', priority),
      this.loadGltfCached('/assets/universe/sourced/ph_marble_bust.glb', priority),
      this.loadGltfCached('/assets/universe/sourced/ph_boulder.glb', priority),
    ])
    if (this.disposed) return

    // Positioned ahead of Gallery focus (0.79) across p = 0.812 and 0.842
    const sets = [
      { p: 0.812, lat: 12.6, yaw: -0.45, photos: GALLERY_PHOTOS.slice(0, 3) },
      { p: 0.842, lat: -12.8, yaw: 0.45, photos: GALLERY_PHOTOS.slice(3, 6) },
    ]

    for (const s of sets) {
      if (boulder) {
        const b = boulder.clone()
        this.styleSourcedGroup(b, '#2e1f17', 0.16)
        const { pos, quat } = this.placeAlongStation(s.p, s.lat * 1.45, -6.2, 0)
        b.position.copy(pos)
        b.quaternion.copy(quat)
        b.scale.setScalar(1.4)
        this.galleryGroup.add(b)
      }
      if (pavilionTemplate) {
        const pav = pavilionTemplate.clone()
        this.styleSourcedGroup(pav, '#b89f86', 0.28)
        const { pos, quat } = this.placeAlongStation(s.p, s.lat, -5.8, s.yaw)
        pav.position.copy(pos)
        pav.quaternion.copy(quat)
        pav.scale.setScalar(1.0)

        const bannerTex = createArchitecturalBannerTexture({
          kicker: 'VI · THE MEMORY UNIVERSE',
          title: 'NIT AGARTALA ARCHIVE FRAMES',
          width: 1536,
          height: 286,
        })
        this.createdTextures.push(bannerTex)
        this.applyTextureToNamedMesh(pav, 'BannerSurface_Gallery', bannerTex, 0.32, false)

        s.photos.forEach((ph, idx) => {
          const pTex = createExhibitPlaqueTexture({
            kicker: `${ph.category} · ${ph.edition}`,
            title: ph.title,
            subtitle: ph.caption,
            monogram: 'MKX',
            width: 512,
            height: 662,
          })
          this.createdTextures.push(pTex)
          this.applyTextureToNamedMesh(pav, `DisplaySurface_Gallery_${idx}`, pTex, 0.0, false, true)
        })
        this.registerInteractiveBanner(pav, 'gallery', 'Gallery — The Memory Universe')
        if (s.p < 0.83) {
          this.recordStationFocus('gallery', pos.clone().add(new THREE.Vector3(0, 3.2, 0)), s.p, 13.5, 0.8)
        }
        this.galleryGroup.add(pav)
      }
      if (bust) {
        const bu = bust.clone()
        this.styleSourcedGroup(bu, '#8b7765', 0.34)
        const { pos, quat } = this.placeAlongStation(s.p - 0.012, s.lat * 0.72, -5.8, s.yaw)
        bu.position.copy(pos)
        bu.quaternion.copy(quat)
        bu.scale.setScalar(0.95)
        this.galleryGroup.add(bu)
      }
    }
  }

  private async populateVisitAndClosing(priority = 6): Promise<void> {
    const [sanctuaryTemplate, horizonTemplate, woodLantern] = await Promise.all([
      this.loadGltfCached('/assets/universe/blender/moksha_sanctuary_pavilion.glb', priority),
      this.loadGltfCached('/assets/universe/blender/moksha_horizon_arch.glb', priority),
      this.loadGltfCached('/assets/universe/sourced/ph_wooden_lantern.glb', priority),
    ])
    if (this.disposed) return

    // Sanctuary placed ahead of Visit focus (0.90) on starboard overlook so the full pavilion & sign fit cleanly
    if (sanctuaryTemplate) {
      const sanc = sanctuaryTemplate.clone()
      this.styleSourcedGroup(sanc, '#b89f86', 0.28)
      const { pos, quat } = this.placeAlongStation(0.942, 10.2, -5.8, -0.36)
      sanc.position.copy(pos)
      sanc.quaternion.copy(quat)
      sanc.scale.setScalar(0.86)

      const bannerTex = createArchitecturalBannerTexture({
        kicker: 'VII · THE FINAL DESTINATION',
        title: 'NIT AGARTALA · TRIPURA',
        subtitle: 'Barjala, Jirania 799046 · Gymkhana & BCC',
        width: 1536,
        height: 406,
      })
      this.createdTextures.push(bannerTex)
      this.applyTextureToNamedMesh(sanc, 'BannerSurface_Visit', bannerTex, 0.34, false)
      this.registerInteractiveBanner(sanc, 'visit', 'Visit — NIT Agartala Sanctuary')
      this.recordStationFocus('visit', pos.clone().add(new THREE.Vector3(0, 3.0, 0)), 0.942, 13.0, 0.8)
      this.visitGroup.add(sanc)
    }

    for (const side of [-1, 1]) {
      if (woodLantern) {
        const wl = woodLantern.clone()
        this.styleSourcedGroup(wl, '#85664c', 0.32)
        const { pos, quat } = this.placeAlongStation(0.918, side * 9.0, -5.8, 0)
        wl.position.copy(pos)
        wl.quaternion.copy(quat)
        wl.scale.setScalar(1.1)
        this.visitGroup.add(wl)
      }
    }

    // Stationary Horizon Grand Arch planted far ahead at the Closing Horizon (+44m ahead of end)
    // so the entire Arch + keystone banner frame the Phoenix comfortably under the navbar.
    if (horizonTemplate) {
      const arch = horizonTemplate.clone()
      this.styleSourcedGroup(arch, '#a8844c', 0.36, true)
      const { pos, quat } = this.placeAlongStation(1.0, 0, -6.2, 0)
      pos.addScaledVector(this._tan, 34.0)
      arch.position.copy(pos)
      arch.quaternion.copy(quat)
      arch.scale.setScalar(1.04)
      const hTex = createArchitecturalBannerTexture({
        kicker: 'THE PHOENIX HORIZON',
        title: 'EXPERIENCE MOKSHA X',
        subtitle: 'Rises From The Ashes · 10th Edition',
        width: 1536,
        height: 264,
      })
      this.createdTextures.push(hTex)
      this.applyTextureToNamedMesh(arch, 'BannerSurface_Horizon', hTex, 0.34, false)
      this.registerInteractiveBanner(arch, 'closing', 'Horizon — Experience MOKSHA X')
      this.recordStationFocus('closing', pos.clone().add(new THREE.Vector3(0, 4.2, 0)), 1.0, 18.0, 1.0)
      this.closingGroup.add(arch)
    }
  }

  private sampleFrame(progress: number): void {
    getUniverseSplinePoint(progress, this._pt)
    getUniverseSplineTangent(progress, this._tan)
    const upRef = Math.abs(this._tan.y) > 0.92 ? this._altUp : this._worldUp
    this._right.crossVectors(this._tan, upRef).normalize()
    this._up.crossVectors(this._right, this._tan).normalize()
  }

  public setPixelRatio(dpr: number): void {
    this.splineDustMat.uniforms.uPixelRatio.value = Math.min(dpr, 2)
  }

  public setQualityScale(scale: number): void {
    this.qualityScale = THREE.MathUtils.clamp(scale, 0.45, 1.0)
    this.splineDustGeo.setDrawRange(
      0,
      Math.max(40, Math.round(this.splineDustMaxCount * this.qualityScale))
    )
  }

  public update(
    time: number,
    weights: UniverseEnvWeights,
    speedNorm: number,
    _camera: THREE.PerspectiveCamera,
    _calmMode: boolean,
    progress = 1
  ): void {
    const worldReveal = THREE.MathUtils.smoothstep(progress, 0.03, 0.085)
    const worldVisible = worldReveal > 0.01
    this.backdropGroup.visible = worldVisible
    this.passageGroup.visible = worldVisible
    this.indexGroup.visible = worldVisible

    if (!worldVisible) {
      this.homeGroup.visible = false
      this.aboutGroup.visible = false
      this.eventsGroup.visible = false
      this.artistsGroup.visible = false
      this.legacyGroup.visible = false
      this.galleryGroup.visible = false
      this.visitGroup.visible = false
      this.closingGroup.visible = false
      this.splineDustMat.uniforms.uTime.value = time
      this.splineDustMat.uniforms.uIntensity.value = (0.30 + speedNorm * 0.38) * this.qualityScale
      return
    }

    for (let i = 0; i < this.passageSegments.length; i++) {
      const seg = this.passageSegments[i]
      seg.group.visible = Math.abs(progress - seg.p) <= 0.14
    }

    const dawnBlend = Math.min(1, weights.closing * 1.15 + weights.visit * 0.35)
    const twilightBlend = Math.min(1, (weights.artists + weights.legacy + weights.gallery) * 0.55)
    const nextCosmosOp = this.skyCosmosMat.map
      ? Math.max(0.22, (1.0 - dawnBlend * 0.78) * 0.72) * worldReveal
      : 0.0
    if (Math.abs(this.skyCosmosMat.opacity - nextCosmosOp) > 0.002) {
      this.skyCosmosMat.opacity = nextCosmosOp
    }
    const nextTwilightOp = this.skyTwilightMat.map
      ? twilightBlend * (1.0 - dawnBlend) * 0.48 * worldReveal
      : 0.0
    if (Math.abs(this.skyTwilightMat.opacity - nextTwilightOp) > 0.002) {
      this.skyTwilightMat.opacity = nextTwilightOp
    }
    const nextGoldenOp = this.skyGoldenMat.map ? dawnBlend * 0.68 * worldReveal : 0.0
    if (Math.abs(this.skyGoldenMat.opacity - nextGoldenOp) > 0.002) {
      this.skyGoldenMat.opacity = nextGoldenOp
    }
    if (this.mountainRingMat.map) {
      const nextMountainOp = 0.82 * worldReveal
      if (Math.abs(this.mountainRingMat.opacity - nextMountainOp) > 0.002) {
        this.mountainRingMat.opacity = nextMountainOp
      }
    }
    const nextMistOp = 0.28 * worldReveal
    for (const m of this.mistMats) {
      if (m.map && Math.abs(m.opacity - nextMistOp) > 0.002) m.opacity = nextMistOp
    }
    const nextSkylineOp = 0.56 * worldReveal
    for (const m of this.skylineMats) {
      if (m.map && Math.abs(m.opacity - nextSkylineOp) > 0.002) m.opacity = nextSkylineOp
    }
    this.terrainMat.uniforms.uDawnBlend.value = dawnBlend

    // Priority-boost upcoming (i+1, i+2) & reverse (i-1, i-2) environments well before transition entry
    let waitingForUpcoming = false
    for (let i = 0; i < STATION_ORDER.length; i++) {
      const id = STATION_ORDER[i]
      if (weights[id] > 0.01) {
        if (!this.stationReady[id]) {
          waitingForUpcoming = true
          void this.ensureStationLoaded(id, 0)
        }
        const next1 = STATION_ORDER[i + 1]
        if (next1 && !this.stationReady[next1]) void this.ensureStationLoaded(next1, 0)
        const next2 = STATION_ORDER[i + 2]
        if (next2 && !this.stationReady[next2]) void this.ensureStationLoaded(next2, 1)
        const prev1 = STATION_ORDER[i - 1]
        if (prev1 && !this.stationReady[prev1]) void this.ensureStationLoaded(prev1, 0)
        const prev2 = STATION_ORDER[i - 2]
        if (prev2 && !this.stationReady[prev2]) void this.ensureStationLoaded(prev2, 1)
      }
    }

    // Never reveal a station before its essential assets are ready
    const updateStationVis = (id: UniverseStationId, grp: THREE.Group, active: boolean) => {
      const shouldShow = active && this.stationReady[id]
      grp.visible = shouldShow
      const targetFade = shouldShow ? 1 : 0
      this.stationFade[id] += (targetFade - this.stationFade[id]) * 0.14
    }

    updateStationVis('home', this.homeGroup, weights.home > 0.015 && worldReveal > 0.01)
    updateStationVis('about', this.aboutGroup, weights.about > 0.015)
    updateStationVis('events', this.eventsGroup, weights.events > 0.015)
    updateStationVis('artists', this.artistsGroup, weights.artists > 0.015)
    updateStationVis('legacy', this.legacyGroup, weights.legacy > 0.015)
    updateStationVis('gallery', this.galleryGroup, weights.gallery > 0.015)
    updateStationVis('visit', this.visitGroup, weights.visit > 0.015)
    updateStationVis(
      'closing',
      this.closingGroup,
      weights.closing > 0.015 || weights.visit > 0.15
    )

    // Passage mist curtains stay subtle when ready, and gently thicken if an upcoming station is still preparing
    const targetVeilOpacity = (waitingForUpcoming ? 0.62 : 0.24) * worldReveal
    for (const vm of this.passageVeilMats) {
      vm.opacity += (targetVeilOpacity - vm.opacity) * 0.12
    }

    this.splineDustMat.uniforms.uTime.value = time
    this.splineDustMat.uniforms.uIntensity.value = (0.30 + speedNorm * 0.38) * this.qualityScale
  }

  public dispose(): void {
    this.disposed = true
    this.assetManager.dispose()
    const seenGeos = new Set<THREE.BufferGeometry>()
    const seenMats = new Set<THREE.Material>()
    const seenTexs = new Set<THREE.Texture>()

    const collectGroup = (root: THREE.Object3D) => {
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
            for (const t of [std.map, std.emissiveMap, std.normalMap, std.roughnessMap, std.metalnessMap, std.aoMap]) {
              if (t && !seenTexs.has(t)) {
                seenTexs.add(t)
                t.dispose()
              }
            }
            mat.dispose()
          }
        }
      })
    }

    collectGroup(this.group)

    for (const d of this.disposables) d.dispose()
    for (const m of this.createdMaterials) {
      if (!seenMats.has(m)) m.dispose()
    }
    for (const t of this.createdTextures) {
      if (!seenTexs.has(t)) t.dispose()
    }
    this.disposables.length = 0
    this.createdMaterials.length = 0
    this.styledMaterialCache.clear()
    this.passageSegments.length = 0
    this.createdTextures.length = 0
    this.group.clear()
  }
}
