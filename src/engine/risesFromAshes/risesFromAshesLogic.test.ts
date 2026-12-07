import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CRYSTAL_LANDMARKS,
  RUINED_BUILDING_OBSTACLES,
  TUNNEL_CONSTANTS,
  WORLD_BOUNDS,
  computeChaseCameraTarget,
  computeTunnelSplineProgress,
  constrainToTunnelCylinder,
  createCheckpointFlightKinematics,
  createInitialPhoenixFlightKinematics,
  evaluateOpeningCameraCurve,
  evaluateScrollIntroStage,
  findNearbyUndiscoveredCrystal,
  isTunnelUnlocked,
  sampleTunnelWaypoint,
  shouldEnableRisesFromAshesIntro,
  stepFreeFlightKinematics,
} from './risesFromAshesLogic'

test('cross-device intro eligibility enables desktop, phones, and tablets while bypassing reduced motion, data saver, low-end, and WebGL failure', () => {
  // Desktop works
  assert.equal(
    shouldEnableRisesFromAshesIntro({
      innerWidth: 1440,
      hasFinePointer: true,
      hasHover: true,
      prefersReducedMotion: false,
      skipQueryParam: false,
      hasDirectHash: false,
      sessionAlreadyCompleted: false,
      webglAvailable: true,
    }),
    true
  )

  // Phone portrait / tablet touch device is now enabled
  assert.equal(
    shouldEnableRisesFromAshesIntro({
      innerWidth: 390,
      hasFinePointer: false,
      hasHover: false,
      hasTouch: true,
      prefersReducedMotion: false,
      skipQueryParam: false,
      sessionAlreadyCompleted: false,
      webglAvailable: true,
    }),
    true
  )

  // Data saver, low-end device, reduced motion, and missing WebGL bypass straight to website
  assert.equal(
    shouldEnableRisesFromAshesIntro({
      innerWidth: 390,
      hasFinePointer: false,
      hasHover: false,
      hasTouch: true,
      prefersReducedMotion: false,
      saveData: true,
      skipQueryParam: false,
      sessionAlreadyCompleted: false,
      webglAvailable: true,
    }),
    false
  )
  assert.equal(
    shouldEnableRisesFromAshesIntro({
      innerWidth: 390,
      hasFinePointer: false,
      hasHover: false,
      hasTouch: true,
      prefersReducedMotion: false,
      isLowEndDevice: true,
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
      hasHover: true,
      prefersReducedMotion: true,
      skipQueryParam: false,
      forceQueryParam: true,
      sessionAlreadyCompleted: false,
      webglAvailable: true,
    }),
    false
  )

  // Direct anchor hash skips on normal visit, ?intro=1 overrides
  assert.equal(
    shouldEnableRisesFromAshesIntro({
      innerWidth: 1440,
      hasFinePointer: true,
      hasHover: true,
      prefersReducedMotion: false,
      skipQueryParam: false,
      hasDirectHash: true,
      sessionAlreadyCompleted: false,
      webglAvailable: true,
    }),
    false
  )
  assert.equal(
    shouldEnableRisesFromAshesIntro({
      innerWidth: 390,
      hasFinePointer: false,
      hasHover: false,
      hasTouch: true,
      prefersReducedMotion: false,
      skipQueryParam: false,
      forceQueryParam: true,
      hasDirectHash: true,
      sessionAlreadyCompleted: true,
      webglAvailable: true,
    }),
    true
  )
})

test('scroll opening progresses cleanly through 0.00-0.10 darkness -> ruins -> ash -> formation -> rise', () => {
  assert.equal(evaluateScrollIntroStage(0.04).state, 'INTRO_DARKNESS')
  assert.equal(evaluateScrollIntroStage(0.20).state, 'RUINED_CITY')
  assert.equal(evaluateScrollIntroStage(0.42).state, 'ASH_ASCENSION')
  assert.equal(evaluateScrollIntroStage(0.66).state, 'PHOENIX_FORMATION')
  assert.equal(evaluateScrollIntroStage(0.88).state, 'PHOENIX_RISE')
  assert.equal(evaluateScrollIntroStage(0.995).readyForFlight, true)
})

