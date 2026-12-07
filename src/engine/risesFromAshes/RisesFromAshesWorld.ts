import * as THREE from 'three'
import {
  CRYSTAL_LANDMARKS,
  TUNNEL_CONSTANTS,
  clamp01,
  computeChaseCameraTarget,
  computeTunnelSplineProgress,
  constrainToTunnelCylinder,
  createInitialPhoenixFlightKinematics,
  distance3D,
  evaluateScrollIntroStage,
  findNearbyUndiscoveredCrystal,
  isTunnelUnlocked,
  lerp,
  sampleTunnelWaypoint,
  smoothstep,
  stepFreeFlightKinematics,
  type CrystalLandmarkDef,
  type FlightInputState,
  type PhoenixFlightKinematics,
  type RisesFromAshesState,
} from './risesFromAshesLogic'
import { RuinedCityEnvironment } from './RuinedCityEnvironment'
import { CrystalLandmarks } from './CrystalLandmarks'
import { TunnelAndPortal } from './TunnelAndPortal'

export interface RisesFromAshesSnapshot {
  state: RisesFromAshesState
  scrollProgress: number
  discoveredIds: string[]
  discoveredCount: number
  totalCrystals: number
  nearbyCrystalId: string | null
  activeReveal: {
    id: string
    celebrityName: string
    theme: string
    index: number
  } | null
  tunnelUnlocked: boolean
  tunnelProgress: number
  autopilotActive: boolean
  portalLightVeil: number
  phoenixPosition: [number, number, number]
  phoenixSpeed: number
}

export interface RisesFromAshesFrameOutput {
  state: RisesFromAshesState
  phoenixPosition: THREE.Vector3
  phoenixQuaternion: THREE.Quaternion
  phoenixScale: number
  phoenixOpacity: number
  assemblyProgress: number
  useWingSpreadClip: boolean
  wingBeatRate: number
  fireIntensity: number
  cameraPosition: THREE.Vector3
  cameraLookAt: THREE.Vector3
  cameraFov: number
  awakenGlow: number
  fogDensity: number
  fogColor: THREE.Color
  portalLightVeil: number
}

export interface RisesFromAshesCallbacks {
  onSnapshot?: (snapshot: RisesFromAshesSnapshot) => void
  onCrystalDiscovered?: (crystal: CrystalLandmarkDef, discoveredCount: number) => void
  onAllDiscovered?: () => void
  onPortalComplete?: () => void
}

export class RisesFromAshesWorld {
  public readonly root = new THREE.Group()

  private readonly city: RuinedCityEnvironment
  private readonly crystals: CrystalLandmarks
  private readonly tunnel: TunnelAndPortal
  private readonly callbacks: RisesFromAshesCallbacks

  private state: RisesFromAshesState = 'INTRO_DARKNESS'
  private scrollTarget = 0
  private scrollSmooth = 0
  private kinematics: PhoenixFlightKinematics = createInitialPhoenixFlightKinematics()
  private readonly discoveredIds = new Set<string>()
  private nearbyCrystal: CrystalLandmarkDef | null = null
  private activeReveal: CrystalLandmarkDef | null = null
  private revealTimer = 0
  private allDiscoveredBannerTimer = 0
  private autopilotBlend = 0
  private autopilotT = 0.5
  private tunnelProgress = 0
  private portalProgress = 0
  private websiteRevealTimer = 0
  private portalLightVeil = 0
  private introCompletedNotified = false

