import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  FLIGHT_CHAPTERS,
  PORTAL_THRESHOLD_T,
  SPATIAL_FESTIVAL_CARDS,
  buildCorridorSubCurve,
  getPhoenixSplinePoint,
  getRealmWeightsAt,
  mapJourneyToSplineT,
  projectSpatialCardsToViewport,
  sampleFlightTimeline,
} from './CinematicFlightTimeline'
import {
  CANONICAL_COMPOSITIONS,
  PHOENIX_3D_BOUNDS,
  computeResponsivePhoenixCameraFraming,
  getComposition,
  resolveViewportTier,
} from './sceneCompositions'
import { DEMO_DATA } from '../config/demoLineupData'

test('timeline sampling is 100% deterministic forward and backward (zero drift)', () => {
  const checkpoints = [0, 0.08, 0.21, 0.35, 0.48, 0.63, 0.75, 0.86, 0.92, 0.95, 0.98, 1.0]
  const forward = checkpoints.map((t) => sampleFlightTimeline(t, 'desktop'))
  const reverse = [...checkpoints].reverse().map((t) => sampleFlightTimeline(t, 'desktop')).reverse()

  for (let i = 0; i < checkpoints.length; i++) {
    assert.deepEqual(forward[i].phoenixPos, reverse[i].phoenixPos)
    assert.deepEqual(forward[i].phoenixQuat, reverse[i].phoenixQuat)
    assert.deepEqual(forward[i].cameraPos, reverse[i].cameraPos)
    assert.equal(forward[i].chapter.id, reverse[i].chapter.id)
    assert.equal(forward[i].flightPhase, reverse[i].flightPhase)
    assert.equal(forward[i].wingClip, reverse[i].wingClip)
    assert.equal(forward[i].finalLightProgress, reverse[i].finalLightProgress)
    assert.equal(forward[i].exitLightVeil, reverse[i].exitLightVeil)
    assert.equal(forward[i].heroEnvironmentBlend, reverse[i].heroEnvironmentBlend)
    assert.equal(forward[i].portalCrossed, reverse[i].portalCrossed)
  }
})

test('all 7 chapter intervals cover [0..1] continuously with physically bounded telemetry', () => {
  assert.equal(FLIGHT_CHAPTERS.length, 7)
  assert.equal(FLIGHT_CHAPTERS[0].start, 0)
  assert.equal(FLIGHT_CHAPTERS[FLIGHT_CHAPTERS.length - 1].end, 1)
  for (let i = 1; i < FLIGHT_CHAPTERS.length; i++) {
    assert.equal(FLIGHT_CHAPTERS[i].start, FLIGHT_CHAPTERS[i - 1].end)
  }

  let prevSplineT = -1
  for (let step = 0; step <= 100; step++) {
    const t = step / 100
    const s = sampleFlightTimeline(t, 'desktop')
    const st = mapJourneyToSplineT(t)
    assert.ok(st >= prevSplineT - 1e-9, `mapJourneyToSplineT must be monotonically non-decreasing at t=${t}`)
    prevSplineT = st
    assert.ok(Math.abs(s.bankAngle) <= 0.45, `bankAngle out of bounds at t=${t}`)
    assert.ok(s.speedNorm > 0 && s.speedNorm <= 1.0, `speedNorm out of bounds at t=${t}`)
    assert.ok(s.finalLightProgress >= 0 && s.finalLightProgress <= 1, `finalLightProgress out of bounds at t=${t}`)
    assert.ok(s.exitLightVeil >= 0 && s.exitLightVeil <= 0.9, `exitLightVeil must remain controlled <= 0.9 at t=${t}`)
    assert.ok(s.tunnelExitFade >= 0 && s.tunnelExitFade <= 1, `tunnelExitFade out of bounds at t=${t}`)
    assert.ok(s.heroEnvironmentBlend >= 0 && s.heroEnvironmentBlend <= 1, `heroEnvironmentBlend out of bounds at t=${t}`)
    assert.ok(s.tunnelSpeedFactor >= 1.0, `tunnelSpeedFactor must be >= 1 at t=${t}`)
    const qLen = Math.hypot(...s.phoenixQuat)
    assert.ok(Math.abs(qLen - 1) < 1e-4, `quaternion must stay unit length at t=${t}`)
    const tanLen = Math.hypot(...s.forwardTangent)
    assert.ok(Math.abs(tanLen - 1) < 1e-4, `tangent must stay unit length at t=${t}`)
  }
})

