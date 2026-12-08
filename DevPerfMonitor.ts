import type { QualityTier } from './types'

export interface PerfSnapshot {
  currentFps: number
  avgFps: number
  frameTimeMs: number
  avgFrameTimeMs: number
  worstFrameTimeMs: number
  dropCount: number
  qualityTier: QualityTier
  dpr: number
  bloomActive: boolean
  drawCalls: number
  triangles: number
  flightState: string
  flightSpeed: number
}

const WINDOW_SIZE = 120
const DROP_THRESHOLD_MS = 22.2 // < 45 FPS

/**
 * Lightweight, strictly development-only frame-rate and rendering telemetry monitor.
 *
 * - Never mounts any visible UI in production builds (`import.meta.env.DEV === false`).
 * - In development, tracks rolling FPS, average FPS, frame time, and frame drops every tick
 *   with zero heap allocations and zero React state updates.
 * - Optional HUD overlay is shown only when `?perf=1` is present or toggled with `Shift+P`.
 */
export class DevPerfMonitor {
  private readonly isDev = Boolean(import.meta.env.DEV)
  private readonly samples = new Float32Array(WINDOW_SIZE)
  private sampleIdx = 0
  private sampleCount = 0
  private sampleSum = 0

  private lastFrameMs = 0
  private smoothFps = 60
  private worstFrameMs = 0
  private worstResetAt = 0
  private dropCount = 0

  private panelEl: HTMLDivElement | null = null
  private visible = false
  private lastDomUpdateMs = 0

  public readonly snapshot: PerfSnapshot = {
    currentFps: 60,
    avgFps: 60,
    frameTimeMs: 16.67,
    avgFrameTimeMs: 16.67,
    worstFrameTimeMs: 16.67,
    dropCount: 0,
    qualityTier: 'high',
    dpr: 1,
    bloomActive: true,
    drawCalls: 0,
    triangles: 0,
    flightState: 'IDLE',
    flightSpeed: 0,
  }

  constructor() {
    if (!this.isDev || typeof window === 'undefined') return
    const autoShow = window.location.search.includes('perf=1')
    this.visible = autoShow
    if (autoShow) {
      this.ensureOverlay()
    }
    window.addEventListener('keydown', this.handleKeyDown)
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.shiftKey && (e.key === 'P' || e.key === 'p')) {
      this.visible = !this.visible
      if (this.visible) {
        this.ensureOverlay()
        if (this.panelEl) this.panelEl.style.display = 'block'
      } else if (this.panelEl) {
        this.panelEl.style.display = 'none'
      }
    }
  }

  private ensureOverlay(): void {
    if (this.panelEl || typeof document === 'undefined') return
    const el = document.createElement('div')
    el.setAttribute('data-dev-perf-monitor', 'true')
    el.style.cssText =
      'position:fixed;bottom:14px;left:14px;z-index:9999;pointer-events:none;' +
      'font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;line-height:1.45;' +
      'padding:8px 10px;border-radius:8px;border:1px solid rgba(255,184,74,0.35);' +
      'background:rgba(7,9,18,0.86);color:#f5ebdd;white-space:pre;letter-spacing:0.02em;'
    document.body.appendChild(el)
    this.panelEl = el
  }

  /**
   * Records a frame sample (zero allocations) and updates the optional dev HUD at ~4 Hz.
   */
  public recordFrame(
    nowMs: number,
    qualityTier: QualityTier,
    dpr: number,
    bloomActive: boolean,
    drawCalls: number,
    triangles: number,
    flightState: string,
    flightSpeed: number
  ): PerfSnapshot {
    if (this.lastFrameMs > 0) {
      const frameMs = Math.max(1, Math.min(250, nowMs - this.lastFrameMs))
      const instFps = 1000 / frameMs
      this.smoothFps += (instFps - this.smoothFps) * 0.14

      if (this.sampleCount < WINDOW_SIZE) {
        this.samples[this.sampleIdx] = frameMs
        this.sampleSum += frameMs
        this.sampleCount++
      } else {
        this.sampleSum -= this.samples[this.sampleIdx]
        this.samples[this.sampleIdx] = frameMs
        this.sampleSum += frameMs
      }
      this.sampleIdx = (this.sampleIdx + 1) % WINDOW_SIZE

      if (frameMs > DROP_THRESHOLD_MS) {
        this.dropCount++
      }
      if (nowMs - this.worstResetAt > 5000 || frameMs > this.worstFrameMs) {
        if (nowMs - this.worstResetAt > 5000) {
          this.worstFrameMs = frameMs
          this.worstResetAt = nowMs
        } else {
          this.worstFrameMs = frameMs
        }
      }

      const avgFrameMs = this.sampleSum / Math.max(1, this.sampleCount)
      const s = this.snapshot
      s.currentFps = Math.round(this.smoothFps)
      s.avgFps = Math.round(1000 / Math.max(1, avgFrameMs))
      s.frameTimeMs = Math.round(frameMs * 10) / 10
      s.avgFrameTimeMs = Math.round(avgFrameMs * 10) / 10
      s.worstFrameTimeMs = Math.round(this.worstFrameMs * 10) / 10
      s.dropCount = this.dropCount
      s.qualityTier = qualityTier
      s.dpr = Math.round(dpr * 100) / 100
      s.bloomActive = bloomActive
      s.drawCalls = drawCalls
      s.triangles = triangles
      s.flightState = flightState
      s.flightSpeed = Math.round(flightSpeed * 100) / 100

      if (this.isDev && this.visible && this.panelEl && nowMs - this.lastDomUpdateMs > 250) {
        this.lastDomUpdateMs = nowMs
        this.panelEl.textContent =
          `FPS  ${s.currentFps} (avg ${s.avgFps}) | ${s.avgFrameTimeMs.toFixed(1)}ms (peak ${s.worstFrameTimeMs.toFixed(1)}ms)\n` +
          `TIER ${s.qualityTier.toUpperCase()} | DPR ${s.dpr.toFixed(2)} | BLOOM ${s.bloomActive ? 'ON' : 'OFF'} | DROPS ${s.dropCount}\n` +
          `GPU  ${s.drawCalls} calls · ${Math.round(s.triangles / 1000)}k tris | FLY ${s.flightState} ${s.flightSpeed.toFixed(2)}u/s`
      }
    }

    this.lastFrameMs = nowMs
    return this.snapshot
  }

  public resetClock(): void {
    this.lastFrameMs = 0
  }

  public dispose(): void {
    if (this.isDev && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.handleKeyDown)
    }
    if (this.panelEl) {
      this.panelEl.remove()
      this.panelEl = null
    }
  }
}
