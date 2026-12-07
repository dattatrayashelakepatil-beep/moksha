export type RisesFromAshesState =
  | 'INTRO_DARKNESS'
  | 'RUINED_CITY'
  | 'ASH_ASCENSION'
  | 'PHOENIX_FORMATION'
  | 'PHOENIX_RISE'
  | 'FREE_FLIGHT'
  | 'CRYSTAL_NEARBY'
  | 'CRYSTAL_REVEAL'
  | 'ALL_DISCOVERED'
  | 'TUNNEL_APPROACH'
  | 'TUNNEL_MANUAL'
  | 'TUNNEL_AUTOPILOT'
  | 'PORTAL_TRANSITION'
  | 'WEBSITE_REVEAL'
  | 'INTRO_COMPLETE'

export type CrystalSilhouetteStyle =
  | 'spire'
  | 'harmonic'
  | 'beacon'
  | 'cradle'
  | 'monolith'
  | 'crown'

export interface Vec3Tuple {
  x: number
  y: number
  z: number
}

export interface CrystalLandmarkDef {
  id: string
  celebrityName: string
  theme: string
  index: number
  silhouette: CrystalSilhouetteStyle
  position: [number, number, number]
  accentHex: string
  discoverRadius: number
}

export interface BuildingObstacleDef {
  id: string
  x: number
  z: number
  halfWidth: number
  halfDepth: number
  height: number
  rotationY: number
}

export interface FlightInputState {
  forward: boolean
  backward: boolean
  left: boolean
  right: boolean
  ascend: boolean
  descend: boolean
  interactPressed: boolean
}

export interface PhoenixFlightKinematics {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  yaw: number
  pitch: number
  bank: number
  speed: number
}

export interface FlightStepResult {
  kinematics: PhoenixFlightKinematics
  collided: boolean
  clampedBoundary: boolean
}

export interface TunnelSplineSample {
  t: number
  distanceToCenterline: number
  closestPoint: Vec3Tuple
  tangent: Vec3Tuple
}

export const ASHES_SESSION_STORAGE_KEY = 'moksha_x_ashes_intro_done'

export const WORLD_BOUNDS = {
  maxRadius: 92,
  minY: 3.4,
  maxY: 46,
  softTurnRadius: 82,
} as const

export const TUNNEL_CONSTANTS = {
  entrancePos: [0, 14.5, -72] as const,
  entranceTriggerRadius: 11.5,
  tunnelRadius: 9.2,
  autopilotThresholdT: 0.5,
  portalApproachT: 0.89,
  portalExitT: 0.992,
  portalPlaneZ: -268,
} as const

/**
 * Curved monumental spline running northward out of the ruined basin
 * to the luminous golden portal gateway.
 */
export const TUNNEL_WAYPOINTS: readonly [number, number, number][] = [
  [0, 14.5, -72],
  [-8, 15.5, -108],
  [-15, 17.5, -148],
  [2, 19.5, -190],
  [12, 21.5, -230],
  [0, 23.0, -268],
]

/**
 * Exact 6 Crystal Landmarks — never pre-revealing celebrity names before discovery.
 * Placed across the compact ruined basin in clear sightlines from the Phoenix Rise peak.
 */
export const CRYSTAL_LANDMARKS: readonly CrystalLandmarkDef[] = [
  {
    id: 'crystal-1',
    celebrityName: 'SHAH RUKH KHAN',
    theme: 'REINVENTION',
    index: 1,
    silhouette: 'spire',
    position: [-24, 11.5, -18],
    accentHex: '#F2A33A',
    discoverRadius: 9.2,
  },
  {
    id: 'crystal-2',
    celebrityName: 'A. R. RAHMAN',
    theme: 'CREATIVITY',
    index: 2,
    silhouette: 'harmonic',
    position: [26, 12.8, -16],
    accentHex: '#E8C98D',
    discoverRadius: 9.2,
  },
  {
    id: 'crystal-3',
    celebrityName: 'MALALA YOUSAFZAI',
    theme: 'COURAGE',
    index: 3,
    silhouette: 'beacon',
    position: [-38, 15.0, -44],
    accentHex: '#FFC15A',
    discoverRadius: 9.5,
  },
  {
    id: 'crystal-4',
    celebrityName: 'ANGELINA JOLIE',
    theme: 'COMPASSION',
    index: 4,
    silhouette: 'cradle',
    position: [36, 14.2, -46],
    accentHex: '#E6B873',
    discoverRadius: 9.5,
  },
  {
    id: 'crystal-5',
    celebrityName: 'KEANU REEVES',
    theme: 'RESILIENCE',
    index: 5,
    silhouette: 'monolith',
    position: [-19, 10.6, 22],
    accentHex: '#D97B29',
    discoverRadius: 9.2,
  },
  {
    id: 'crystal-6',
    celebrityName: 'ROBERT DOWNEY JR.',
    theme: 'COMEBACK',
    index: 6,
    silhouette: 'crown',
    position: [23, 13.6, 24],
    accentHex: '#FFD07B',
    discoverRadius: 9.2,
  },
] as const

