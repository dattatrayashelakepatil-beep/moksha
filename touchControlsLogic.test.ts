import test from 'node:test'
import assert from 'node:assert/strict'
import {
  JOYSTICK_DEFAULTS,
  clampJoystickOrigin,
  computeJoystickOutput,
  computeOpeningSwipeDelta,
} from './touchControlsLogic'

test('joystick dead zone (~10%) zeroes flight axes while keeping visual knob responsive', () => {
  const r = JOYSTICK_DEFAULTS.ringRadiusPx
  const inside = computeJoystickOutput(0, -(r * 0.08), r, 0.1)
  assert.equal(inside.thrust, 0)
  assert.equal(inside.brake, 0)
  assert.equal(inside.turn, 0)
  assert.equal(inside.activeMagnitude, 0)
  assert.ok(Math.abs(inside.knobY) <= r)

  const atEdge = computeJoystickOutput(0, -(r * 0.1), r, 0.1)
  assert.equal(atEdge.thrust, 0)
})

test('joystick analog push scales smoothly from gentle thrust to full cruise and clamps knob inside ring', () => {
  const r = 60
  const smallPush = computeJoystickOutput(0, -24, r, 0.1)
  const fullPush = computeJoystickOutput(0, -140, r, 0.1)

  assert.ok(smallPush.thrust > 0.1 && smallPush.thrust < 0.5, 'small push produces gentle thrust')
  assert.equal(smallPush.brake, 0)
  assert.equal(fullPush.thrust, 1)
  assert.equal(fullPush.brake, 0)
  assert.ok(
    Math.hypot(fullPush.knobX, fullPush.knobY) <= r + 1e-6,
    'visual knob stays strictly inside ring'
  )
})

test('joystick pull down brakes cleanly and left/right steer with proper signs', () => {
  const r = 60
  const brake = computeJoystickOutput(0, 60, r, 0.1)
  assert.equal(brake.thrust, 0)
  assert.equal(brake.brake, 1)

  const left = computeJoystickOutput(-60, 0, r, 0.1)
  assert.equal(left.turn, 1)
  assert.equal(left.thrust, 0)

  const right = computeJoystickOutput(60, 0, r, 0.1)
  assert.equal(right.turn, -1)
  assert.equal(right.thrust, 0)

  // Diagonal up-left moves forward AND turns left simultaneously
  const diag = computeJoystickOutput(-50, -50, r, 0.1)
  assert.ok(diag.thrust > 0.5)
  assert.ok(diag.turn > 0.5)
  assert.ok(Math.hypot(diag.knobX, diag.knobY) <= r + 1e-6)
})

test('clampJoystickOrigin keeps floating joystick ring within safe area bounds', () => {
  const clamped = clampJoystickOrigin(12, 840, {
    minX: 76,
    maxX: 200,
    minY: 500,
    maxY: 760,
  })
  assert.deepEqual(clamped, { x: 76, y: 760 })
})

test('opening swipe up advances progress and swipe down reverses progress', () => {
  const up = computeOpeningSwipeDelta(-40, 800)
  const down = computeOpeningSwipeDelta(40, 800)
  assert.ok(up > 0, 'swipe up advances')
  assert.ok(down < 0, 'swipe down reverses')
  assert.ok(Math.abs(computeOpeningSwipeDelta(-1200, 800)) <= 0.08, 'per-event delta is capped')
})