test('6-phase tunnel exit transitions continuously with zero teleportation into exact Hero composition at p=1.0', () => {
  for (const tier of ['desktop', 'tablet', 'mobile'] as const) {
    const hero = getComposition('hero', tier)
    const approach = sampleFlightTimeline(0.84, tier)
    const entering = sampleFlightTimeline(0.92, tier)
    const portalPeak = sampleFlightTimeline(PORTAL_THRESHOLD_T, tier)
    const emerging = sampleFlightTimeline(0.96, tier)
    const end = sampleFlightTimeline(1.0, tier)

    // Phases 1-3: tunnel is pure orange/obsidian (heroEnvironmentBlend = 0), approaching opening
    assert.equal(approach.heroEnvironmentBlend, 0)
    assert.equal(approach.portalCrossed, false)
    assert.ok(entering.tunnelExitStretch > 0.65, 'Phase 3 must stretch tunnel outward')
    assert.ok(entering.finalLightProgress > 0.85)

    // Phase 4: controlled champagne-white light peak (never clipped 1.0 whiteout!)
    assert.ok(portalPeak.exitLightVeil > 0.72 && portalPeak.exitLightVeil <= 0.88)
    assert.equal(portalPeak.portalCrossed, true)

    // Phase 5: Phoenix genuinely emerges out of light while veil parts & Hero sky blooms in
    assert.ok(emerging.exitLightVeil < portalPeak.exitLightVeil)
    assert.ok(emerging.heroEnvironmentBlend > 0.65)
    assert.equal(emerging.wingClip, 'Glide')
    assert.ok(emerging.phoenixPos[2] < hero.phoenixPos[2], 'Phoenix must emerge forward toward Hero Z')

    // Phase 6 (p = 1.0): EXACT zero-teleport convergence onto Hero composition!
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.abs(end.phoenixPos[i] - hero.phoenixPos[i]) < 1e-5, `${tier} phoenixPos[${i}] mismatch at p=1.0`)
      assert.ok(Math.abs(end.cameraPos[i] - hero.cameraPos[i]) < 1e-5, `${tier} cameraPos[${i}] mismatch at p=1.0`)
      assert.ok(Math.abs(end.cameraLookAt[i] - hero.cameraLookAt[i]) < 1e-5, `${tier} cameraLookAt[${i}] mismatch at p=1.0`)
    }
    assert.ok(Math.abs(end.phoenixScale - hero.phoenixScale) < 1e-5, `${tier} phoenixScale mismatch at p=1.0`)
    assert.ok(Math.abs(end.cameraFov - hero.cameraFov) < 1e-5, `${tier} cameraFov mismatch at p=1.0`)
    assert.equal(end.exitLightVeil, 0)
    assert.equal(end.tunnelExitFade, 0)
    assert.equal(end.heroEnvironmentBlend, 1)

    const expectedHeroQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(hero.phoenixRot[0], hero.phoenixRot[1], hero.phoenixRot[2], 'XYZ')
    )
    const endQuat = new THREE.Quaternion(...end.phoenixQuat)
    assert.ok(Math.abs(endQuat.dot(expectedHeroQuat)) > 0.9999, `${tier} phoenixQuat must match Hero exactly at p=1.0`)
  }
})

test('opening particle formation holds Phoenix poised while camera dollies in, then launches forward into tunnel & final light', () => {
  const start = sampleFlightTimeline(0.0, 'desktop')
  const midForm = sampleFlightTimeline(0.22, 'desktop')
  const takeoff = sampleFlightTimeline(0.35, 'desktop')
  const tunnel = sampleFlightTimeline(0.63, 'desktop')
  const finalLight = sampleFlightTimeline(0.90, 'desktop')

  assert.deepEqual(start.phoenixPos, midForm.phoenixPos)
  assert.ok(start.cameraPos[2] - midForm.cameraPos[2] > 1.8, 'Camera should dolly inward during particle formation')
  assert.equal(start.flightPhase, 'particles')
  assert.equal(midForm.flightPhase, 'formation')
  assert.equal(takeoff.wingClip, 'Call')

  assert.ok(tunnel.phoenixPos[2] < -70)
  assert.ok(finalLight.phoenixPos[2] < -165)
  assert.ok(finalLight.finalLightProgress > 0.7)
  assert.ok(finalLight.tunnelSpeedFactor > 2.0)
  assert.ok(finalLight.cameraFov > start.cameraFov + 5)
})