/**
 * Authoritative ruined building collision volumes shared identically by
 * 3D mesh placement (`RuinedCityEnvironment`) and flight physics (`stepFreeFlightKinematics`).
 */
export const RUINED_BUILDING_OBSTACLES: readonly BuildingObstacleDef[] = [
  { id: 'tower-nw', x: -34, z: -28, halfWidth: 5.2, halfDepth: 5.2, height: 26, rotationY: 0.14 },
  { id: 'tower-ne', x: 35, z: -30, halfWidth: 5.4, halfDepth: 4.8, height: 24, rotationY: -0.22 },
  { id: 'spire-west', x: -46, z: 4, halfWidth: 5.8, halfDepth: 5.4, height: 29, rotationY: 0.08 },
  { id: 'spire-east', x: 45, z: 6, halfWidth: 5.6, halfDepth: 5.0, height: 27, rotationY: -0.11 },
  { id: 'citadel-sw', x: -32, z: 34, halfWidth: 6.0, halfDepth: 5.2, height: 22, rotationY: 0.25 },
  { id: 'citadel-se', x: 34, z: 35, halfWidth: 5.5, halfDepth: 5.5, height: 23, rotationY: -0.18 },
  { id: 'gate-left', x: -15, z: -52, halfWidth: 4.4, halfDepth: 4.8, height: 25, rotationY: 0.06 },
  { id: 'gate-right', x: 15, z: -52, halfWidth: 4.4, halfDepth: 4.8, height: 25, rotationY: -0.06 },
  { id: 'mid-ruin-w', x: -16, z: 8, halfWidth: 4.2, halfDepth: 4.0, height: 11, rotationY: 0.34 },
  { id: 'mid-ruin-e', x: 16, z: -6, halfWidth: 4.2, halfDepth: 4.2, height: 12, rotationY: -0.28 },
  { id: 'south-arch-w', x: -12, z: 46, halfWidth: 4.8, halfDepth: 4.2, height: 18, rotationY: 0.1 },
  { id: 'south-arch-e', x: 13, z: 47, halfWidth: 4.8, halfDepth: 4.2, height: 17, rotationY: -0.1 },
] as const

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 1e-6))
  return t * t * (3 - 2 * t)
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export interface IntroEligibilityInput {
  innerWidth: number
  hasFinePointer: boolean
  prefersReducedMotion: boolean
  skipQueryParam: boolean
  sessionAlreadyCompleted: boolean
  webglAvailable: boolean
}

/**
 * Desktop-only interactive free-flight rule:
 * Mobile/touch, narrow screens (<900px), reduced-motion, or returning session skips cleanly
 * straight into the normal Moksha X website without heavy world creation or keyboard prompts.
 */
export function shouldEnableRisesFromAshesIntro(input: IntroEligibilityInput): boolean {
  if (!input.webglAvailable) return false
  if (input.prefersReducedMotion) return false
  if (input.skipQueryParam) return false
  if (input.sessionAlreadyCompleted) return false
  if (!input.hasFinePointer) return false
  if (input.innerWidth < 900) return false
  return true
}

/**
 * Maps normalized opening scroll progress [0..1] across the first 5 narrative states:
 * INTRO_DARKNESS -> RUINED_CITY -> ASH_ASCENSION -> PHOENIX_FORMATION -> PHOENIX_RISE.
 */