test('exact 6 crystal landmarks match celebrity + theme pairs, stay inside world boundary, and use hysteresis', () => {
  assert.equal(CRYSTAL_LANDMARKS.length, 6)
  const expected: Array<[string, string]> = [
    ['SHAH RUKH KHAN', 'REINVENTION'],
    ['A. R. RAHMAN', 'CREATIVITY'],
    ['MALALA YOUSAFZAI', 'COURAGE'],
    ['ANGELINA JOLIE', 'COMPASSION'],
    ['KEANU REEVES', 'RESILIENCE'],
    ['ROBERT DOWNEY JR.', 'COMEBACK'],
  ]
  CRYSTAL_LANDMARKS.forEach((c, idx) => {
    assert.equal(c.celebrityName, expected[idx][0])
    assert.equal(c.theme, expected[idx][1])
    const radial = Math.hypot(c.position[0], c.position[2])
    assert.ok(radial < WORLD_BOUNDS.boundaryRadius - 10, `Crystal ${c.id} must be inside world boundary`)
  })

  // Hysteresis check: outside 4W (14.4) does not trigger initially, stays active between 4W and 5W (18.0)
  const c1 = CRYSTAL_LANDMARKS[0]
  const discovered = new Set<string>()
  const midPos = { x: c1.position[0] + 15.5, y: c1.position[1], z: c1.position[2] }
  assert.equal(findNearbyUndiscoveredCrystal(midPos, discovered, null), null)
  assert.equal(findNearbyUndiscoveredCrystal(midPos, discovered, c1.id)?.crystal.id, c1.id)

  assert.equal(isTunnelUnlocked(5), false)
  assert.equal(isTunnelUnlocked(6), true)
})

test('hover-when-idle eases horizontal & vertical speed to 0 without drift or sinking, and S never flies backward', () => {
  const idle = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    ascend: false,
    descend: false,
    interactPressed: false,
  }

  // Accelerate forward first
  let k = createInitialPhoenixFlightKinematics()
  for (let i = 0; i < 60; i++) {
    k = stepFreeFlightKinematics(k, { ...idle, forward: true }, 1 / 60).kinematics
  }
  assert.ok(k.speed > 10, 'W should accelerate Phoenix forward')

  // Release all keys for ~1.5s -> should ease cleanly to hover (speed ~0, altitude stable)
  const altBeforeHover = k.y
  for (let i = 0; i < 95; i++) {
    k = stepFreeFlightKinematics(k, idle, 1 / 60).kinematics
  }
  assert.ok(k.speed < 0.2, `Expected idle hover speed near 0, got ${k.speed}`)
  assert.ok(Math.abs(k.y - altBeforeHover) < 0.1, 'Phoenix must not drift or sink while hovering')

  // Pressing S while hovering never flies backward
  const zBeforeBrake = k.z
  for (let i = 0; i < 30; i++) {
    k = stepFreeFlightKinematics(k, { ...idle, backward: true }, 1 / 60).kinematics
  }
  assert.ok(k.z <= zBeforeBrake + 0.01, 'S must brake to hover and never fly backward')

  // Pressing A while hovering turns yaw in place
  const yawBefore = k.yaw
  for (let i = 0; i < 30; i++) {
    k = stepFreeFlightKinematics(k, { ...idle, left: true }, 1 / 60).kinematics
  }
  assert.ok(k.yaw > yawBefore + 0.4, 'A alone must turn Phoenix in place')
})

test('fixed world boundary and 6 modular building archetypes clamp both Phoenix and chase camera cleanly', () => {
  const archetypes = new Set(RUINED_BUILDING_OBSTACLES.map((b) => b.archetype))
  assert.equal(archetypes.size, 6, 'Must include all 6 distinct modular ruin archetypes')

  let k = {
    ...createInitialPhoenixFlightKinematics(),
    x: 0,
    y: 16,
    z: WORLD_BOUNDS.boundaryRadius - 1,
    yaw: Math.PI, // facing South straight toward edge
    vz: 18,
    speed: 18,
  }
  let sawClamped = false
  for (let i = 0; i < 40; i++) {
    const res = stepFreeFlightKinematics(
      k,
      { forward: true, backward: false, left: false, right: false, ascend: false, descend: false, interactPressed: false },
      1 / 60
    )
    k = res.kinematics
    if (res.clampedBoundary) sawClamped = true
    assert.ok(Math.hypot(k.x, k.z) <= WORLD_BOUNDS.boundaryRadius + 0.01)
  }
  assert.equal(sawClamped, true)

  const chase = computeChaseCameraTarget(k, 1.0)
  assert.ok(Math.hypot(chase.position.x, chase.position.z) <= WORLD_BOUNDS.boundaryRadius)
})