test('realm weights peak cleanly in their designated chapters without NaN', () => {
  const samples = [0.05, 0.35, 0.55, 0.78, 0.96]
  for (const t of samples) {
    const w = getRealmWeightsAt(t)
    for (const val of Object.values(w)) {
      assert.ok(Number.isFinite(val) && val >= 0 && val <= 1)
    }
  }
  assert.ok(getRealmWeightsAt(0.05).formation > 0.95)
  assert.ok(getRealmWeightsAt(0.35).awakening > 0.9)
  assert.ok(getRealmWeightsAt(0.55).emberCorridor > 0.9)
  assert.ok(getRealmWeightsAt(0.78).spatialPassage > 0.9)
  assert.ok(getRealmWeightsAt(0.96).finalExpanse > 0.9)
})

test('DEMO_DATA crystals sit inside the multidimensional tunnel chapter with 6 unique performers and clear flight lane', () => {
  assert.equal(DEMO_DATA.isPrototypeLineup, true)
  assert.equal(SPATIAL_FESTIVAL_CARDS.length, 6)

  const artists = new Set(SPATIAL_FESTIVAL_CARDS.map((c) => c.title))
  const descriptions = new Set(SPATIAL_FESTIVAL_CARDS.map((c) => c.details))
  const variants = new Set(SPATIAL_FESTIVAL_CARDS.map((c) => c.crystalVariant))
  assert.equal(artists.size, 6, 'Every crystal must feature a unique artist')
  assert.equal(descriptions.size, 6, 'Every crystal must feature a unique description')
  assert.equal(variants.size, 6, 'Every crystal must have a unique geometric variation index')

  const allowedSchedules = new Set(['DAY 01', 'DAY 02', 'DAY 03'])
  for (const card of SPATIAL_FESTIVAL_CARDS) {
    assert.ok(card.focusT >= 0.42 && card.focusT <= 0.78, `Crystal ${card.id} must sit inside the tunnel window`)
    assert.ok(allowedSchedules.has(card.scheduleLabel), `Schedule must be DAY 01-03: ${card.scheduleLabel}`)
    assert.equal(card.hasAshReveal, true)
    assert.equal(card.isDemoPrototype, true)

    const spinePt = getPhoenixSplinePoint(card.focusT, new THREE.Vector3())
    const dx = card.worldPos[0] - spinePt.x
    const dy = card.worldPos[1] - spinePt.y
    const dz = card.worldPos[2] - spinePt.z
    assert.ok(Math.hypot(dx, dy, dz) >= 3.2, `Crystal ${card.id} must not obstruct Phoenix flight lane`)
  }

  const sample = sampleFlightTimeline(SPATIAL_FESTIVAL_CARDS[0].focusT, 'desktop')
  const camera = new THREE.PerspectiveCamera(sample.cameraFov, 1440 / 900, 0.1, 260)
  camera.position.set(...sample.cameraPos)
  camera.lookAt(...sample.cameraLookAt)
  camera.updateMatrixWorld()

  const projected = projectSpatialCardsToViewport(
    camera,
    SPATIAL_FESTIVAL_CARDS[0].focusT,
    1440,
    900,
    true,
    []
  )
  assert.equal(projected[0].visible, true)
  assert.equal(projected[0].interactive, true)
  assert.ok(projected[0].pixelHeight >= 160 && projected[0].pixelHeight <= 440)
  assert.ok(projected[0].pixelWidth >= 118 && projected[0].pixelWidth <= 260)

  const curve = buildCorridorSubCurve(0.35, PORTAL_THRESHOLD_T, 48)
  assert.ok(curve.getLength() > 150)
})