export function evaluateScrollIntroStage(scrollProgress: number): {
  state: RisesFromAshesState
  cityVisibility: number
  ashAscension: number
  formationProgress: number
  riseProgress: number
  renewalWarmth: number
  readyForFlight: boolean
} {
  const p = clamp01(scrollProgress)
  let state: RisesFromAshesState = 'INTRO_DARKNESS'
  if (p >= 0.78) state = 'PHOENIX_RISE'
  else if (p >= 0.56) state = 'PHOENIX_FORMATION'
  else if (p >= 0.34) state = 'ASH_ASCENSION'
  else if (p >= 0.14) state = 'RUINED_CITY'

  const cityVisibility = smoothstep(0.05, 0.3, p)
  const ashAscension = smoothstep(0.28, 0.62, p)
  const formationProgress = smoothstep(0.5, 0.8, p)
  const riseProgress = smoothstep(0.76, 0.98, p)
  const renewalWarmth = smoothstep(0.74, 0.98, p)

  return {
    state,
    cityVisibility,
    ashAscension,
    formationProgress,
    riseProgress,
    renewalWarmth,
    readyForFlight: p >= 0.985,
  }
}

export function createInitialPhoenixFlightKinematics(): PhoenixFlightKinematics {
  // Spawn poised above the central ruined plaza facing north toward the basin & distant tunnel
  return {
    x: 0,
    y: 16.2,
    z: 6,
    vx: 0,
    vy: 0,
    vz: -9.5,
    yaw: 0, // yaw = 0 -> forward vector (0, 0, -1) facing North
    pitch: 0.02,
    bank: 0,
    speed: 9.5,
  }
}

/**
 * Advances Phoenix free-flight kinematics using local orientation axes (yaw/pitch),
 * momentum & drag, obstacle pushback, and smooth world boundary turn-back.
 */
