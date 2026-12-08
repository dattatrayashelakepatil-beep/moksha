import type { AudioTelemetryFrame } from './PhoenixEngine'
import type { FeatherPhaseId } from './GoldenFeatherTransition'

const STORAGE_VOL_KEY = 'moksha_x_audio_volume'
const STORAGE_PREF_KEY = 'moksha_x_audio_pref'

export type AudioCategoryId =
  | 'ambience'
  | 'phoenix'
  | 'flight'
  | 'tunnel'
  | 'crystals'
  | 'transitions'
  | 'interface'

export interface CinematicAudioMixState {
  stage:
    | 'particles'
    | 'formation'
    | 'awakening'
    | 'tunnel'
    | 'final-light'
    | 'website'
    | 'rebirth'
  /** Deep atmospheric ambience & warm sub-drone (0..1) */
  ambienceGain: number
  /** Rising harmonic pad & particle convergence shimmer (0..1) */
  formationRiseGain: number
  /** Spatial wind & directional airflow (0..1) */
  flightWindGain: number
  /** Spatial wind bandpass center frequency (Hz) */
  flightWindFreq: number
  /** Enormous multidimensional tunnel resonance & rising orchestral layer (0..1) */
  tunnelOrchestralGain: number
  /** Final golden light crescendo & warm orchestral resolution (0..1) */
  finalCrescendoGain: number
  /** Warm fire & ember bed (0..1) */
  fireBedGain: number
  /** Drone lowpass filter cutoff (Hz) */
  droneFilterHz: number
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 1e-6))
  return t * t * (3 - 2 * t)
}

/**
 * Pure, deterministic audio mixing calculator mapping the master GSAP timeline
 * and 3D telemetry into balanced category gain & filter envelopes.
 *
 * Enforces the required mixing hierarchy:
 * - Background ambience: very subtle.
 * - Musical atmosphere: moderate.
 * - Main cinematic moments: strong but controlled.
 * - Website mode (after cinematic sequence): quiet and restrained.
 */
export function computeCinematicAudioMix(frame: {
  inJourneyZone: boolean
  journeyProgress: number
  fireIntensity: number
  wingEnergy: number
  speedNorm?: number
  tunnelSpeedFactor?: number
  cameraRoll?: number
  finalLightProgress?: number
  featherProgress?: number
  sceneId: string
}): CinematicAudioMixState {
  const p = clamp01(frame.journeyProgress)
  const speed = clamp01(frame.speedNorm ?? 0.35)
  const tunnelSpeed = Math.max(0.5, Math.min(2.0, frame.tunnelSpeedFactor ?? 1.0))
  const bankAbs = Math.min(1, Math.abs(frame.cameraRoll ?? 0) * 3.5)

  if (!frame.inJourneyZone || p >= 0.992) {
    const isRebirth = frame.sceneId === 'rebirth'
    const isHero = frame.sceneId === 'hero'
    return {
      stage: isRebirth ? 'rebirth' : 'website',
      ambienceGain: isRebirth ? 0.22 : isHero ? 0.14 : 0.08,
      formationRiseGain: isRebirth ? 0.12 : 0.01,
      flightWindGain: isRebirth ? 0.08 : 0.015,
      flightWindFreq: isRebirth ? 360 : 210,
      tunnelOrchestralGain: isRebirth ? 0.16 : 0.0,
      finalCrescendoGain: isRebirth ? 0.18 : 0.0,
      fireBedGain: isRebirth ? 0.11 : isHero ? 0.055 : 0.018,
      droneFilterHz: isRebirth ? 390 : isHero ? 260 : 175,
    }
  }

  // Stage classification along the master 7-chapter journey
  const stage: CinematicAudioMixState['stage'] =
    p < 0.12
      ? 'particles'
      : p < 0.30
        ? 'formation'
        : p < 0.42
          ? 'awakening'
          : p < 0.80
            ? 'tunnel'
            : 'final-light'

  // 1. Particle Universe & Phoenix Formation (0.00 -> 0.32):
  // Subtle opening ambience -> gradually rising harmonic convergence sound
  const formationBuild = smoothstep(0.04, 0.29, p) * (1 - smoothstep(0.32, 0.44, p))
  const awakeningSurge = smoothstep(0.26, 0.36, p) * (1 - smoothstep(0.42, 0.56, p))

  // 2. Multidimensional Tunnel (0.38 -> 0.84):
  // Deep spatial wind, layered atmospheric drones, subtle rising orchestral textures
  const tunnelEnvelope = smoothstep(0.36, 0.48, p) * (1 - smoothstep(0.84, 0.96, p))
  const tunnelProgression = smoothstep(0.40, 0.82, p)

  // 3. Final Light Approach & Website Reveal (0.78 -> 0.99):
  // Controlled musical crescendo -> warm golden orchestral resolution -> smooth quiet website handoff
  const finalCrescendo =
    smoothstep(0.76, 0.93, p) * (1 - smoothstep(0.955, 0.992, p) * 0.72)
  const websiteQuieting = 1 - smoothstep(0.95, 0.992, p) * 0.55

  const ambienceGain =
    (0.12 + formationBuild * 0.08 + tunnelEnvelope * 0.11 + finalCrescendo * 0.12) *
    websiteQuieting

  const formationRiseGain = Math.min(0.24, formationBuild * 0.22 + awakeningSurge * 0.14)

  const flightWindGain =
    (0.02 +
      awakeningSurge * 0.11 +
      tunnelEnvelope * (0.10 + speed * 0.09 + (tunnelSpeed - 1) * 0.06) +
      finalCrescendo * 0.11 +
      bankAbs * 0.04) *
    websiteQuieting

  const flightWindFreq =
    190 +
    formationBuild * 140 +
    tunnelEnvelope * (180 + tunnelProgression * 240 + (tunnelSpeed - 1) * 160) +
    bankAbs * 130 +
    finalCrescendo * 260

  const tunnelOrchestralGain = Math.min(
    0.28,
    tunnelEnvelope * (0.11 + tunnelProgression * 0.14) + awakeningSurge * 0.08
  )

  const finalCrescendoGain = Math.min(0.32, finalCrescendo * 0.30)

  const fireBedGain =
    (0.03 +
      formationBuild * 0.05 +
      awakeningSurge * 0.11 +
      tunnelEnvelope * 0.07 +
      finalCrescendo * 0.06) *
    websiteQuieting

  const droneFilterHz =
    155 +
    formationBuild * 150 +
    awakeningSurge * 140 +
    tunnelEnvelope * (130 + tunnelProgression * 180) +
    finalCrescendo * 260

  return {
    stage,
    ambienceGain,
    formationRiseGain,
    flightWindGain,
    flightWindFreq,
    tunnelOrchestralGain,
    finalCrescendoGain,
    fireBedGain,
    droneFilterHz,
  }
}