test('mobile portrait and landscape viewports keep Phoenix, particle formation, and 3D crystal.glb inside safe screen bounds', () => {
  const portraitAspect = 390 / 844
  const landscapeAspect = 844 / 390

  const pStart = sampleFlightTimeline(0.0, 'mobile', portraitAspect)
  const pForm = sampleFlightTimeline(0.22, 'mobile', portraitAspect)
  const lStart = sampleFlightTimeline(0.0, 'mobile', landscapeAspect)

  assert.equal(pStart.flightPhase, 'particles')
  assert.equal(pForm.flightPhase, 'formation')
  assert.ok(pStart.cameraPos[2] > lStart.cameraPos[2], 'Portrait phone pulls camera back further than landscape to fit wingspan')
  assert.ok(pStart.cameraFov > lStart.cameraFov, 'Portrait phone uses slightly wider vertical FOV')

  // Verify projected crystal overlay fits cleanly inside 320px and 390px viewports without horizontal clipping
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [844, 390],
  ] as const) {
    const aspect = w / h
    const sample = sampleFlightTimeline(SPATIAL_FESTIVAL_CARDS[0].focusT, 'mobile', aspect)
    const cam = new THREE.PerspectiveCamera(sample.cameraFov, aspect, 0.1, 260)
    cam.position.set(...sample.cameraPos)
    cam.lookAt(...sample.cameraLookAt)
    cam.updateMatrixWorld()

    const projected = projectSpatialCardsToViewport(
      cam,
      SPATIAL_FESTIVAL_CARDS[0].focusT,
      w,
      h,
      true,
      []
    )
    const card0 = projected[0]
    assert.equal(card0.visible, true, `Crystal 0 must be visible at ${w}x${h}`)
    assert.equal(card0.interactive, true, `Crystal 0 must be interactive at ${w}x${h}`)
    const halfW = (216 * card0.scale) * 0.5
    assert.ok(card0.pxX - halfW >= 0, `Crystal overlay left edge must not clip at ${w}x${h}`)
    assert.ok(card0.pxX + halfW <= w + 1, `Crystal overlay right edge must not clip at ${w}x${h}`)
  }
})