export function stepFreeFlightKinematics(
  prev: PhoenixFlightKinematics,
  input: FlightInputState,
  dtRaw: number,
  obstacles: readonly BuildingObstacleDef[] = RUINED_BUILDING_OBSTACLES
): FlightStepResult {
  const dt = Math.min(Math.max(dtRaw, 0.0001), 0.05)

  const turnInput = (input.left ? 1 : 0) - (input.right ? 1 : 0)
  const thrustInput = (input.forward ? 1 : 0) - (input.backward ? 1 : 0)
  const verticalInput = (input.ascend ? 1 : 0) - (input.descend ? 1 : 0)

  const maxSpeed = 28.0
  const cruiseSpeed = 10.5
  const minSpeed = 3.0

  // Smooth steering yaw + bank roll
  const yawRate = 1.65
  const nextYaw = prev.yaw + turnInput * yawRate * dt
  const targetBank = turnInput * 0.56
  const nextBank = lerp(prev.bank, targetBank, 1 - Math.exp(-dt * 6.5))

  // Pitch response from altitude input + subtle dive/climb feel
  const targetPitch = verticalInput * 0.42
  const nextPitch = lerp(prev.pitch, targetPitch, 1 - Math.exp(-dt * 5.2))

  // Forward speed along local axis with momentum & gentle cruise damping when no thrust key pressed
  let targetSpeed = prev.speed
  if (thrustInput > 0) {
    targetSpeed = Math.min(maxSpeed, prev.speed + 24.0 * dt)
  } else if (thrustInput < 0) {
    targetSpeed = Math.max(minSpeed, prev.speed - 22.0 * dt)
  } else {
    targetSpeed = lerp(prev.speed, cruiseSpeed, 1 - Math.exp(-dt * 1.4))
  }

  // Compute local forward unit vector from yaw & pitch (yaw=0 -> -Z)
  const cosP = Math.cos(nextPitch)
  const fwdX = -Math.sin(nextYaw) * cosP
  const fwdY = Math.sin(nextPitch)
  const fwdZ = -Math.cos(nextYaw) * cosP

  // Desired velocity combines forward vector + explicit vertical ascend/descend impulse
  const desiredVx = fwdX * targetSpeed
  const desiredVy = fwdY * targetSpeed + verticalInput * 12.5
  const desiredVz = fwdZ * targetSpeed

  const velLerp = 1 - Math.exp(-dt * 4.8)
  let vx = lerp(prev.vx, desiredVx, velLerp)
  let vy = lerp(prev.vy, desiredVy, velLerp)
  let vz = lerp(prev.vz, desiredVz, velLerp)

  let x = prev.x + vx * dt
  let y = prev.y + vy * dt
  let z = prev.z + vz * dt

  // Building AABB + clearance collision pushback
  let collided = false
  const bodyRadius = 2.0
  for (let i = 0; i < obstacles.length; i++) {
    const b = obstacles[i]
    if (y > b.height + 1.8) continue
    const dx = x - b.x
    const dz = z - b.z
    const c = Math.cos(-b.rotationY)
    const s = Math.sin(-b.rotationY)
    const lx = dx * c - dz * s
    const lz = dx * s + dz * c

    const ex = b.halfWidth + bodyRadius
    const ez = b.halfDepth + bodyRadius
    if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
      collided = true
      const penX = ex - Math.abs(lx)
      const penZ = ez - Math.abs(lz)
      const roofDelta = b.height + 1.8 - y

      if (roofDelta > 0 && roofDelta < Math.min(penX, penZ) && y > b.height - 1.5) {
        y = b.height + 1.9
        vy = Math.max(vy, 2.5)
      } else {
        let pushLx = 0
        let pushLz = 0
        if (penX < penZ) {
          pushLx = lx >= 0 ? penX : -penX
        } else {
          pushLz = lz >= 0 ? penZ : -penZ
        }
        const cw = Math.cos(b.rotationY)
        const sw = Math.sin(b.rotationY)
        const pushWx = pushLx * cw - pushLz * sw
        const pushWz = pushLx * sw + pushLz * cw
        x += pushWx
        z += pushWz

        const normLen = Math.hypot(pushWx, pushWz) || 1
        const nx = pushWx / normLen
        const nz = pushWz / normLen
        const vn = vx * nx + vz * nz
        if (vn < 0) {
          vx -= vn * nx * 1.15
          vz -= vn * nz * 1.15
        }
      }
    }
  }

  // Floor & ceiling bounds
  let clampedBoundary = false
  if (y < WORLD_BOUNDS.minY) {
    y = WORLD_BOUNDS.minY
    vy = Math.max(0, vy)
    clampedBoundary = true
  } else if (y > WORLD_BOUNDS.maxY) {
    y = WORLD_BOUNDS.maxY
    vy = Math.min(0, vy)
    clampedBoundary = true
  }

  // Soft outer basin perimeter (leaves North tunnel corridor open when flying toward z < -62 near x=0)
  const inNorthTunnelCorridor = z < -54 && Math.abs(x) < 22
  if (!inNorthTunnelCorridor) {
    const radial = Math.hypot(x, z)
    if (radial > WORLD_BOUNDS.softTurnRadius) {
      const overflow = radial - WORLD_BOUNDS.softTurnRadius
      const nx = x / radial
      const nz = z / radial
      const pullStrength = Math.min(1, overflow / (WORLD_BOUNDS.maxRadius - WORLD_BOUNDS.softTurnRadius))
      vx -= nx * pullStrength * 28 * dt
      vz -= nz * pullStrength * 28 * dt
      if (radial > WORLD_BOUNDS.maxRadius) {
        x = nx * WORLD_BOUNDS.maxRadius
        z = nz * WORLD_BOUNDS.maxRadius
        clampedBoundary = true
      }
    }
  }

  return {
    kinematics: {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      yaw: nextYaw,
      pitch: nextPitch,
      bank: nextBank,
      speed: Math.hypot(vx, vy, vz),
    },
    collided,
    clampedBoundary,
  }
}

/**
 * Finds the nearest undiscovered crystal within interaction radius (or null).
 */
export function findNearbyUndiscoveredCrystal(
  pos: Vec3Tuple,
  discoveredIds: ReadonlySet<string>,
  landmarks: readonly CrystalLandmarkDef[] = CRYSTAL_LANDMARKS
): { crystal: CrystalLandmarkDef; distance: number } | null {
  let best: { crystal: CrystalLandmarkDef; distance: number } | null = null
  for (let i = 0; i < landmarks.length; i++) {
    const c = landmarks[i]
    if (discoveredIds.has(c.id)) continue
    const dx = pos.x - c.position[0]
    const dy = pos.y - c.position[1]
    const dz = pos.z - c.position[2]
    const dist = Math.hypot(dx, dy, dz)
    if (dist <= c.discoverRadius && (!best || dist < best.distance)) {
      best = { crystal: c, distance: dist }
    }
  }
  return best
}