  private readonly input: FlightInputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    ascend: false,
    descend: false,
    interactPressed: false,
  }

  // Reusable zero-allocation math scratch objects
  private readonly camPos = new THREE.Vector3(0, 7.5, 29)
  private readonly camLook = new THREE.Vector3(0, 5.2, 2)
  private readonly desiredCamPos = new THREE.Vector3()
  private readonly desiredCamLook = new THREE.Vector3()
  private readonly phoenixPos = new THREE.Vector3(0, 11.2, 5.5)
  private readonly phoenixQuat = new THREE.Quaternion()
  private readonly basisMat = new THREE.Matrix4()
  private readonly vFwd = new THREE.Vector3(0, 0, -1)
  private readonly vRight = new THREE.Vector3(1, 0, 0)
  private readonly vUp = new THREE.Vector3(0, 1, 0)
  private readonly worldUp = new THREE.Vector3(0, 1, 0)
  private readonly bankQuat = new THREE.Quaternion()
  private readonly zAxis = new THREE.Vector3(0, 0, 1)
  private readonly fogColor = new THREE.Color('#100c09')
  private readonly fogDark = new THREE.Color('#100c09')
  private readonly fogWarm = new THREE.Color('#1d130b')
  private readonly fogPortal = new THREE.Color('#2a1a0d')

  private lastSnapshotTime = -1
  private lastEmittedState: RisesFromAshesState | null = null
  private lastEmittedNearbyId: string | null = null
  private lastEmittedDiscoveredCount = -1
  private lastEmittedRevealId: string | null = null

  private readonly frameOut: RisesFromAshesFrameOutput

  constructor(callbacks: RisesFromAshesCallbacks = {}) {
    this.callbacks = callbacks
    this.root.name = 'RisesFromAshes_WorldRoot'

    this.city = new RuinedCityEnvironment()
    this.crystals = new CrystalLandmarks()
    this.tunnel = new TunnelAndPortal()

    this.root.add(this.city.group)
    this.root.add(this.crystals.group)
    this.root.add(this.tunnel.group)

    this.frameOut = {
      state: this.state,
      phoenixPosition: this.phoenixPos,
      phoenixQuaternion: this.phoenixQuat,
      phoenixScale: 0.72,
      phoenixOpacity: 0,
      assemblyProgress: 0,
      useWingSpreadClip: false,
      wingBeatRate: 1.0,
      fireIntensity: 0,
      cameraPosition: this.camPos,
      cameraLookAt: this.camLook,
      cameraFov: 50,
      awakenGlow: 0,
      fogDensity: 0.0155,
      fogColor: this.fogColor,
      portalLightVeil: 0,
    }

    this.bindKeyboard()
    this.emitSnapshot(true)
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const code = e.code
    if (code === 'KeyW' || code === 'ArrowUp') this.input.forward = true
    else if (code === 'KeyS' || code === 'ArrowDown') this.input.backward = true
    else if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = true
    else if (code === 'KeyD' || code === 'ArrowRight') this.input.right = true
    else if (code === 'Space') {
      this.input.ascend = true
      if (this.isFlightControlledState()) e.preventDefault()
    } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.input.descend = true
    } else if (code === 'KeyE' && !e.repeat) {
      this.input.interactPressed = true
    }
  }

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    const code = e.code
    if (code === 'KeyW' || code === 'ArrowUp') this.input.forward = false
    else if (code === 'KeyS' || code === 'ArrowDown') this.input.backward = false
    else if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = false
    else if (code === 'KeyD' || code === 'ArrowRight') this.input.right = false
    else if (code === 'Space') this.input.ascend = false
    else if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.descend = false
  }

  private readonly onWindowBlur = (): void => {
    this.input.forward = false
    this.input.backward = false
    this.input.left = false
    this.input.right = false
    this.input.ascend = false
    this.input.descend = false
    this.input.interactPressed = false
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onWindowBlur)
  }

  private isOpeningScrollState(): boolean {
    return (
      this.state === 'INTRO_DARKNESS' ||
      this.state === 'RUINED_CITY' ||
      this.state === 'ASH_ASCENSION' ||
      this.state === 'PHOENIX_FORMATION' ||
      this.state === 'PHOENIX_RISE'
    )
  }

  private isFlightControlledState(): boolean {
    return (
      this.state === 'FREE_FLIGHT' ||
      this.state === 'CRYSTAL_NEARBY' ||
      this.state === 'CRYSTAL_REVEAL' ||
      this.state === 'ALL_DISCOVERED' ||
      this.state === 'TUNNEL_APPROACH' ||
      this.state === 'TUNNEL_MANUAL'
    )
  }

  public setScrollProgress(p: number): void {
    this.scrollTarget = clamp01(p)
  }

  public enterFreeFlight(): void {
    if (!this.isOpeningScrollState()) return
    this.scrollTarget = 1
    this.scrollSmooth = 1
    this.kinematics = createInitialPhoenixFlightKinematics()
    const chase = computeChaseCameraTarget(this.kinematics, 0.2)
    this.camPos.set(chase.position.x, chase.position.y, chase.position.z)
    this.camLook.set(chase.lookAt.x, chase.lookAt.y, chase.lookAt.z)
    this.state = 'FREE_FLIGHT'
    this.emitSnapshot(true)
  }

  /**
   * Orient phoenix_v2.glb so local +Z points along `fwd` (beak forward)
   * with roll banking around local +Z.
   */
  private setPhoenixOrientationFromForward(
    fx: number,
    fy: number,
    fz: number,
    bankRad: number
  ): void {
    this.vFwd.set(fx, fy, fz)
    if (this.vFwd.lengthSq() < 1e-6) this.vFwd.set(0, 0, -1)
    else this.vFwd.normalize()

    this.vRight.crossVectors(this.worldUp, this.vFwd)
    if (this.vRight.lengthSq() < 1e-5) this.vRight.set(1, 0, 0)
    else this.vRight.normalize()

    this.vUp.crossVectors(this.vFwd, this.vRight).normalize()
    this.basisMat.makeBasis(this.vRight, this.vUp, this.vFwd)
    this.phoenixQuat.setFromRotationMatrix(this.basisMat)

    if (Math.abs(bankRad) > 1e-4) {
      this.bankQuat.setFromAxisAngle(this.zAxis, bankRad)
      this.phoenixQuat.multiply(this.bankQuat)
    }
  }

  public update(dtRaw: number, elapsedTime: number): RisesFromAshesFrameOutput {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05)

    // Tick active reveal card display duration
    if (this.activeReveal) {
      this.revealTimer -= dt
      if (this.revealTimer <= 0) {
        this.activeReveal = null
        if (this.state === 'CRYSTAL_REVEAL') {
          this.state = isTunnelUnlocked(this.discoveredIds.size) ? 'TUNNEL_APPROACH' : 'FREE_FLIGHT'
        }
      }
    }

    if (this.allDiscoveredBannerTimer > 0) {
      this.allDiscoveredBannerTimer -= dt
      if (this.allDiscoveredBannerTimer <= 0 && this.state === 'ALL_DISCOVERED') {
        this.state = 'TUNNEL_APPROACH'
      }
    }

    let cityVisibility = 1
    let ashAscension = 1
    let formationProgress = 1
    let renewalWarmth = 1
    let freeFlightFactor = 0
    let phoenixScale = 1.04
    let phoenixOpacity = 1
    let assemblyProgress = 1
    let useWingSpreadClip = false
    let wingBeatRate = 1.0
    let fireIntensity = 0.72
    let cameraFov = 50
    let fogDensity = 0.0076

    if (this.isOpeningScrollState()) {
      this.scrollSmooth += (this.scrollTarget - this.scrollSmooth) * (1 - Math.exp(-dt * 5.2))
      const stage = evaluateScrollIntroStage(this.scrollSmooth)
      this.state = stage.state
      cityVisibility = stage.cityVisibility
      ashAscension = stage.ashAscension
      formationProgress = stage.formationProgress
      renewalWarmth = stage.renewalWarmth
      assemblyProgress = stage.formationProgress

      // Phoenix rises gracefully from central plaza ruins toward free-flight perch
      const riseY = lerp(8.4, 16.2, stage.riseProgress)
      const riseZ = lerp(5.5, 6.0, stage.riseProgress)
      this.phoenixPos.set(0, riseY + Math.sin(elapsedTime * 1.4) * 0.25 * stage.riseProgress, riseZ)
      this.setPhoenixOrientationFromForward(0, 0.12 * stage.riseProgress, -1, 0)

      phoenixOpacity = smoothstep(0.56, 0.86, this.scrollSmooth)
      phoenixScale = lerp(0.76, 1.04, stage.riseProgress)
      useWingSpreadClip = stage.riseProgress > 0.22
      wingBeatRate = 0.92 + stage.riseProgress * 0.28
      fireIntensity = stage.formationProgress * 0.85

      // Cinematic opening camera sweeps over ruined basin, then pulls cleanly behind rising Phoenix
      const camZ = lerp(31.5, 13.0, stage.riseProgress)
      const camY = lerp(6.8, 18.35, stage.riseProgress)
      const camX = Math.sin(this.scrollSmooth * Math.PI * 0.85) * 4.5 * (1 - stage.riseProgress)
      this.desiredCamPos.set(camX, camY, camZ)
      this.desiredCamLook.set(0, lerp(6.2, 16.45, stage.riseProgress), lerp(-4.0, -4.0, stage.riseProgress))

      const camSmooth = 1 - Math.exp(-dt * 6.5)
      this.camPos.lerp(this.desiredCamPos, camSmooth)
      this.camLook.lerp(this.desiredCamLook, camSmooth)

      fogDensity = lerp(0.0124, 0.0076, stage.renewalWarmth)
      this.fogColor.copy(this.fogDark).lerp(this.fogWarm, stage.renewalWarmth)

      if (stage.readyForFlight) {
        this.kinematics = createInitialPhoenixFlightKinematics()
        this.state = 'FREE_FLIGHT'
      }
    } else if (
      this.state === 'FREE_FLIGHT' ||
      this.state === 'CRYSTAL_NEARBY' ||
      this.state === 'CRYSTAL_REVEAL' ||
      this.state === 'ALL_DISCOVERED' ||
      this.state === 'TUNNEL_APPROACH'
    ) {
      freeFlightFactor = 1
      const stepRes = stepFreeFlightKinematics(this.kinematics, this.input, dt)
      this.kinematics = stepRes.kinematics

      // Keep locked tunnel sealed physically until 6/6 crystals discovered
      const unlocked = isTunnelUnlocked(this.discoveredIds.size)
      if (!unlocked && this.kinematics.z < TUNNEL_CONSTANTS.entrancePos[2] + 5.5) {
        this.kinematics.z = TUNNEL_CONSTANTS.entrancePos[2] + 5.5
        this.kinematics.vz = Math.max(2.0, this.kinematics.vz)
      }

      this.phoenixPos.set(this.kinematics.x, this.kinematics.y, this.kinematics.z)
      const cosP = Math.cos(this.kinematics.pitch)
      this.setPhoenixOrientationFromForward(
        -Math.sin(this.kinematics.yaw) * cosP,
        Math.sin(this.kinematics.pitch),
        -Math.cos(this.kinematics.yaw) * cosP,
        -this.kinematics.bank
      )

      const speedNorm = clamp01((this.kinematics.speed - 6) / 22)
      wingBeatRate = 0.95 + speedNorm * 0.55 + (this.input.ascend ? 0.25 : 0)
      fireIntensity = 0.62 + speedNorm * 0.35
      cameraFov = lerp(50, 56, speedNorm)

      // Check undiscovered crystal proximity (strictly requires pressing E)
      const nearbyHit = findNearbyUndiscoveredCrystal(
        { x: this.kinematics.x, y: this.kinematics.y, z: this.kinematics.z },
        this.discoveredIds
      )
      this.nearbyCrystal = nearbyHit ? nearbyHit.crystal : null

      if (this.nearbyCrystal && this.input.interactPressed) {
        this.discoverCrystal(this.nearbyCrystal)
      } else if (!this.activeReveal && this.allDiscoveredBannerTimer <= 0) {
        if (this.nearbyCrystal) {
          this.state = 'CRYSTAL_NEARBY'
        } else if (unlocked) {
          this.state = 'TUNNEL_APPROACH'
        } else {
          this.state = 'FREE_FLIGHT'
        }
      }

      // Check real manual entry into unlocked northern tunnel entrance (no teleport!)
      if (unlocked) {
        const distToEntrance = distance3D(
          { x: this.kinematics.x, y: this.kinematics.y, z: this.kinematics.z },
          TUNNEL_CONSTANTS.entrancePos
        )
        if (
          distToEntrance <= TUNNEL_CONSTANTS.entranceTriggerRadius &&
          this.kinematics.z <= TUNNEL_CONSTANTS.entrancePos[2] + 3.0
        ) {
          this.state = 'TUNNEL_MANUAL'
          this.activeReveal = null
          this.tunnelProgress = 0.02
        }
      }

      const chase = computeChaseCameraTarget(this.kinematics, speedNorm)
      this.desiredCamPos.set(chase.position.x, chase.position.y, chase.position.z)
      this.desiredCamLook.set(chase.lookAt.x, chase.lookAt.y, chase.lookAt.z)
      const camLerp = 1 - Math.exp(-dt * 7.2)
      this.camPos.lerp(this.desiredCamPos, camLerp)
      this.camLook.lerp(this.desiredCamLook, camLerp)

      fogDensity = 0.0078
      this.fogColor.copy(this.fogWarm)
    } else if (this.state === 'TUNNEL_MANUAL') {
      freeFlightFactor = 1
      const stepRes = stepFreeFlightKinematics(this.kinematics, this.input, dt, [])
      const sample = computeTunnelSplineProgress({
        x: stepRes.kinematics.x,
        y: stepRes.kinematics.y,
        z: stepRes.kinematics.z,
      })
      this.kinematics = constrainToTunnelCylinder(stepRes.kinematics, sample)
      this.tunnelProgress = sample.t

      // Gentle forward tunnel airflow assist if user slows down inside tunnel
      if (this.kinematics.vz > -7.5) {
        this.kinematics.vz = lerp(this.kinematics.vz, -11.5, 1 - Math.exp(-dt * 2.2))
      }

      this.phoenixPos.set(this.kinematics.x, this.kinematics.y, this.kinematics.z)
      const cosP = Math.cos(this.kinematics.pitch)
      this.setPhoenixOrientationFromForward(
        -Math.sin(this.kinematics.yaw) * cosP,
        Math.sin(this.kinematics.pitch),
        -Math.cos(this.kinematics.yaw) * cosP,
        -this.kinematics.bank
      )

      const speedNorm = clamp01((this.kinematics.speed - 6) / 22)
      wingBeatRate = 1.15 + speedNorm * 0.45
      fireIntensity = 0.85 + this.tunnelProgress * 0.35
      cameraFov = lerp(54, 60, this.tunnelProgress)

      const chase = computeChaseCameraTarget(this.kinematics, speedNorm, [])
      this.desiredCamPos.set(chase.position.x, chase.position.y, chase.position.z)
      this.desiredCamLook.set(chase.lookAt.x, chase.lookAt.y, chase.lookAt.z)
      const camLerp = 1 - Math.exp(-dt * 6.5)
      this.camPos.lerp(this.desiredCamPos, camLerp)
      this.camLook.lerp(this.desiredCamLook, camLerp)

      fogDensity = lerp(0.0078, 0.0052, this.tunnelProgress)
      this.fogColor.copy(this.fogWarm).lerp(this.fogPortal, this.tunnelProgress)

      // Strict geometric midpoint trigger (t >= 0.5, NEVER timer-based)
      if (sample.t >= TUNNEL_CONSTANTS.autopilotThresholdT) {
        this.state = 'TUNNEL_AUTOPILOT'
        this.autopilotT = sample.t
        this.autopilotBlend = 0
      } else if (this.kinematics.z > TUNNEL_CONSTANTS.entrancePos[2] + 8.0) {
        this.state = 'TUNNEL_APPROACH'
        this.tunnelProgress = 0
      }
    } else if (this.state === 'TUNNEL_AUTOPILOT') {
      freeFlightFactor = 1
      // Smooth non-snapping blend into centerline autopilot (manual input disabled)
      this.autopilotBlend = Math.min(1, this.autopilotBlend + dt * 0.95)
      const blendSmooth = smoothstep(0, 1, this.autopilotBlend)
      const splineSpeed = lerp(0.11, 0.165, blendSmooth)
      this.autopilotT = Math.min(1, this.autopilotT + splineSpeed * dt)
      this.tunnelProgress = this.autopilotT

      const targetSample = sampleTunnelWaypoint(this.autopilotT)
      const pull = 1 - Math.exp(-dt * lerp(2.6, 7.5, blendSmooth))
      this.phoenixPos.x = lerp(this.phoenixPos.x, targetSample.point.x, pull)
      this.phoenixPos.y = lerp(this.phoenixPos.y, targetSample.point.y, pull)
      this.phoenixPos.z = lerp(this.phoenixPos.z, targetSample.point.z, pull)

      this.kinematics.x = this.phoenixPos.x
      this.kinematics.y = this.phoenixPos.y
      this.kinematics.z = this.phoenixPos.z

      const targetYaw = Math.atan2(-targetSample.tangent.x, -targetSample.tangent.z)
      const targetPitch = Math.asin(Math.max(-0.9, Math.min(0.9, targetSample.tangent.y)))
      this.kinematics.yaw = lerp(this.kinematics.yaw, targetYaw, pull)
      this.kinematics.pitch = lerp(this.kinematics.pitch, targetPitch, pull)
      this.kinematics.bank = lerp(this.kinematics.bank, (targetYaw - this.kinematics.yaw) * 1.4, pull)

      const cosP = Math.cos(this.kinematics.pitch)
      this.setPhoenixOrientationFromForward(
        -Math.sin(this.kinematics.yaw) * cosP,
        Math.sin(this.kinematics.pitch),
        -Math.cos(this.kinematics.yaw) * cosP,
        -this.kinematics.bank
      )

      const lookAhead = sampleTunnelWaypoint(Math.min(1, this.autopilotT + 0.07))
      this.desiredCamPos.set(
        this.phoenixPos.x - targetSample.tangent.x * 10.2,
        this.phoenixPos.y + 2.45,
        this.phoenixPos.z - targetSample.tangent.z * 10.2
      )
      this.desiredCamLook.set(lookAhead.point.x, lookAhead.point.y + 0.4, lookAhead.point.z)
      const camLerp = 1 - Math.exp(-dt * 5.2)
      this.camPos.lerp(this.desiredCamPos, camLerp)
      this.camLook.lerp(this.desiredCamLook, camLerp)

      wingBeatRate = 1.25
      fireIntensity = 1.05
      cameraFov = lerp(58, 64, (this.autopilotT - 0.5) * 2)
      fogDensity = 0.0048
      this.fogColor.copy(this.fogPortal)

      if (this.autopilotT >= TUNNEL_CONSTANTS.portalApproachT) {
        this.state = 'PORTAL_TRANSITION'
        this.portalProgress = 0
      }
    } else if (this.state === 'PORTAL_TRANSITION') {
      freeFlightFactor = 1
      this.portalProgress = Math.min(1, this.portalProgress + dt * 0.48)
      const pp = smoothstep(0, 1, this.portalProgress)

      // Spread wings and physically glide THROUGH the glowing golden portal plane (z=-268 -> -278)
      const exitSample = sampleTunnelWaypoint(1)
      this.phoenixPos.set(
        lerp(this.phoenixPos.x, exitSample.point.x, 1 - Math.exp(-dt * 5.0)),
        lerp(this.phoenixPos.y, exitSample.point.y + 0.4, 1 - Math.exp(-dt * 5.0)),
        lerp(exitSample.point.z + 14, exitSample.point.z - 10, pp)
      )
      this.setPhoenixOrientationFromForward(0, 0.06, -1, 0)

      useWingSpreadClip = true
      wingBeatRate = 0.85
      fireIntensity = 1.35
      cameraFov = lerp(64, 72, pp)
      this.portalLightVeil = smoothstep(0.58, 0.98, this.portalProgress)

      this.desiredCamPos.set(
        exitSample.point.x,
        exitSample.point.y + 1.8,
        this.phoenixPos.z + lerp(10.5, 4.2, pp)
      )
      this.desiredCamLook.set(exitSample.point.x, exitSample.point.y + 0.4, exitSample.point.z - 18)
      this.camPos.lerp(this.desiredCamPos, 1 - Math.exp(-dt * 6.0))
      this.camLook.lerp(this.desiredCamLook, 1 - Math.exp(-dt * 6.0))

      fogDensity = 0.004
      this.fogColor.copy(this.fogPortal)

      if (this.portalProgress >= 1) {
        this.state = 'WEBSITE_REVEAL'
        this.websiteRevealTimer = 0
      }
    } else if (this.state === 'WEBSITE_REVEAL') {
      this.websiteRevealTimer += dt
      this.portalLightVeil = 1 - smoothstep(0, 0.72, this.websiteRevealTimer)
      useWingSpreadClip = true
      fireIntensity = 1.1

      if (this.websiteRevealTimer >= 0.72) {
        this.state = 'INTRO_COMPLETE'
        this.portalLightVeil = 0
        if (!this.introCompletedNotified) {
          this.introCompletedNotified = true
          this.emitSnapshot(true)
          this.callbacks.onPortalComplete?.()
        }
      }
    }

    // Consume edge-triggered interact press every frame
    this.input.interactPressed = false

    // Update 3D sub-worlds
    this.city.update(elapsedTime, {
      cityVisibility,
      ashAscension,
      formationProgress,
      renewalWarmth,
      freeFlightFactor,
    })
    this.crystals.update(elapsedTime, dt, this.nearbyCrystal?.id ?? null)
    this.tunnel.update(elapsedTime, dt, this.tunnelProgress)

    // Populate zero-allocation output struct
    this.frameOut.state = this.state
    this.frameOut.phoenixScale = phoenixScale
    this.frameOut.phoenixOpacity = phoenixOpacity
    this.frameOut.assemblyProgress = assemblyProgress
    this.frameOut.useWingSpreadClip = useWingSpreadClip
    this.frameOut.wingBeatRate = wingBeatRate
    this.frameOut.fireIntensity = fireIntensity
    this.frameOut.cameraFov = cameraFov
    this.frameOut.awakenGlow = renewalWarmth
    this.frameOut.fogDensity = fogDensity
    this.frameOut.portalLightVeil = this.portalLightVeil

    this.emitSnapshot(false, elapsedTime)
    return this.frameOut
  }

  private discoverCrystal(crystal: CrystalLandmarkDef): void {
    if (this.discoveredIds.has(crystal.id)) return
    this.discoveredIds.add(crystal.id)
    this.crystals.discoverCrystal(crystal.id)
    this.activeReveal = crystal
    this.revealTimer = 4.6
    this.nearbyCrystal = null

    this.callbacks.onCrystalDiscovered?.(crystal, this.discoveredIds.size)

    if (isTunnelUnlocked(this.discoveredIds.size)) {
      this.tunnel.setUnlocked(true)
      this.state = 'ALL_DISCOVERED'
      this.allDiscoveredBannerTimer = 5.4
      this.callbacks.onAllDiscovered?.()
    } else {
      this.state = 'CRYSTAL_REVEAL'
    }

    this.emitSnapshot(true)
  }

  public getTelemetry(): RisesFromAshesSnapshot {
    return {
      state: this.state,
      scrollProgress: this.scrollSmooth,
      discoveredIds: Array.from(this.discoveredIds),
      discoveredCount: this.discoveredIds.size,
      totalCrystals: CRYSTAL_LANDMARKS.length,
      nearbyCrystalId: this.nearbyCrystal?.id ?? null,
      activeReveal: this.activeReveal
        ? {
            id: this.activeReveal.id,
            celebrityName: this.activeReveal.celebrityName,
            theme: this.activeReveal.theme,
            index: this.activeReveal.index,
          }
        : null,
      tunnelUnlocked: isTunnelUnlocked(this.discoveredIds.size),
      tunnelProgress: this.tunnelProgress,
      autopilotActive:
        this.state === 'TUNNEL_AUTOPILOT' || this.state === 'PORTAL_TRANSITION',
      portalLightVeil: this.portalLightVeil,
      phoenixPosition: [
        Number(this.phoenixPos.x.toFixed(2)),
        Number(this.phoenixPos.y.toFixed(2)),
        Number(this.phoenixPos.z.toFixed(2)),
      ],
      phoenixSpeed: Number(this.kinematics.speed.toFixed(2)),
    }
  }

  private emitSnapshot(force: boolean, elapsedTime = 0): void {
    if (!this.callbacks.onSnapshot) return
    const nearbyId = this.nearbyCrystal?.id ?? null
    const revealId = this.activeReveal?.id ?? null
    const stateChanged =
      this.state !== this.lastEmittedState ||
      nearbyId !== this.lastEmittedNearbyId ||
      this.discoveredIds.size !== this.lastEmittedDiscoveredCount ||
      revealId !== this.lastEmittedRevealId

    if (!force && !stateChanged && elapsedTime - this.lastSnapshotTime < 0.1) {
      return
    }

    this.lastSnapshotTime = elapsedTime
    this.lastEmittedState = this.state
    this.lastEmittedNearbyId = nearbyId
    this.lastEmittedDiscoveredCount = this.discoveredIds.size
    this.lastEmittedRevealId = revealId
    this.callbacks.onSnapshot(this.getTelemetry())
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onWindowBlur)
    this.city.dispose()
    this.crystals.dispose()
    this.tunnel.dispose()
    this.root.clear()
  }
}
