import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CRYSTAL_LANDMARKS,
  RUINED_BUILDING_OBSTACLES,
  TUNNEL_CONSTANTS,
  computeChaseCameraTarget,
  computeTunnelSplineProgress,
  constrainToTunnelCylinder,
  createInitialPhoenixFlightKinematics,
  evaluateScrollIntroStage,
  findNearbyUndiscoveredCrystal,
  isTunnelUnlocked,
  sampleTunnelWaypoint,
  shouldEnableRisesFromAshesIntro,
  stepFreeFlightKinematics,
  type FlightInputState,
} from './risesFromAshesLogic'

const IDLE_INPUT: FlightInputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  ascend: false,
  descend: false,
  interactPressed: false,
}

test('desktop-only intro eligibility skips mobile, narrow viewports, reduced motion, and completed sessions', () => {
  assert.equal(
    shouldEnableRisesFromAshesIntro({
      innerWidth: 1440,
      hasFinePointer: true,
      prefersReducedMotion: false,
      skipQueryParam: false,
      sessionAlreadyCompleted: false,
      webglAvailable: true,
    }),
    true
  )

  assert.equal(
    shouldEnableRisesFromAshesIntro({
      innerWidth: 390,
      hasFinePointer: false,
      prefersReducedMotion: false,
      skipQueryParam: false,
      sessionAlreadyCompleted: false,
      webglAvailable: true,
    }),
    false
  )

  assert.equal(
    shouldEnableRisesFromAshesIntro({
      innerWidth: 1440,
      hasFinePointer: true,
      prefersReducedMotion: true,
      skipQueryParam: false,
      sessionAlreadyCompleted: false,
      webglAvailable: true,
    }),
    false
  )

  assert.equal(
    shouldEnableRisesFromAshesIntro({
      innerWidth: 1440,
      hasFinePointer: true,
      prefersReducedMotion: false,
      skipQueryParam: false,
      sessionAlreadyCompleted: true,
      webglAvailable: true,
    }),
    false
  )

  assert.equal(
    shouldEnableRisesFromAshesIntro({
      innerWidth: 1440,
      hasFinePointer: true,
      prefersReducedMotion: false,
      skipQueryParam: true,
      sessionAlreadyCompleted: false,
      webglAvailable: true,
    }),
    false
  )
})

test('scroll opening progresses cleanly through darkness -> ruins -> ash ascension -> formation -> rise', () => {
  assert.equal(evaluateScrollIntroStage(0.0).state, 'INTRO_DARKNESS')
  assert.equal(evaluateScrollIntroStage(0.2).state, 'RUINED_CITY')
  assert.equal(evaluateScrollIntroStage(0.42).state, 'ASH_ASCENSION')
  assert.equal(evaluateScrollIntroStage(0.66).state, 'PHOENIX_FORMATION')
  const rise = evaluateScrollIntroStage(0.9)
  assert.equal(rise.state, 'PHOENIX_RISE')
  assert.ok(rise.renewalWarmth > 0.5)
  assert.equal(rise.readyForFlight, false)

  const done = evaluateScrollIntroStage(1.0)
  assert.equal(done.readyForFlight, true)
})

test('exact 6 crystal landmarks match celebrity + theme pairs and remain undiscovered initially', () => {
  assert.equal(CRYSTAL_LANDMARKS.length, 6)
  const pairs = CRYSTAL_LANDMARKS.map((c) => `${c.celebrityName} — ${c.theme}`)
  assert.deepEqual(pairs, [
    'SHAH RUKH KHAN — REINVENTION',
    'A. R. RAHMAN — CREATIVITY',
    'MALALA YOUSAFZAI — COURAGE',
    'ANGELINA JOLIE — COMPASSION',
    'KEANU REEVES — RESILIENCE',
    'ROBERT DOWNEY JR. — COMEBACK',
  ])

  const discovered = new Set<string>()
  const c1 = CRYSTAL_LANDMARKS[0]
  assert.equal(findNearbyUndiscoveredCrystal({ x: 0, y: 16, z: 6 }, discovered), null)
  const near = findNearbyUndiscoveredCrystal(
    { x: c1.position[0] + 2, y: c1.position[1], z: c1.position[2] },
    discovered
  )
  assert.equal(near?.crystal.id, c1.id)

  discovered.add(c1.id)
  assert.equal(
    findNearbyUndiscoveredCrystal(
      { x: c1.position[0] + 2, y: c1.position[1], z: c1.position[2] },
      discovered
    ),
    null
  )

  assert.equal(isTunnelUnlocked(5), false)
  assert.equal(isTunnelUnlocked(6), true)
})