/**
 * Samples the Catmull-Rom tunnel centerline at t in [0..1].
 */
export function sampleTunnelWaypoint(
  tRaw: number,
  waypoints: readonly [number, number, number][] = TUNNEL_WAYPOINTS
): { point: Vec3Tuple; tangent: Vec3Tuple } {
  const t = clamp01(tRaw)
  const segCount = waypoints.length - 1
  const scaled = t * segCount
  const idx = Math.min(segCount - 1, Math.floor(scaled))
  const localT = scaled - idx

  const p0 = waypoints[Math.max(0, idx - 1)]
  const p1 = waypoints[idx]
  const p2 = waypoints[Math.min(segCount, idx + 1)]
  const p3 = waypoints[Math.min(segCount, idx + 2)]

  const t2 = localT * localT
  const t3 = t2 * localT

  const catmull = (a: number, b: number, c: number, d: number) =>
    0.5 *
    (2 * b +
      (-a + c) * localT +
      (2 * a - 5 * b + 4 * c - d) * t2 +
      (-a + 3 * b - 3 * c + d) * t3)

  const catmullDeriv = (a: number, b: number, c: number, d: number) =>
    0.5 *
    ((-a + c) +
      2 * (2 * a - 5 * b + 4 * c - d) * localT +
      3 * (-a + 3 * b - 3 * c + d) * t2)

  const px = catmull(p0[0], p1[0], p2[0], p3[0])
  const py = catmull(p0[1], p1[1], p2[1], p3[1])
  const pz = catmull(p0[2], p1[2], p2[2], p3[2])

  const tx = catmullDeriv(p0[0], p1[0], p2[0], p3[0])
  const ty = catmullDeriv(p0[1], p1[1], p2[1], p3[1])
  const tz = catmullDeriv(p0[2], p1[2], p2[2], p3[2])
  const tLen = Math.hypot(tx, ty, tz) || 1

  return {
    point: { x: px, y: py, z: pz },
    tangent: { x: tx / tLen, y: ty / tLen, z: tz / tLen },
  }
}

/**
 * Computes true geometric progress `t` [0..1] along the curved tunnel spline
 * by projecting the Phoenix position onto sampled curve segments (NEVER timer-based).
 */
export function computeTunnelSplineProgress(
  pos: Vec3Tuple,
  waypoints: readonly [number, number, number][] = TUNNEL_WAYPOINTS,
  samples = 48
): TunnelSplineSample {
  let bestT = 0
  let bestDistSq = Infinity
  let bestPoint: Vec3Tuple = { x: waypoints[0][0], y: waypoints[0][1], z: waypoints[0][2] }
  let bestTangent: Vec3Tuple = { x: 0, y: 0, z: -1 }

  let prevSample = sampleTunnelWaypoint(0, waypoints)
  for (let i = 1; i <= samples; i++) {
    const tEnd = i / samples
    const tStart = (i - 1) / samples
    const currSample = sampleTunnelWaypoint(tEnd, waypoints)

    const ax = prevSample.point.x
    const ay = prevSample.point.y
    const az = prevSample.point.z
    const bx = currSample.point.x
    const by = currSample.point.y
    const bz = currSample.point.z

    const abx = bx - ax
    const aby = by - ay
    const abz = bz - az
    const abLenSq = abx * abx + aby * aby + abz * abz || 1e-6

    const apx = pos.x - ax
    const apy = pos.y - ay
    const apz = pos.z - az

    const segProj = clamp01((apx * abx + apy * aby + apz * abz) / abLenSq)
    const cx = ax + abx * segProj
    const cy = ay + aby * segProj
    const cz = az + abz * segProj

    const dx = pos.x - cx
    const dy = pos.y - cy
    const dz = pos.z - cz
    const distSq = dx * dx + dy * dy + dz * dz

    if (distSq < bestDistSq) {
      bestDistSq = distSq
      bestT = lerp(tStart, tEnd, segProj)
      bestPoint = { x: cx, y: cy, z: cz }
      bestTangent = segProj < 0.5 ? prevSample.tangent : currSample.tangent
    }

    prevSample = currSample
  }

  return {
    t: clamp01(bestT),
    distanceToCenterline: Math.sqrt(bestDistSq),
    closestPoint: bestPoint,
    tangent: bestTangent,
  }
}