/**
 * Pure helper enforcing crystal rub sound throttling & cooldown (>= 165ms)
 * so pointer movement NEVER triggers audio on every mousemove event.
 */
export function shouldTriggerCrystalRubSound(
  nowMs: number,
  lastTriggerMs: number,
  cooldownMs = 165
): boolean {
  return nowMs - lastTriggerMs >= cooldownMs
}

/**
 * MOKSHA X — Central Cinematic Phoenix Audio Manager.
 *
 * Organized into 7 domain categories:
 * - `ambience`   : Deep atmospheric sub-drones, warm fire/ember bed, quiet website mode
 * - `phoenix`    : Particle formation rising shimmer, complete formation resonance, awakening & wingbeats
 * - `flight`     : Spatial wind, acceleration airflow, banking/turn directional air movement
 * - `tunnel`     : Enormous multidimensional tunnel resonance, rising orchestral fifths, sweeping whooshes
 * - `crystals`   : Throttled glass resonance, crystalline shimmer, dust dispersal, rising vein tone, completion chime
 * - `transitions`: Golden Feather arrival air movement, rotation swish, tip-to-shaft particle shimmer
 * - `interface`  : Final light orchestral crescendo & restrained UI navigation cues
 *
 * Strictly autoplay-compliant: never autoplays with sound; starts only after visitor explicitly enables it.
 * When enabled halfway through the journey, starts smoothly at the current scroll point.
 */
class MokshaSoundEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null

  // Continuous layer nodes
  private ambienceGainNode: GainNode | null = null
  private droneFilter: BiquadFilterNode | null = null
  private formationGainNode: GainNode | null = null
  private formationOscA: OscillatorNode | null = null
  private formationOscB: OscillatorNode | null = null
  private flightWindGainNode: GainNode | null = null
  private flightWindFilter: BiquadFilterNode | null = null
  private flightWindPanner: StereoPannerNode | null = null
  private tunnelOrchestralGainNode: GainNode | null = null
  private tunnelFilter: BiquadFilterNode | null = null
  private finalCrescendoGainNode: GainNode | null = null
  private fireBedGain: GainNode | null = null
  private fireFilter: BiquadFilterNode | null = null
  private noiseBuffer: AudioBuffer | null = null

  private crackleTimer = 0
  private lastWhooshAt = 0
  private lastIgnitionAt = 0
  private lastFormationResonanceAt = 0
  private lastTakeoffAt = 0
  private lastTunnelSweepAt = 0
  private lastFinalResolutionAt = 0
  private lastCrystalRubMs = -1000
  private lastCrystalChimeMs = -2000
  private lastFeatherCueAt = 0
  private lastBankWhooshAt = 0

  private enabled = false
  private volume = 0.58
  private currentFireLevel = 0.5
  private lastJourneyProgress = 0
  private lastFeatherPhase: FeatherPhaseId = 'idle'
  private hasSyncedInitialScroll = false
  private currentMixState: CinematicAudioMixState = computeCinematicAudioMix({
    inJourneyZone: true,
    journeyProgress: 0,
    fireIntensity: 0.4,
    wingEnergy: 0,
    sceneId: 'hero',
  })
  private listeners = new Set<() => void>()

  constructor() {
    if (typeof window !== 'undefined') {
      const savedVol = Number(window.localStorage.getItem(STORAGE_VOL_KEY))
      if (Number.isFinite(savedVol) && savedVol >= 0.05 && savedVol <= 1.0) {
        this.volume = savedVol
      }
      // Pause audio cleanly if the browser tab is hidden or experience is closed
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return
        if (document.hidden) {
          this.ctx.suspend().catch(() => {})
        } else if (this.enabled) {
          this.ctx.resume().catch(() => {})
        }
      })
      window.addEventListener('pagehide', () => {
        this.ctx?.suspend().catch(() => {})
      })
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

  public getMixState(): CinematicAudioMixState {
    return this.currentMixState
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

      // Gentle mastering compressor on the master bus to prevent clipping & sudden volume jumps
      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -14
      compressor.knee.value = 18
      compressor.ratio.value = 3.5
      compressor.attack.value = 0.008
      compressor.release.value = 0.24
      compressor.connect(ctx.destination)

      const master = ctx.createGain()
      master.gain.value = 0.0001
      master.connect(compressor)
      this.masterGain = master

      // 3-second seamless pink/brown-weighted noise buffer for organic fire, spatial wind & crystal dust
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

      // 1. AMBIENCE: Deep Cosmic Sub-Drone & Warm Atmospheric Pad (D2=73.42, A2=110, D3=146.83)
      const ambienceGain = ctx.createGain()
      ambienceGain.gain.value = 0.14
      const droneFilter = ctx.createBiquadFilter()
      droneFilter.type = 'lowpass'
      droneFilter.frequency.value = 220
      droneFilter.Q.value = 1.05
      droneFilter.connect(ambienceGain)
      ambienceGain.connect(master)
      this.ambienceGainNode = ambienceGain
      this.droneFilter = droneFilter

      const droneVoices = [
        { hz: 73.42, type: 'sine' as OscillatorType, gain: 0.38 },
        { hz: 110.0, type: 'triangle' as OscillatorType, gain: 0.24 },
        { hz: 146.83, type: 'sine' as OscillatorType, gain: 0.18 },
        { hz: 220.0, type: 'sine' as OscillatorType, gain: 0.07 },
      ]
      for (const f of droneVoices) {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = f.type
        osc.frequency.value = f.hz
        g.gain.value = f.gain
        osc.connect(g)
        g.connect(droneFilter)
        osc.start()
      }

      const lfo = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      lfo.frequency.value = 0.08
      lfoGain.gain.value = 55
      lfo.connect(lfoGain)
      lfoGain.connect(droneFilter.frequency)
      lfo.start()

      // 2. PHOENIX FORMATION: Rising Harmonic Convergence Layer (smooth pitch & gain glide with formation progress)
      const formationGain = ctx.createGain()
      formationGain.gain.value = 0.0001
      const formationFilter = ctx.createBiquadFilter()
      formationFilter.type = 'lowpass'
      formationFilter.frequency.value = 640
      formationFilter.connect(formationGain)
      formationGain.connect(master)
      this.formationGainNode = formationGain

      const formOscA = ctx.createOscillator()
      const formOscB = ctx.createOscillator()
      formOscA.type = 'sine'
      formOscB.type = 'triangle'
      formOscA.frequency.value = 146.83 // D3 rising toward A3/D4
      formOscB.frequency.value = 220.0
      const formSubGainB = ctx.createGain()
      formSubGainB.gain.value = 0.45
      formOscA.connect(formationFilter)
      formOscB.connect(formSubGainB)
      formSubGainB.connect(formationFilter)
      formOscA.start()
      formOscB.start()
      this.formationOscA = formOscA
      this.formationOscB = formOscB

      // 3. FLIGHT & TUNNEL SPATIAL WIND: Bandpass noise + stereo air movement panner
      const windSrc = ctx.createBufferSource()
      windSrc.buffer = buf
      windSrc.loop = true
      const windFilter = ctx.createBiquadFilter()
      windFilter.type = 'bandpass'
      windFilter.frequency.value = 260
      windFilter.Q.value = 1.35
      const windGain = ctx.createGain()
      windGain.gain.value = 0.02
      windSrc.connect(windFilter)
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner()
        windFilter.connect(panner)
        panner.connect(windGain)
        this.flightWindPanner = panner
      } else {
        windFilter.connect(windGain)
      }
      windGain.connect(master)
      windSrc.start()
      this.flightWindFilter = windFilter
      this.flightWindGainNode = windGain

      // 4. MULTIDIMENSIONAL TUNNEL: Deep Spatial Orchestral Texture (D3 + A3 + E4 + F#4 warm fifths/ninths)
      const tunnelGain = ctx.createGain()
      tunnelGain.gain.value = 0.0001
      const tunnelFilter = ctx.createBiquadFilter()
      tunnelFilter.type = 'lowpass'
      tunnelFilter.frequency.value = 480
      tunnelFilter.connect(tunnelGain)
      tunnelGain.connect(master)
      this.tunnelOrchestralGainNode = tunnelGain
      this.tunnelFilter = tunnelFilter

      const tunnelChord = [146.83, 220.0, 329.63, 369.99]
      tunnelChord.forEach((hz, idx) => {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine'
        osc.frequency.value = hz
        g.gain.value = 0.22 / (1 + idx * 0.35)
        osc.connect(g)
        g.connect(tunnelFilter)
        osc.start()
      })

      // 5. FINAL LIGHT CRESCENDO: Golden Orchestral Resolution Layer (D4 + F#4 + A4 + E5)
      const crescendoGain = ctx.createGain()
      crescendoGain.gain.value = 0.0001
      const crescendoFilter = ctx.createBiquadFilter()
      crescendoFilter.type = 'lowpass'
      crescendoFilter.frequency.value = 920
      crescendoFilter.connect(crescendoGain)
      crescendoGain.connect(master)
      this.finalCrescendoGainNode = crescendoGain

      const crescendoNotes = [293.66, 369.99, 440.0, 659.25]
      crescendoNotes.forEach((hz, idx) => {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = hz
        g.gain.value = 0.24 / (1 + idx * 0.3)
        osc.connect(g)
        g.connect(crescendoFilter)
        osc.start()
      })

      // 6. NATURAL FIRE & EMBER BED
      const fireSrc = ctx.createBufferSource()
      fireSrc.buffer = buf
      fireSrc.loop = true
      const fireFilter = ctx.createBiquadFilter()
      fireFilter.type = 'bandpass'
      fireFilter.frequency.value = 340
      fireFilter.Q.value = 0.75
      const fireBedGain = ctx.createGain()
      fireBedGain.gain.value = 0.04

      fireSrc.connect(fireFilter)
      fireFilter.connect(fireBedGain)
      fireBedGain.connect(master)
      fireSrc.start()

      this.fireFilter = fireFilter
      this.fireBedGain = fireBedGain

      this.crackleTimer = window.setInterval(() => {
        if (!this.enabled || !this.ctx || !this.masterGain || this.currentFireLevel < 0.16) return
        if (Math.random() > 0.42) return
        this.spawnEmberCrackle(this.currentFireLevel)
      }, 260)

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
    hp.frequency.value = 1800 + Math.random() * 2400
    hp.Q.value = 3.2

    const g = this.ctx.createGain()
    const peak = 0.026 * Math.min(1.1, intensity) * (0.4 + Math.random() * 0.6)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0004, peak), now + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045 + Math.random() * 0.045)

    src.connect(hp)
    hp.connect(g)
    g.connect(this.masterGain)
    src.start(now, Math.random() * 2.5, 0.1)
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

    // Start smoothly at current scroll position when enabled halfway through the journey!
    this.hasSyncedInitialScroll = false
    this.enabled = true
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_PREF_KEY, 'on')
    }
    const now = ctx.currentTime
    this.masterGain.gain.cancelScheduledValues(now)
    this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now)
    this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.85, now + 0.55)
    this.playUiCue('activate')
    this.notify()
  }

  public disable(): void {
    this.enabled = false
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_PREF_KEY, 'off')
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime
      this.masterGain.gain.cancelScheduledValues(now)
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now)
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.25)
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
      this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.85, now + 0.1)
    }
    this.notify()
  }

  /**
   * Synchronizes real-time sound layers with the master GSAP timeline & PhoenixEngine telemetry.
   * Uses smooth gain transitions (`setTargetAtTime`) and forward-only threshold gates with cooldowns
   * so forward scrolling, reverse scrolling, rapid scrolling, and halfway audio activation never
   * cause overlapping or repeated sound effects.
   */
  public syncTelemetry(frame: AudioTelemetryFrame): void {
    const p = frame.journeyProgress ?? 1
    const inJourney = Boolean(frame.inJourneyZone && p < 0.995)

    // Keep track of scroll position even while muted so enabling audio halfway starts at the right point
    if (!this.hasSyncedInitialScroll) {
      this.lastJourneyProgress = p
      this. lastFeatherPhase = frame.featherPhase ?? 'idle'
      this.hasSyncedInitialScroll = true
    }

    const mix = computeCinematicAudioMix({
      inJourneyZone: inJourney,
      journeyProgress: p,
      fireIntensity: frame.fireIntensity,
      wingEnergy: frame.wingEnergy,
      speedNorm: frame.speedNorm,
      tunnelSpeedFactor: frame.tunnelSpeedFactor,
      cameraRoll: frame.cameraRoll,
      finalLightProgress: frame.finalLightProgress,
      featherProgress: frame.featherProgress,
      sceneId: frame.sceneId,
    })
    this.currentMixState = mix
    this.currentFireLevel = frame.isVisible ? mix.fireBedGain * 5.0 : 0.05

    if (!this.enabled || !this.ctx || !this.masterGain) {
      this.lastJourneyProgress = p
      this.lastFeatherPhase = frame.featherPhase ?? 'idle'
      return
    }

    const now = this.ctx.currentTime

    // 1. Apply continuous smooth gain & filter automation across all layers
    this.ambienceGainNode?.gain.setTargetAtTime(mix.ambienceGain, now, 0.35)
    this.droneFilter?.frequency.setTargetAtTime(mix.droneFilterHz, now, 0.35)
    this.formationGainNode?.gain.setTargetAtTime(mix.formationRiseGain, now, 0.25)
    if (this.formationOscA && this.formationOscB && inJourney && p < 0.42) {
      const formNorm = clamp01((p - 0.04) / 0.26)
      this.formationOscA.frequency.setTargetAtTime(146.83 + formNorm * 73.17, now, 0.22)
      this.formationOscB.frequency.setTargetAtTime(220.0 + formNorm * 110.0, now, 0.22)
    }
    this.flightWindGainNode?.gain.setTargetAtTime(mix.flightWindGain, now, 0.22)
    this.flightWindFilter?.frequency.setTargetAtTime(mix.flightWindFreq, now, 0.2)
    if (this.flightWindPanner) {
      const pan = Math.max(-0.65, Math.min(0.65, (frame.cameraRoll ?? 0) * 2.2))
      this.flightWindPanner.pan.setTargetAtTime(pan, now, 0.18)
    }
    this.tunnelOrchestralGainNode?.gain.setTargetAtTime(mix.tunnelOrchestralGain, now, 0.35)
    if (this.tunnelFilter) {
      const tunnelOpen = 380 + clamp01((p - 0.38) / 0.48) * 520
      this.tunnelFilter.frequency.setTargetAtTime(tunnelOpen, now, 0.3)
    }
    this.finalCrescendoGainNode?.gain.setTargetAtTime(mix.finalCrescendoGain, now, 0.32)
    this.fireBedGain?.gain.setTargetAtTime(mix.fireBedGain, now, 0.22)
    this.fireFilter?.frequency.setTargetAtTime(220 + mix.fireBedGain * 2400, now, 0.2)

    // 2. Forward-scroll milestone events (with strict cooldowns so reverse/rapid scrolling never overlaps)
    const deltaP = p - this.lastJourneyProgress
    const scrollingForward = inJourney && deltaP > 0.0008 && deltaP < 0.18

    if (scrollingForward) {
      // Milestone A: Complete Phoenix particle formation resonance (p crosses 0.275)
      if (
        this.lastJourneyProgress < 0.275 &&
        p >= 0.275 &&
        now - this.lastFormationResonanceAt > 2.4
      ) {
        this.lastFormationResonanceAt = now
        this.playFormationCompleteResonance()
      }

      // Milestone B: Phoenix Awakening & Takeoff impact + rising atmospheric whoosh (p crosses 0.325)
      if (this.lastJourneyProgress < 0.325 && p >= 0.325 && now - this.lastTakeoffAt > 2.5) {
        this.lastTakeoffAt = now
        this.playTakeoffImpactAndWhoosh()
      }

      // Milestone C: Multidimensional Tunnel sweeping spatial whoosh during high-speed travel
      if (
        ((this.lastJourneyProgress < 0.44 && p >= 0.44) ||
          (this.lastJourneyProgress < 0.64 && p >= 0.64)) &&
        now - this.lastTunnelSweepAt > 2.2
      ) {
        this.lastTunnelSweepAt = now
        this.playTunnelSpatialSweep(frame.tunnelSpeedFactor ?? 1.2)
      }

      // Milestone D: Final Light Sustained Golden Musical Resolution (p crosses 0.915)
      if (
        this.lastJourneyProgress < 0.915 &&
        p >= 0.915 &&
        now - this.lastFinalResolutionAt > 3.2
      ) {
        this.lastFinalResolutionAt = now
        this.playFinalGoldenResolution()
      }
    }

    // 3. Banking & turns directional air movement
    if (
      inJourney &&
      Math.abs(frame.cameraRoll ?? 0) > 0.12 &&
      now - this.lastBankWhooshAt > 1.4
    ) {
      this.lastBankWhooshAt = now
      this.playDirectionalBankAir(frame.cameraRoll ?? 0)
    }

    // 4. Synchronized deep, natural wingbeat sounds (only after Phoenix has formed, p >= 0.29)
    if (
      (!inJourney || p >= 0.29) &&
      frame.wingBeatTrigger > 0.22 &&
      now - this.lastWhooshAt > 0.58
    ) {
      this.lastWhooshAt = now
      // Vary pitch & timbre slightly on each wingstroke so it never sounds like a repeated loop
      this.playWingbeatWhoosh(frame.wingBeatTrigger)
    }

    // 5. Rebirth ignition surge when in the Rebirth climax section
    if (!inJourney && frame.ignitionTrigger > 0.45 && now - this.lastIgnitionAt > 2.0) {
      this.lastIgnitionAt = now
      this.playIgnitionSurge(frame.ignitionTrigger, frame.sceneId === 'rebirth')
    }

    // 6. Golden Feather Transition synchronized audio cues
    const featherPhase = frame.featherPhase ?? 'idle'
    if (featherPhase !== this.lastFeatherPhase) {
      if (featherPhase !== 'idle' && now - this.lastFeatherCueAt > 0.45) {
        this.lastFeatherCueAt = now
        this.playGoldenFeatherPhaseSound(featherPhase)
      }
      this.lastFeatherPhase = featherPhase
    }

    this.lastJourneyProgress = p
  }

  /**
   * Deep, restrained cinematic resonance when thousands of particles lock into the complete Phoenix form.
   */
  public playFormationCompleteResonance(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return
    const now = this.ctx.currentTime
    const notes = [73.42, 146.83, 220.0, 293.66]
    notes.forEach((hz, i) => {
      if (!this.ctx || !this.masterGain) return
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = i === 0 ? 'sine' : 'triangle'
      osc.frequency.setValueAtTime(hz * 0.99, now)
      osc.frequency.exponentialRampToValueAtTime(hz, now + 0.5)
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.055 / (1 + i * 0.45), now + 0.22)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9)
      osc.connect(g)
      g.connect(this.masterGain)
      osc.start(now)
      osc.stop(now + 2.0)
    })
  }

  /**
   * Controlled low-frequency cinematic impact + rising atmospheric whoosh during Phoenix takeoff.
   */
  public playTakeoffImpactAndWhoosh(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime

    // Controlled low-frequency sub impact (82 Hz -> 44 Hz)
    const subOsc = this.ctx.createOscillator()
    const subGain = this.ctx.createGain()
    subOsc.type = 'sine'
    subOsc.frequency.setValueAtTime(84, now)
    subOsc.frequency.exponentialRampToValueAtTime(42, now + 0.65)
    subGain.gain.setValueAtTime(0.0001, now)
    subGain.gain.linearRampToValueAtTime(0.14, now + 0.04)
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85)
    subOsc.connect(subGain)
    subGain.connect(this.masterGain)
    subOsc.start(now)
    subOsc.stop(now + 0.9)

    // Rising atmospheric takeoff whoosh
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.15
    bp.frequency.setValueAtTime(140, now)
    bp.frequency.exponentialRampToValueAtTime(760, now + 0.55)
    bp.frequency.exponentialRampToValueAtTime(240, now + 1.25)

    const wg = this.ctx.createGain()
    wg.gain.setValueAtTime(0.0001, now)
    wg.gain.linearRampToValueAtTime(0.12, now + 0.32)
    wg.gain.exponentialRampToValueAtTime(0.0001, now + 1.3)
    src.connect(bp)
    bp.connect(wg)
    wg.connect(this.masterGain)
    src.start(now, Math.random() * 1.2, 1.35)
  }

  /**
   * Deep, natural aerodynamic wingbeat with organic variation on each stroke.
   */
  private playWingbeatWhoosh(strength: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuffer

    const variation = 0.88 + Math.random() * 0.24
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.45
    filter.frequency.setValueAtTime(125 * variation, now)
    filter.frequency.exponentialRampToValueAtTime((420 + strength * 190) * variation, now + 0.14)
    filter.frequency.exponentialRampToValueAtTime(105 * variation, now + 0.48)

    const gain = this.ctx.createGain()
    const peak = 0.11 * Math.min(1.0, strength) * (0.85 + Math.random() * 0.25)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(peak, now + 0.11)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5)

    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain)
    src.start(now, Math.random() * 1.8, 0.54)
  }

  /**
   * Long sweeping spatial whoosh inside the multidimensional Phoenix tunnel.
   */
  private playTunnelSpatialSweep(speedFactor: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuffer

    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.6
    bp.frequency.setValueAtTime(180, now)
    bp.frequency.exponentialRampToValueAtTime(620 * Math.min(1.5, speedFactor), now + 0.55)
    bp.frequency.exponentialRampToValueAtTime(160, now + 1.45)

    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.085, now + 0.42)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5)

    src.connect(bp)
    bp.connect(g)
    g.connect(this.masterGain)
    src.start(now, Math.random() * 1.2, 1.55)
  }

  private playDirectionalBankAir(cameraRoll: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuffer

    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.8
    bp.frequency.setValueAtTime(240, now)
    bp.frequency.exponentialRampToValueAtTime(480 + Math.abs(cameraRoll) * 400, now + 0.25)
    bp.frequency.exponentialRampToValueAtTime(190, now + 0.65)

    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.055, now + 0.2)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.7)

    src.connect(bp)
    bp.connect(g)
    g.connect(this.masterGain)
    src.start(now, Math.random() * 1.5, 0.75)
  }

  /**
   * CRYSTAL INTERACTION — AMBER AWAKENING (Throttled rub resonance, crystalline shimmer & dust dispersal).
   * Strictly throttled with a 165ms cooldown so it never fires on every pointermove event!
   */
  public playCrystalRub(revealRatio: number, pointerSpeed = 20): boolean {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (!shouldTriggerCrystalRubSound(nowMs, this.lastCrystalRubMs, 165)) {
      return false
    }
    this.lastCrystalRubMs = nowMs

    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) {
      return false
    }

    const now = this.ctx.currentTime
    const r = clamp01(revealRatio)
    const speedFactor = Math.min(1.3, Math.max(0.6, pointerSpeed / 28))

    // 1. Subtle glass-like resonance + gentle rising metallic tone as golden veins illuminate
    const pentatonicScale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66]
    const index = Math.min(
      pentatonicScale.length - 1,
      Math.floor(r * (pentatonicScale.length - 0.01))
    )
    const baseHz = pentatonicScale[index] * (0.985 + Math.random() * 0.03)

    const glassOsc = this.ctx.createOscillator()
    const shimmerOsc = this.ctx.createOscillator()
    const glassGain = this.ctx.createGain()
    glassOsc.type = 'sine'
    shimmerOsc.type = 'triangle'
    glassOsc.frequency.setValueAtTime(baseHz, now)
    shimmerOsc.frequency.setValueAtTime(baseHz * 2.0, now)

    const tonePeak = 0.024 * speedFactor
    glassGain.gain.setValueAtTime(0.0001, now)
    glassGain.gain.linearRampToValueAtTime(tonePeak, now + 0.018)
    glassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34)

    const shimmerSubGain = this.ctx.createGain()
    shimmerSubGain.gain.value = 0.25
    glassOsc.connect(glassGain)
    shimmerOsc.connect(shimmerSubGain)
    shimmerSubGain.connect(glassGain)
    glassGain.connect(this.masterGain)

    glassOsc.start(now)
    shimmerOsc.start(now)
    glassOsc.stop(now + 0.36)
    shimmerOsc.stop(now + 0.36)

    // 2. Soft granular dust-dispersal sound
    const dustSrc = this.ctx.createBufferSource()
    dustSrc.buffer = this.noiseBuffer
    const dustFilter = this.ctx.createBiquadFilter()
    dustFilter.type = 'bandpass'
    dustFilter.frequency.value = 2100 + r * 950 + Math.random() * 400
    dustFilter.Q.value = 2.4
    const dustGain = this.ctx.createGain()
    dustGain.gain.setValueAtTime(0.0001, now)
    dustGain.gain.linearRampToValueAtTime(0.018 * speedFactor, now + 0.015)
    dustGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)

    dustSrc.connect(dustFilter)
    dustFilter.connect(dustGain)
    dustGain.connect(this.masterGain)
    dustSrc.start(now, Math.random() * 2.0, 0.16)

    return true
  }

  /**
   * Distinctive, elegant amber chime when a crystal's hidden performer identity is fully revealed.
   */
  public playCrystalRevealComplete(): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (nowMs - this.lastCrystalChimeMs < 450) return
    this.lastCrystalChimeMs = nowMs

    if (!this.enabled || !this.ctx || !this.masterGain) return
    const now = this.ctx.currentTime

    // Luminous Champagne-Gold D-major crystalline arpeggio (D5 -> F#5 -> A5 -> D6)
    const chimeNotes = [587.33, 739.99, 880.0, 1174.66]
    chimeNotes.forEach((hz, idx) => {
      if (!this.ctx || !this.masterGain) return
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = 'sine'
      const t0 = now + idx * 0.055
      osc.frequency.setValueAtTime(hz, t0)
      g.gain.setValueAtTime(0.0001, t0)
      g.gain.linearRampToValueAtTime(0.042 / (1 + idx * 0.25), t0 + 0.025)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.35)
      osc.connect(g)
      g.connect(this.masterGain)
      osc.start(t0)
      osc.stop(t0 + 1.4)
    })
  }

  /**
   * GOLDEN FEATHER TRANSITION AUDIO:
   * - Arrival: soft airy movement sound
   * - Rotation / Passage: delicate feather swish
   * - Disintegration: fine particle shimmer dissolving into next section's ambience
   */
  public playGoldenFeatherPhaseSound(phase: FeatherPhaseId): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime

    if (phase === 'arrival' || phase === 'rotation' || phase === 'passage') {
      // Soft airy feather movement & delicate rotation swish
      const src = this.ctx.createBufferSource()
      src.buffer = this.noiseBuffer
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.Q.value = 2.1
      const startHz = phase === 'arrival' ? 360 : 520
      const peakHz = phase === 'rotation' ? 980 : 760
      bp.frequency.setValueAtTime(startHz, now)
      bp.frequency.exponentialRampToValueAtTime(peakHz, now + 0.22)
      bp.frequency.exponentialRampToValueAtTime(280, now + 0.65)

      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.036, now + 0.14)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.68)

      src.connect(bp)
      bp.connect(g)
      g.connect(this.masterGain)
      src.start(now, Math.random() * 1.6, 0.72)
    } else if (phase === 'disintegration') {
      // Fine golden particle shimmer as barbs detach from tip to shaft
      const shimmerFreqs = [659.25, 880.0, 1174.66]
      shimmerFreqs.forEach((hz, idx) => {
        if (!this.ctx || !this.masterGain) return
        const osc = this.ctx.createOscillator()
        const g = this.ctx.createGain()
        osc.type = 'sine'
        const t0 = now + idx * 0.045
        osc.frequency.setValueAtTime(hz, t0)
        osc.frequency.exponentialRampToValueAtTime(hz * 1.02, t0 + 0.45)
        g.gain.setValueAtTime(0.0001, t0)
        g.gain.linearRampToValueAtTime(0.022 / (1 + idx * 0.3), t0 + 0.06)
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.75)
        osc.connect(g)
        g.connect(this.masterGain)
        osc.start(t0)
        osc.stop(t0 + 0.8)
      })
    }
  }

  /**
   * FINAL LIGHT & WEBSITE REVEAL — Sustained golden musical resolution as light fills the screen.
   */
  public playFinalGoldenResolution(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return
    const now = this.ctx.currentTime

    const resolutionChord = [146.83, 220.0, 293.66, 369.99, 440.0, 587.33]
    resolutionChord.forEach((hz, idx) => {
      if (!this.ctx || !this.masterGain) return
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = idx < 2 ? 'triangle' : 'sine'
      const t0 = now + idx * 0.05
      osc.frequency.setValueAtTime(hz * 0.994, t0)
      osc.frequency.exponentialRampToValueAtTime(hz, t0 + 0.55)
      g.gain.setValueAtTime(0.0001, t0)
      g.gain.linearRampToValueAtTime(0.044 / (1 + idx * 0.35), t0 + 0.32)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.6)
      osc.connect(g)
      g.connect(this.masterGain)
      osc.start(t0)
      osc.stop(t0 + 2.7)
    })
  }

  public playIgnitionSurge(strength = 0.9, withPhoenixResonance = false): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime

    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(180, now)
    lp.frequency.exponentialRampToValueAtTime(920, now + 0.35)
    lp.frequency.exponentialRampToValueAtTime(220, now + 1.35)

    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.15 * Math.min(1.1, strength), now + 0.25)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.45)

    src.connect(lp)
    lp.connect(g)
    g.connect(this.masterGain)
    src.start(now, Math.random() * 1.2, 1.5)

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
        og.gain.linearRampToValueAtTime(0.034 / (i + 1), now + 0.45 + i * 0.08)
        og.gain.exponentialRampToValueAtTime(0.0001, now + 2.3)
        osc.connect(og)
        og.connect(this.masterGain)
        osc.start(now + i * 0.06)
        osc.stop(now + 2.4)
      })
    }
  }

  private lastLoadingMilestone = -1

  public syncLoadingProgress(progressNorm: number, isLoading: boolean): void {
    const p = Math.max(0, Math.min(1, progressNorm))
    if (!isLoading) {
      this.lastLoadingMilestone = -1
      return
    }

    this.currentFireLevel = 0.14 + p * 0.45
    if (
      !this.enabled ||
      !this.ctx ||
      !this.masterGain ||
      !this.droneFilter ||
      !this.fireBedGain ||
      !this.fireFilter
    ) {
      return
    }

    const now = this.ctx.currentTime
    this.droneFilter.frequency.setTargetAtTime(145 + p * 210, now, 0.35)
    this.fireBedGain.gain.setTargetAtTime(0.018 + p * 0.08, now, 0.28)
    this.fireFilter.frequency.setTargetAtTime(190 + p * 260, now, 0.25)

    const milestone = p >= 0.78 ? 3 : p >= 0.5 ? 2 : p >= 0.22 ? 1 : 0
    if (milestone > this.lastLoadingMilestone && milestone > 0) {
      this.lastLoadingMilestone = milestone
      this.playLoadingPulse(milestone)
    }
  }

  private playLoadingPulse(milestone: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return
    const now = this.ctx.currentTime

    const baseHz = milestone === 1 ? 146.83 : milestone === 2 ? 220.0 : 293.66
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(baseHz, now)
    osc.frequency.exponentialRampToValueAtTime(baseHz * 1.015, now + 0.6)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.028, now + 0.14)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95)
    osc.connect(g)
    g.connect(this.masterGain)
    osc.start(now)
    osc.stop(now + 1.0)
  }

  public playAwakeningClimax(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return
    this.playFormationCompleteResonance()
  }

  /**
   * Restrained interface sound for important controls & navigation.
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
      g.gain.linearRampToValueAtTime(0.032, now + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28)
    } else if (kind === 'activate') {
      osc.frequency.setValueAtTime(293.66, now)
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.22)
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.038, now + 0.04)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5)
    } else {
      osc.frequency.setValueAtTime(329.63, now)
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.12)
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.036, now + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24)
    }

    osc.connect(g)
    g.connect(this.masterGain)
    osc.start(now)
    osc.stop(now + 0.55)
  }

  public dispose(): void {
    window.clearInterval(this.crackleTimer)
    this.ctx?.close().catch(() => {})
    this.ctx = null
    this.masterGain = null
    this.ambienceGainNode = null
    this.formationGainNode = null
    this.flightWindGainNode = null
    this.tunnelOrchestralGainNode = null
    this.finalCrescendoGainNode = null
    this.fireBedGain = null
    this.fireFilter = null
    this.droneFilter = null
  }
}

export const soundEngine = new MokshaSoundEngine()
