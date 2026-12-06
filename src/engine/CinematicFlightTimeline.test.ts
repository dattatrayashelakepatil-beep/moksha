import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import {
  FLIGHT_CHAPTERS,
  SPATIAL_FESTIVAL_CARDS,
  getFlightChapterAt,
  getRealmWeightsAt,
  projectSpatialCardsToViewport,
  sampleFlightTimeline,
  type ProjectedSpatialCard,
} from './CinematicFlightTimeline'

test('timeline sampling is 100% deterministic forward and backward (zero drift)', () => {
  const checkpoints = [0, 0.08, 0.19, 0.32, 0.47, 0.63, 0.75, 0.85, 0.96, 1.0]
  const forward = checkpoints.map((p) => sampleFlightTimeline(p, 'desktop'))
  const backward = [...checkpoints].reverse().map((p) => sampleFlightTimeline(p, 'desktop')).reverse()

  for (let i = 0; i < checkpoints.length; i++) {
    assert.deepEqual(forward[i].phoenixPos, backward[i].phoenixPos)
    assert.deepEqual(forward[i].cameraPos, backward[i].cameraPos)
    assert.deepEqual(forward[i].phoenixQuat, backward[i].phoenixQuat)
    assert.equal(forward[i].cameraFov, backward[i].cameraFov)
    assert.equal(forward[i].cameraRoll, backward[i].cameraRoll)
  }
})

test('all 7 chapter intervals cover [0..1] continuously with finite bounded poses', () => {
  assert.equal(FLIGHT_CHAPTERS[0].start, 0)
  assert.equal(FLIGHT_CHAPTERS[FLIGHT_CHAPTERS.length - 1].end, 1)

  for (let i = 1; i < FLIGHT_CHAPTERS.length; i++) {
    assert.equal(FLIGHT_CHAPTERS[i].start, FLIGHT_CHAPTERS[i - 1].end)
  }

  for (let step = 0; step <= 100; step++) {
    const p = step / 100
    const s = sampleFlightTimeline(p, 'desktop')
    for (const v of [...s.phoenixPos, ...s.cameraPos, ...s.cameraLookAt, ...s.phoenixQuat]) {
      assert.ok(Number.isFinite(v), `Non-finite value at progress ${p}`)
    }
    assert.ok(s.cameraFov >= 40 && s.cameraFov <= 58, `FOV out of comfortable range: ${s.cameraFov}`)
    assert.ok(Math.abs(s.cameraRoll) <= 0.15, `Camera roll too aggressive: ${s.cameraRoll}`)
    assert.ok(s.cursorSecondaryWeight >= 0 && s.cursorSecondaryWeight <= 0.25)
  }
})

test('vertical ascension climbs strongly in Y and descent drops smoothly into Final Expanse', () => {
  const beforeAscent = sampleFlightTimeline(0.56, 'desktop')
  const peakAscent = sampleFlightTimeline(0.71, 'desktop')
  const afterDescent = sampleFlightTimeline(0.92, 'desktop')

  assert.ok(
    peakAscent.phoenixPos[1] - beforeAscent.phoenixPos[1] > 18,
    'Phoenix should climb noticeably during Vertical Ascension'
  )
  assert.ok(
    peakAscent.phoenixPos[1] - afterDescent.phoenixPos[1] > 14,
    'Phoenix should descend noticeably during The Descent'
  )
  assert.equal(getFlightChapterAt(0.02).id, 'awakening')
  assert.equal(getFlightChapterAt(0.64).id, 'ascension')
  assert.equal(getFlightChapterAt(0.74).id, 'passage')
  assert.equal(getFlightChapterAt(0.84).id, 'descent')
  assert.equal(getFlightChapterAt(0.95).id, 'reveal')
})

test('realm weights peak cleanly in their designated chapters without NaN', () => {
  const rAwaken = getRealmWeightsAt(0.02)
  const rEmber = getRealmWeightsAt(0.24)
  const rAscent = getRealmWeightsAt(0.65)
  const rPassage = getRealmWeightsAt(0.75)
  const rDescent = getRealmWeightsAt(0.85)
  const rFinal = getRealmWeightsAt(0.97)

  assert.ok(rAwaken.awakening > 0.9)
  assert.ok(rEmber.emberCorridor > 0.9)
  assert.ok(rAscent.verticalAscension > 0.9)
  assert.ok(rPassage.spatialPassage > 0.9)
  assert.ok(rDescent.descent > 0.9)
  assert.ok(rFinal.finalExpanse > 0.9)
})

test('spatial festival cards alternate flanks, use real project photos, and project cleanly at focusT', () => {
  assert.ok(SPATIAL_FESTIVAL_CARDS.length >= 6)
  const ashCards = SPATIAL_FESTIVAL_CARDS.filter((c) => c.hasAshReveal)
  assert.ok(ashCards.length >= 4, 'At least 4 performer cards should have Ashfall reveal')
  for (const card of ashCards) {
    assert.ok(card.hasLocalPhoto && card.photoUrl?.startsWith('/assets/guests/'))
  }

  const camera = new THREE.PerspectiveCamera(44, 1440 / 900, 0.1, 240)
  const buffer: ProjectedSpatialCard[] = []

  for (const card of SPATIAL_FESTIVAL_CARDS) {
    const sample = sampleFlightTimeline(card.focusT, 'desktop')
    camera.position.set(...sample.cameraPos)
    camera.fov = sample.cameraFov
    camera.updateProjectionMatrix()
    camera.lookAt(...sample.cameraLookAt)
    camera.updateMatrixWorld()

    projectSpatialCardsToViewport(camera, card.focusT, 1440, 900, true, buffer)
    const proj = buffer.find((p) => p.id === card.id)
    assert.ok(proj, `Missing projection for ${card.id}`)
    assert.ok(proj.visible, `Card ${card.id} should be visible at focusT=${card.focusT}`)
    assert.ok(proj.opacity > 0.55, `Card ${card.id} opacity too low at focusT: ${proj.opacity}`)
    assert.ok(proj.pxX > 120 && proj.pxX < 1320, `Card ${card.id} clipped horizontally: ${proj.pxX}`)
    assert.ok(proj.pxY > 120 && proj.pxY < 780, `Card ${card.id} clipped vertically: ${proj.pxY}`)

    const activeAshCount = buffer.filter((b) => b.ashActive).length
    assert.ok(activeAshCount <= 3, `Simultaneous active Ashfall cards exceeded cap: ${activeAshCount}`)
  }
})