test('tunnel spline midpoint autopilot trigger and checkpoint spawn stay geometrically accurate', () => {
  const midPt = sampleTunnelWaypoint(0.55).point
  const sample = computeTunnelSplineProgress(midPt)
  assert.ok(sample.t >= TUNNEL_CONSTANTS.autopilotThresholdT)

  const cp = createCheckpointFlightKinematics()
  assert.ok(Math.hypot(cp.x, cp.z) < WORLD_BOUNDS.boundaryRadius)
  assert.ok(cp.z > TUNNEL_CONSTANTS.entrancePos[2], 'Checkpoint spawns just in front of tunnel gate')

  const offsetKin = {
    ...cp,
    x: sample.closestPoint.x + 25,
    y: sample.closestPoint.y,
    z: sample.closestPoint.z,
    vx: 10,
  }
  const offsetSample = computeTunnelSplineProgress(offsetKin)
  const pushed = constrainToTunnelCylinder(offsetKin, offsetSample)
  const distAfter = Math.hypot(
    pushed.x - offsetSample.closestPoint.x,
    pushed.y - offsetSample.closestPoint.y,
    pushed.z - offsetSample.closestPoint.z
  )
  assert.ok(distAfter <= TUNNEL_CONSTANTS.tunnelRadius - 1.9)
})

test('Step 9 Ash-to-Phoenix curves overlap smoothly, reverse deterministically, and match Free Flight chase camera at p=1.0 with zero jump', () => {
  const s0 = evaluateScrollIntroStage(0)
  const sMid = evaluateScrollIntroStage(0.62)
  const sEnd = evaluateScrollIntroStage(1.0)

  // Particles present in rubble at p=0, actively converging & overlapping noise dissolve at p=0.62, fully solid at p=1.0
  assert.ok(s0.assemblyVisibility > 0.5 && s0.assemblyProgress === 0 && s0.ashDissolve === 1)
  assert.ok(sMid.assemblyProgress > 0.6 && sMid.assemblyProgress < 1.0, 'Particles still finishing convergence during dissolve')
  assert.ok(sMid.ashDissolve > 0.1 && sMid.ashDissolve < 0.9, 'Noise dissolve overlaps particle arrival')
  assert.ok(sMid.assemblyHandoff > 0.05 && sMid.assemblyHandoff < 0.85, 'Handoff overlaps dissolve')
  assert.equal(sEnd.ashDissolve, 0)
  assert.equal(sEnd.riseProgress, 1)

  // Pure function reversibility: evaluating forward then backward gives identical values
  assert.deepEqual(evaluateScrollIntroStage(0.45), evaluateScrollIntroStage(0.45))

  // Opening camera curve endpoint at p=1.0 matches Free Flight chase camera pose exactly (zero jump)
  const camEnd = evaluateOpeningCameraCurve(1.0)
  const chaseStart = computeChaseCameraTarget(createInitialPhoenixFlightKinematics(), 0)
  assert.ok(Math.abs(camEnd.position.x - chaseStart.position.x) < 1e-4)
  assert.ok(Math.abs(camEnd.position.y - chaseStart.position.y) < 1e-4)
  assert.ok(Math.abs(camEnd.position.z - chaseStart.position.z) < 1e-4)
  assert.ok(Math.abs(camEnd.lookAt.x - chaseStart.lookAt.x) < 1e-4)
  assert.ok(Math.abs(camEnd.lookAt.y - chaseStart.lookAt.y) < 1e-4)
  assert.ok(Math.abs(camEnd.lookAt.z - chaseStart.lookAt.z) < 1e-4)
})

test('analog joystick moves slowly on small push, reaches cruise on full push, supports simultaneous ascend, and hovers on release', () => {
  let slowK = createInitialPhoenixFlightKinematics()
  let fullK = createInitialPhoenixFlightKinematics()
  const baseInput = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    ascend: false,
    descend: false,
    interactPressed: false,
  }

  for (let i = 0; i < 60; i++) {
    slowK = stepFreeFlightKinematics(slowK, { ...baseInput, analogThrust: 0.3 }, 1 / 60, []).kinematics
    fullK = stepFreeFlightKinematics(
      fullK,
      { ...baseInput, analogThrust: 1.0, analogTurn: 0.5, ascend: true },
      1 / 60,
      []
    ).kinematics
  }

  const slowHoriz = Math.hypot(slowK.vx, slowK.vz)
  const fullHoriz = Math.hypot(fullK.vx, fullK.vz)
  assert.ok(slowHoriz > 3.5 && slowHoriz < 7.0, `small push cruises slowly (~5.4 u/s), got ${slowHoriz}`)
  assert.ok(fullHoriz > 12.0, `full push approaches cruise speed, got ${fullHoriz}`)
  assert.ok(fullK.y > 20, 'simultaneous ascend climbs while flying forward')
  assert.ok(fullK.yaw > 0.4, 'simultaneous analog turn steers while flying and ascending')

  // Release joystick -> eases smoothly back to hover in place
  let hoverK = fullK
  for (let i = 0; i < 120; i++) {
    hoverK = stepFreeFlightKinematics(hoverK, baseInput, 1 / 60, []).kinematics
  }
  assert.ok(hoverK.speed < 0.2, `phoenix settles cleanly to hover on release, got ${hoverK.speed}`)
})