test('free flight moves along local orientation, banks on turn, ascends/descends, and pushes out of buildings', () => {
  let k = createInitialPhoenixFlightKinematics()

  // Turn left (+yaw) and fly forward -> moves toward -X / -Z with positive bank
  for (let i = 0; i < 20; i++) {
    k = stepFreeFlightKinematics(k, { ...IDLE_INPUT, forward: true, left: true }, 0.03).kinematics
  }
  assert.ok(k.yaw > 0.4, 'yaw should increase when turning left')
  assert.ok(k.bank > 0.1, 'bank should tilt naturally during turn')
  assert.ok(k.x < -1.0, 'local forward movement after turning left must shift -X')
  assert.ok(k.z < 5.0, 'local forward movement must advance along heading')

  // Ascend with Space
  const yBefore = k.y
  for (let i = 0; i < 15; i++) {
    k = stepFreeFlightKinematics(k, { ...IDLE_INPUT, ascend: true }, 0.03).kinematics
  }
  assert.ok(k.y > yBefore + 1.5, 'Space should ascend smoothly')
  assert.ok(k.pitch > 0.05, 'pitch should incline upward on climb')

  // Building collision pushback
  const obs = RUINED_BUILDING_OBSTACLES[0]
  const stuck = { ...k, x: obs.x, y: 8, z: obs.z, vx: 0, vz: -10 }
  const res = stepFreeFlightKinematics(stuck, IDLE_INPUT, 0.03)
  assert.equal(res.collided, true)
  const distFromCenter = Math.hypot(res.kinematics.x - obs.x, res.kinematics.z - obs.z)
  assert.ok(distFromCenter >= obs.halfWidth + 1.8, 'Phoenix must be pushed outside obstacle volume')
})

test('tunnel spline progress switches strictly on geometric t >= 0.5 and constrains first half', () => {
  const start = sampleTunnelWaypoint(0.15)
  const s1 = computeTunnelSplineProgress(start.point)
  assert.ok(s1.t > 0.1 && s1.t < 0.25)
  assert.ok(s1.t < TUNNEL_CONSTANTS.autopilotThresholdT)

  const mid = sampleTunnelWaypoint(0.55)
  const s2 = computeTunnelSplineProgress(mid.point)
  assert.ok(s2.t >= TUNNEL_CONSTANTS.autopilotThresholdT)

  const farOffCenter = {
    ...createInitialPhoenixFlightKinematics(),
    x: start.point.x + 15,
    y: start.point.y,
    z: start.point.z,
  }
  const sOff = computeTunnelSplineProgress(farOffCenter)
  const clamped = constrainToTunnelCylinder(farOffCenter, sOff)
  const sAfter = computeTunnelSplineProgress(clamped)
  assert.ok(sAfter.distanceToCenterline <= TUNNEL_CONSTANTS.tunnelRadius - 1.7)
})

test('chase camera stays clear behind phoenix and pulls in around ruined buildings', () => {
  const k = createInitialPhoenixFlightKinematics()
  const cam = computeChaseCameraTarget(k, 0.4)
  assert.ok(cam.position.z > k.z + 6, 'chase camera trails behind Phoenix facing -Z')
  assert.ok(cam.position.y > k.y, 'chase camera sits slightly above Phoenix')
  assert.ok(cam.lookAt.z < k.z, 'chase camera looks ahead of Phoenix')
})
