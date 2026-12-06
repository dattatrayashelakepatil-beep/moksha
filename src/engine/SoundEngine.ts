import type { AudioTelemetryFrame } from './PhoenixEngine'

const STORAGE_VOL_KEY = 'moksha_x_audio_volume'

/**
 * 100% original procedural Web Audio API Cinematic Soundscape Engine for MOKSHA X.
 * Zero external/copyrighted MP3 dependencies — all layers are synthesized live:
 * 1. Deep Cosmic Obsidian Sub-Drone & Evolving Harmonic Pad (filtered detuned warm fifths)
 * 2. Continuous Living Phoenix Fire Bed & Soft Crackles (real-time fireIntensity modulation)
 * 3. Synchronized Aerodynamic Wingbeat Whoosh (driven by PhoenixEngine wing downstroke peaks)
 * 4. Rebirth Ignition Surge & Ethereal Harmonic Phoenix Resonance (driven by ignition triggers)
 * 5. Restrained, tactile UI chimes for primary CTAs & chapter transitions (never noisy hover spam)
 *
 * Strictly autoplay-compliant: stays silent until explicitly enabled by the visitor.
 */
class MokshaSoundEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private ambientGain: GainNode | null = null
  private fireBedGain: GainNode | null = null
  private fireFilter: BiquadFilterNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private droneFilter: BiquadFilterNode | null = null
  private crackleTimer = 0
  private lastWhooshAt = 0
  private lastIgnitionAt = 0

  private enabled = false
  private volume = 0.58
  private currentFireLevel = 0.5
  private listeners = new Set<() => void>()

  constructor() {
    if (typeof window !== 'undefined') {
      const savedVol = Number(window.localStorage.getItem(STORAGE_VOL_KEY))
      if (Number.isFinite(savedVol) && savedVol >= 0.05 && savedVol <= 1.0) {
        this.volume = savedVol
      }
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn())
  }

  public isEnabled(): boolean {
    return this.enabled
  }

  public getVolume(): number {
    return this.volume
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (this.ctx) return this.ctx

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null

    try {
      const ctx = new AudioCtx()
      this.ctx = ctx

      const master = ctx.createGain()
      master.gain.value = 0.0001
      master.connect(ctx.destination)
      this.masterGain = master

      // Generate 3-second seamless pink/brown-weighted noise buffer for organic fire & wing wind
      const len = ctx.sampleRate * 3
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = buf.getChannelData(0)
      let b0 = 0
      let b1 = 0
      let b2 = 0
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1
        b0 = 0.997 * b0 + white * 0.029
        b1 = 0.985 * b1 + white * 0.032
        b2 = 0.95 * b2 + white * 0.048
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.06) * 1.45))
      }
      this.noiseBuffer = buf

      // Layer 1: Deep Cosmic Ambient Drone (D2 = 73.42 Hz + A2 = 110 Hz + D3 = 146.83 Hz)
      const ambientGain = ctx.createGain()
      ambientGain.gain.value = 0.22
      const droneFilter = ctx.createBiquadFilter()
      droneFilter.type = 'lowpass'
      droneFilter.frequency.value = 260
      droneFilter.Q.value = 1.1
      droneFilter.connect(ambientGain)
      ambientGain.connect(master)
      this.ambientGain = ambientGain
      this.droneFilter = droneFilter

      const freqs = [
        { hz: 55.0, type: 'sine' as OscillatorType, gain: 0.42 },
        { hz: 73.42, type: 'triangle' as OscillatorType, gain: 0.28 },
        { hz: 110.18, type: 'sine' as OscillatorType, gain: 0.2 },
        { hz: 220.0, type: 'sine' as OscillatorType, gain: 0.08 },
      ]
      for (const f of freqs) {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = f.type
        osc.frequency.value = f.hz
        g.gain.value = f.gain
        osc.connect(g)
        g.connect(droneFilter)
        osc.start()
      }

      // Slow organic LFO breathing on the cosmic drone filter
      const lfo = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      lfo.frequency.value = 0.085
      lfoGain.gain.value = 75
      lfo.connect(lfoGain)
      lfoGain.connect(droneFilter.frequency)
      lfo.start()

      // Layer 2: Continuous Warm Phoenix Fire Bed (bandpass noise modulated by live fireIntensity)
      const fireSrc = ctx.createBufferSource()
      fireSrc.buffer = buf
      fireSrc.loop = true
      const fireFilter = ctx.createBiquadFilter()
      fireFilter.type = 'bandpass'
      fireFilter.frequency.value = 340
      fireFilter.Q.value = 0.72
      const fireBedGain = ctx.createGain()
      fireBedGain.gain.value = 0.08

      fireSrc.connect(fireFilter)
      fireFilter.connect(fireBedGain)
      fireBedGain.connect(master)
      fireSrc.start()

      this.fireFilter = fireFilter
      this.fireBedGain = fireBedGain

      // Gentle stochastic ember crackle pops when enabled & Phoenix fire is active
      this.crackleTimer = window.setInterval(() => {
        if (!this.enabled || !this.ctx || !this.masterGain || this.currentFireLevel < 0.15) return
        if (Math.random() > 0.46) return
        this.spawnEmberCrackle(this.currentFireLevel)
      }, 240)

      return ctx
    } catch {
      return null
    }
  }

  private spawnEmberCrackle(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuffer

    const hp = this.ctx.createBiquadFilter()
    hp.type = 'bandpass'
    hp.frequency.value = 1800 + Math.random() * 2600
    hp.Q.value = 3.2

    const g = this.ctx.createGain()
    const peak = 0.032 * Math.min(1.2, intensity) * (0.4 + Math.random() * 0.6)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0005, peak), now + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045 + Math.random() * 0.05)

    src.connect(hp)
    hp.connect(g)
    g.connect(this.masterGain)
    src.start(now, Math.random() * 2.5, 0.11)
  }

  public async toggle(): Promise<void> {
    if (this.enabled) {
      this.disable()
    } else {
      await this.enable()
    }
  }

  public async enable(): Promise<void> {
    const ctx = this.ensureContext()
    if (!ctx || !this.masterGain) return

    if (ctx.state === 'suspended') {
      await ctx.resume()
    }

    this.enabled = true
    const now = ctx.currentTime
    this.masterGain.gain.cancelScheduledValues(now)
    this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now)
    this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.85, now + 0.65)
    this.playUiCue('activate')
    this.notify()
  }

  public disable(): void {
    this.enabled = false
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime
      this.masterGain.gain.cancelScheduledValues(now)
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now)
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.45)
    }
    this.notify()
  }

  public setVolume(next: number): void {
    const clamped = Math.max(0.05, Math.min(1.0, next))
    this.volume = clamped
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_VOL_KEY, String(clamped))
    }
    if (this.enabled && this.ctx && this.masterGain) {
      const now = this.ctx.currentTime
      this.masterGain.gain.cancelScheduledValues(now)
      this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.85, now + 0.12)
    }
    this.notify()
  }

  private lastIntroProgress = 1

  /**
   * Synchronizes real-time sound layers directly with PhoenixEngine 3D animation telemetry.
   * Smoothly adapts cosmic drone, convergence resonance, awakening shimmer, and fiery
   * portal swell during the scroll-into-Phoenix intro — never interrupts on reverse scroll.
   */
  public syncTelemetry(frame: AudioTelemetryFrame): void {
    this.currentFireLevel = frame.isVisible ? frame.fireIntensity : 0.06
    if (!this.enabled || !this.ctx || !this.fireBedGain || !this.fireFilter || !this.droneFilter) {
      return
    }

    const now = this.ctx.currentTime
    const inIntro = Boolean(frame.inIntroZone && (frame.introProgress ?? 1) < 0.99)
    const ip = frame.introProgress ?? 1

    if (inIntro) {
      // Smooth continuous modulation across Scenes 1..6 (bidirectional-safe via setTargetAtTime)
      const portalSwell = Math.sin(Math.max(0, Math.min(1, (ip - 0.68) / 0.31)) * Math.PI)
      const targetFireGain = 0.025 + Math.min(0.22, frame.fireIntensity * 0.11 + portalSwell * 0.14)
      const targetFireFreq = 180 + ip * 380 + portalSwell * 420
      this.fireBedGain.gain.setTargetAtTime(targetFireGain, now, 0.2)
      this.fireFilter.frequency.setTargetAtTime(targetFireFreq, now, 0.18)

      const targetDroneCutoff = 170 + ip * 290 + portalSwell * 160
      this.droneFilter.frequency.setTargetAtTime(targetDroneCutoff, now, 0.35)

      if (this.ambientGain) {
        const targetAmbient = 0.21 + portalSwell * 0.09
        this.ambientGain.gain.setTargetAtTime(targetAmbient, now, 0.4)
      }

      // Forward-only threshold cues with cooldown so reverse scrolling never restarts or stutters audio
      const scrollingForward = ip > this.lastIntroProgress + 0.002
      if (scrollingForward) {
        if (this.lastIntroProgress < 0.44 && ip >= 0.44 && now - this.lastIgnitionAt > 2.2) {
          this.lastIgnitionAt = now
          this.playIgnitionSurge(0.75, true)
        } else if (this.lastIntroProgress < 0.78 && ip >= 0.78 && now - this.lastIgnitionAt > 2.2) {
          this.lastIgnitionAt = now
          this.playIgnitionSurge(1.05, false)
        }
      }
      this.lastIntroProgress = ip
    } else {
      this.lastIntroProgress = 1
      const targetFireGain = frame.isVisible ? 0.045 + Math.min(0.18, frame.fireIntensity * 0.12) : 0.014
      const targetFireFreq = frame.isVisible ? 260 + frame.fireIntensity * 320 + frame.wingEnergy * 180 : 190
      this.fireBedGain.gain.setTargetAtTime(targetFireGain, now, 0.18)
      this.fireFilter.frequency.setTargetAtTime(targetFireFreq, now, 0.16)

      const targetDroneCutoff = frame.sceneId === 'rebirth' ? 420 : frame.sceneId === 'hero' ? 300 : 210
      this.droneFilter.frequency.setTargetAtTime(targetDroneCutoff, now, 0.45)

      if (this.ambientGain) {
        const targetAmbient = frame.sceneId === 'rebirth' ? 0.27 : frame.sceneId === 'hero' ? 0.23 : 0.16
        this.ambientGain.gain.setTargetAtTime(targetAmbient, now, 0.55)
      }

      // Fire burst & ethereal harmonic Phoenix resonance on Rebirth / takeoff surges
      if (frame.ignitionTrigger > 0.45 && now - this.lastIgnitionAt > 1.8) {
        this.lastIgnitionAt = now
        this.playIgnitionSurge(frame.ignitionTrigger, frame.sceneId === 'rebirth')
      }
    }

    // Synchronized aerodynamic wingbeat whoosh on actual downward wing strokes
    if (frame.wingBeatTrigger > 0.2 && now - this.lastWhooshAt > 0.5) {
      this.lastWhooshAt = now
      this.playWingbeatWhoosh(frame.wingBeatTrigger)
    }
  }

  private playWingbeatWhoosh(strength: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuffer

    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.4
    filter.frequency.setValueAtTime(140, now)
    filter.frequency.exponentialRampToValueAtTime(480 + strength * 220, now + 0.14)
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.46)

    const gain = this.ctx.createGain()
    const peak = 0.13 * Math.min(1.0, strength)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(peak, now + 0.11)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48)

    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain)
    src.start(now, Math.random() * 1.8, 0.52)
  }

  public playIgnitionSurge(strength = 0.9, withPhoenixResonance = false): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime

    // Low warm fire swell
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(180, now)
    lp.frequency.exponentialRampToValueAtTime(980, now + 0.35)
    lp.frequency.exponentialRampToValueAtTime(220, now + 1.35)

    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.18 * Math.min(1.1, strength), now + 0.25)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.45)

    src.connect(lp)
    lp.connect(g)
    g.connect(this.masterGain)
    src.start(now, Math.random() * 1.2, 1.5)

      // Ethereal golden harmonic chord shimmer (D4 + A4 + F#5) during Rebirth climax
    if (withPhoenixResonance) {
      const notes = [293.66, 440.0, 587.33]
      notes.forEach((hz, i) => {
        if (!this.ctx || !this.masterGain) return
        const osc = this.ctx.createOscillator()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(hz * 0.985, now)
        osc.frequency.exponentialRampToValueAtTime(hz, now + 0.65)
        const og = this.ctx.createGain()
        og.gain.setValueAtTime(0.0001, now + i * 0.06)
        og.gain.linearRampToValueAtTime(0.036 / (i + 1), now + 0.45 + i * 0.08)
        og.gain.exponentialRampToValueAtTime(0.0001, now + 2.4)
        osc.connect(og)
        og.connect(this.masterGain)
        osc.start(now + i * 0.06)
        osc.stop(now + 2.5)
      })
    }
  }

  private lastLoadingMilestone = -1

  /**
   * Subtle procedural loading ambience for THE AWAKENING.
   * Strictly silent unless the visitor has explicitly enabled audio via AudioControl.
   */
  public syncLoadingProgress(progressNorm: number, isLoading: boolean): void {
    const p = Math.max(0, Math.min(1, progressNorm))
    if (!isLoading) {
      this.lastLoadingMilestone = -1
      return
    }

    this.currentFireLevel = 0.14 + p * 0.52
    if (!this.enabled || !this.ctx || !this.masterGain || !this.droneFilter || !this.fireBedGain || !this.fireFilter) {
      return
    }

    const now = this.ctx.currentTime
    // Gradually open the deep cosmic drone and soft ember crackle bed as energy builds
    this.droneFilter.frequency.setTargetAtTime(145 + p * 230, now, 0.35)
    this.fireBedGain.gain.setTargetAtTime(0.018 + p * 0.095, now, 0.28)
    this.fireFilter.frequency.setTargetAtTime(190 + p * 280, now, 0.25)

    // Soft energy pulses & subtle feather air movement at real loading milestones
    const milestone = p >= 0.78 ? 3 : p >= 0.5 ? 2 : p >= 0.22 ? 1 : 0
    if (milestone > this.lastLoadingMilestone && milestone > 0) {
      this.lastLoadingMilestone = milestone
      this.playLoadingPulse(milestone)
    }
  }

  private playLoadingPulse(milestone: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime

    // Soft celestial harmonic pulse
    const baseHz = milestone === 1 ? 146.83 : milestone === 2 ? 220.0 : 293.66
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(baseHz, now)
    osc.frequency.exponentialRampToValueAtTime(baseHz * 1.015, now + 0.6)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.032, now + 0.14)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95)
    osc.connect(g)
    g.connect(this.masterGain)
    osc.start(now)
    osc.stop(now + 1.0)

    // Delicate feather-drift air shimmer
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(420 + milestone * 160, now)
    bp.frequency.exponentialRampToValueAtTime(880 + milestone * 220, now + 0.32)
    bp.Q.value = 1.8
    const ng = this.ctx.createGain()
    ng.gain.setValueAtTime(0.0001, now)
    ng.gain.linearRampToValueAtTime(0.042, now + 0.12)
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.45)
    src.connect(bp)
    bp.connect(ng)
    ng.connect(this.masterGain)
    src.start(now, Math.random() * 1.5, 0.5)
  }

  /**
   * Controlled cinematic Phoenix awakening climax when critical loading completes.
   * Strictly silent unless audio is explicitly enabled by the visitor.
   */
  public playAwakeningClimax(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime

    // Warm wing-opening fire surge
    this.playIgnitionSurge(0.85, false)

    // Luminous mythical D-major/fifth awakening resonance
    const chord = [146.83, 293.66, 440.0, 587.33, 659.25]
    chord.forEach((hz, idx) => {
      if (!this.ctx || !this.masterGain) return
      const osc = this.ctx.createOscillator()
      osc.type = idx < 2 ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(hz * 0.992, now + idx * 0.04)
      osc.frequency.exponentialRampToValueAtTime(hz, now + 0.55 + idx * 0.04)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now + idx * 0.04)
      g.gain.linearRampToValueAtTime(0.042 / (1 + idx * 0.45), now + 0.28 + idx * 0.06)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.3)
      osc.connect(g)
      g.connect(this.masterGain)
      osc.start(now + idx * 0.04)
      osc.stop(now + 2.4)
    })
  }

  /**
   * Subtle, cinema-grade UI tactile acoustic cue (primary CTAs, chapter jumps, audio toggle).
   * Intentionally never triggered on generic pointer hover to preserve luxury restraint.
   */
  public playUiCue(kind: 'cta' | 'chapter' | 'activate' = 'cta'): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return
    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = 'sine'

    if (kind === 'chapter') {
      osc.frequency.setValueAtTime(220, now)
      osc.frequency.exponentialRampToValueAtTime(329.63, now + 0.14)
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.04, now + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28)
    } else if (kind === 'activate') {
      osc.frequency.setValueAtTime(293.66, now)
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.24)
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.045, now + 0.04)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55)
    } else {
      osc.frequency.setValueAtTime(329.63, now)
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.12)
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.048, now + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24)
    }

    osc.connect(g)
    g.connect(this.masterGain)
    osc.start(now)
    osc.stop(now + 0.6)
  }

  public dispose(): void {
    window.clearInterval(this.crackleTimer)
    this.ctx?.close().catch(() => {})
    this.ctx = null
    this.masterGain = null
    this.ambientGain = null
    this.fireBedGain = null
    this.fireFilter = null
    this.droneFilter = null
  }
}

export const soundEngine = new MokshaSoundEngine()