test('Phoenix occupies the exact same relative screen position and unclipped 3D bounding box across mobile, tablet, laptop, and desktop viewports', () => {
  const viewports = [
    [320, 568],
    [360, 800],
    [375, 812],
    [390, 844],
    [412, 915],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ] as const

  function projectPhoenixScreenAnchorAndBounds(
    phoenixPos: [number, number, number],
    phoenixScale: number,
    cameraPos: [number, number, number],
    cameraLookAt: [number, number, number],
    cameraFov: number,
    aspect: number
  ) {
    const cam = new THREE.PerspectiveCamera(cameraFov, aspect, 0.1, 260)
    cam.position.set(...cameraPos)
    cam.lookAt(...cameraLookAt)
    cam.updateMatrixWorld()

    const cm = new THREE.Vector3(
      phoenixPos[0] + PHOENIX_3D_BOUNDS.visualCenterOffset[0],
      phoenixPos[1] + PHOENIX_3D_BOUNDS.visualCenterOffset[1],
      phoenixPos[2] + PHOENIX_3D_BOUNDS.visualCenterOffset[2]
    )
    const leftWing = cm
      .clone()
      .add(new THREE.Vector3(-PHOENIX_3D_BOUNDS.wingspanHalfWidth * phoenixScale, 0, 0))
    const rightWing = cm
      .clone()
      .add(new THREE.Vector3(PHOENIX_3D_BOUNDS.wingspanHalfWidth * phoenixScale, 0, 0))
    const topCrest = cm
      .clone()
      .add(new THREE.Vector3(0, PHOENIX_3D_BOUNDS.verticalHalfHeight * phoenixScale, 0))
    const bottomTail = cm
      .clone()
      .add(new THREE.Vector3(0, -PHOENIX_3D_BOUNDS.verticalHalfHeight * phoenixScale, 0))

    cm.project(cam)
    leftWing.project(cam)
    rightWing.project(cam)
    topCrest.project(cam)
    bottomTail.project(cam)

    return {
      screenX: (cm.x + 1) * 0.5,
      screenY: (1 - cm.y) * 0.5,
      leftEdge: (leftWing.x + 1) * 0.5,
      rightEdge: (rightWing.x + 1) * 0.5,
      topEdge: (1 - topCrest.y) * 0.5,
      bottomEdge: (1 - bottomTail.y) * 0.5,
    }
  }

  // 1. Verify Scene Compositions (Hero, Rebirth, Excited) maintain invariant normalized screen position across all viewports
  for (const sceneId of ['hero', 'rebirth', 'excited'] as const) {
    const refComp = computeResponsivePhoenixCameraFraming(CANONICAL_COMPOSITIONS[sceneId], 1440 / 900)
    const refProj = projectPhoenixScreenAnchorAndBounds(
      refComp.phoenixPos,
      refComp.phoenixScale,
      refComp.cameraPos,
      refComp.cameraLookAt,
      refComp.cameraFov,
      1440 / 900
    )

    for (const [w, h] of viewports) {
      const aspect = w / h
      const tier = resolveViewportTier(w, h)
      const comp = getComposition(sceneId, tier, aspect)
      const proj = projectPhoenixScreenAnchorAndBounds(
        comp.phoenixPos,
        comp.phoenixScale,
        comp.cameraPos,
        comp.cameraLookAt,
        comp.cameraFov,
        aspect
      )

      assert.ok(
        Math.abs(proj.screenX - refProj.screenX) < 0.015,
        `[${sceneId} @ ${w}x${h}] screenX (${proj.screenX.toFixed(3)}) must match 1440x900 reference (${refProj.screenX.toFixed(3)})`
      )
      assert.ok(
        Math.abs(proj.screenY - refProj.screenY) < 0.015,
        `[${sceneId} @ ${w}x${h}] screenY (${proj.screenY.toFixed(3)}) must match 1440x900 reference (${refProj.screenY.toFixed(3)})`
      )
      assert.ok(
        proj.leftEdge >= 0.03 && proj.rightEdge <= 0.97,
        `[${sceneId} @ ${w}x${h}] full wingspan must remain unclipped inside viewport: [${proj.leftEdge.toFixed(3)}, ${proj.rightEdge.toFixed(3)}]`
      )
      assert.ok(
        proj.topEdge >= 0.03 && proj.bottomEdge <= 0.97,
        `[${sceneId} @ ${w}x${h}] full head-to-tail envelope must remain unclipped: [${proj.topEdge.toFixed(3)}, ${proj.bottomEdge.toFixed(3)}]`
      )
    }
  }

  // 2. Verify Flight Timeline stages (Formation, Feather-to-Phoenix, Awakening, Takeoff, Tunnel, Final Reveal)
  const timelineCheckpoints = [0.0, 0.15, 0.28, 0.35, 0.63, 0.96, 1.0]
  for (const p of timelineCheckpoints) {
    const refSample = sampleFlightTimeline(p, 'desktop', 1440 / 900)
    const refProj = projectPhoenixScreenAnchorAndBounds(
      refSample.phoenixPos,
      refSample.phoenixScale,
      refSample.cameraPos,
      refSample.cameraLookAt,
      refSample.cameraFov,
      1440 / 900
    )

    for (const [w, h] of viewports) {
      const aspect = w / h
      const tier = resolveViewportTier(w, h)
      const sample = sampleFlightTimeline(p, tier, aspect)
      const proj = projectPhoenixScreenAnchorAndBounds(
        sample.phoenixPos,
        sample.phoenixScale,
        sample.cameraPos,
        sample.cameraLookAt,
        sample.cameraFov,
        aspect
      )

      assert.ok(
        Math.abs(proj.screenX - refProj.screenX) < 0.018,
        `[Flight p=${p} @ ${w}x${h}] screenX (${proj.screenX.toFixed(3)}) must match reference (${refProj.screenX.toFixed(3)})`
      )
      assert.ok(
        Math.abs(proj.screenY - refProj.screenY) < 0.018,
        `[Flight p=${p} @ ${w}x${h}] screenY (${proj.screenY.toFixed(3)}) must match reference (${refProj.screenY.toFixed(3)})`
      )
    }
  }
})