/**
 * Constrain Phoenix inside the curved tunnel cylinder during TUNNEL_MANUAL (t < 0.5).
 */
export function constrainToTunnelCylinder(
  k: PhoenixFlightKinematics,
  sample: TunnelSplineSample,
  maxRadius = TUNNEL_CONSTANTS.tunnelRadius - 1.8
): PhoenixFlightKinematics {
  if (sample.distanceToCenterline <= maxRadius) return k
  const dx = k.x - sample.closestPoint.x
  const dy = k.y - sample.closestPoint.y
  const dz = k.z - sample.closestPoint.z
  const d = Math.hypot(dx, dy, dz) || 1
  const nx = dx / d
  const ny = dy / d
  const nz = dz / d

  const clampedX = sample.closestPoint.x + nx * maxRadius
  const clampedY = sample.closestPoint.y + ny * maxRadius
  const clampedZ = sample.closestPoint.z + nz * maxRadius

  const vDotN = k.vx * nx + k.vy * ny + k.vz * nz
  let vx = k.vx
  let vy = k.vy
  let vz = k.vz
  if (vDotN > 0) {
    vx -= vDotN * nx
    vy -= vDotN * ny
    vz -= vDotN * nz
  }

  return {
    ...k,
    x: clampedX,
    y: clampedY,
    z: clampedZ,
    vx,
    vy,
    vz,
    speed: Math.hypot(vx, vy, vz),
  }
}

/**
 * Computes damped third-person chase camera position & pull-in obstacle check
 * so buildings never occlude the player's view of the Phoenix.
 */
export function computeChaseCameraTarget(
  phoenix: PhoenixFlightKinematics,
  speedNorm: number,
  obstacles: readonly BuildingObstacleDef[] = RUINED_BUILDING_OBSTACLES
): { position: Vec3Tuple; lookAt: Vec3Tuple } {
  const cosP = Math.cos(phoenix.pitch)
  const fwdX = -Math.sin(phoenix.yaw) * cosP
  const fwdY = Math.sin(phoenix.pitch)
  const fwdZ = -Math.cos(phoenix.yaw) * cosP

  const followDist = 6.8 + clamp01(speedNorm) * 1.6
  const camHeight = 2.15 - phoenix.pitch * 1.1

  let camX = phoenix.x - fwdX * followDist
  let camY = Math.max(2.6, phoenix.y + camHeight - fwdY * 1.6)
  let camZ = phoenix.z - fwdZ * followDist

  for (let step = 1; step <= 4; step++) {
    const frac = step / 4
    const sx = lerp(phoenix.x, camX, frac)
    const sy = lerp(phoenix.y, camY, frac)
    const sz = lerp(phoenix.z, camZ, frac)
    let hit = false
    for (let i = 0; i < obstacles.length; i++) {
      const b = obstacles[i]
      if (sy > b.height + 1.2) continue
      const dx = sx - b.x
      const dz = sz - b.z
      const c = Math.cos(-b.rotationY)
      const s = Math.sin(-b.rotationY)
      const lx = dx * c - dz * s
      const lz = dx * s + dz * c
      if (Math.abs(lx) < b.halfWidth + 1.1 && Math.abs(lz) < b.halfDepth + 1.1) {
        hit = true
        break
      }
    }
    if (hit) {
      const safeFrac = Math.max(0.36, (step - 0.6) / 4)
      camX = lerp(phoenix.x, camX, safeFrac)
      camY = Math.max(phoenix.y + 1.5, lerp(phoenix.y, camY, safeFrac))
      camZ = lerp(phoenix.z, camZ, safeFrac)
      break
    }
  }

  return {
    position: { x: camX, y: camY, z: camZ },
    lookAt: {
      x: phoenix.x + fwdX * 10.0,
      y: phoenix.y + 0.25 + fwdY * 4.5,
      z: phoenix.z + fwdZ * 10.0,
    },
  }
}

export function isTunnelUnlocked(discoveredCount: number, totalCount = CRYSTAL_LANDMARKS.length): boolean {
  return discoveredCount >= totalCount
}

export function distance3D(a: Vec3Tuple, b: readonly [number, number, number]): number {
  return Math.hypot(a.x - b[0], a.y - b[1], a.z - b[2])
}
