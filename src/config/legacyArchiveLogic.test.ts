import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_FEATURED_GUEST_ID,
  buildLegacyArchiveEntries,
  computeArchiveSlotTransform,
  computeCircularOffset,
  filterArchiveEntries,
  resolveSelectedIndex,
  stepArchiveIndex,
} from './legacyArchiveLogic'

test('builds complete legacy archive preserving truthful verification labels and authentic photo flags', () => {
  const entries = buildLegacyArchiveEntries()
  assert.equal(entries.length, 8)

  const verified = entries.filter((e) => e.isVerified)
  assert.equal(verified.length, 2)
  assert.deepEqual(
    verified.map((e) => e.profile.id),
    ['yashraj', 'nikhil-dsouza']
  )

  for (const entry of entries) {
    if (entry.isVerified) {
      assert.equal(entry.statusLabel, 'Verified')
    } else {
      assert.equal(entry.statusLabel, 'Archive Record')
    }
  }

  // Entries without authentic local photos must be marked false so editorial typographic plates render
  const yashraj = entries.find((e) => e.profile.id === 'yashraj')
  const chitta = entries.find((e) => e.profile.id === 'chitta-maharaj')
  const nikhil = entries.find((e) => e.profile.id === 'nikhil-dsouza')
  assert.equal(yashraj?.hasAuthenticPhoto, false)
  assert.equal(chitta?.hasAuthenticPhoto, false)
  assert.equal(nikhil?.hasAuthenticPhoto, true)
})

test('edition filtering returns truthful non-empty subsets and resolves active selection cleanly', () => {
  const entries = buildLegacyArchiveEntries()

  const verifiedOnly = filterArchiveEntries(entries, 'verified')
  assert.equal(verifiedOnly.length, 2)
  assert.equal(resolveSelectedIndex(verifiedOnly, DEFAULT_FEATURED_GUEST_ID), 1)

  const pre2015 = filterArchiveEntries(entries, 'pre-2015')
  assert.equal(pre2015.length, 4)
  // When previous selectedId is not in filtered subset, cleanly falls back to index 0
  assert.equal(resolveSelectedIndex(pre2015, DEFAULT_FEATURED_GUEST_ID), 0)

  const honours = filterArchiveEntries(entries, 'honours')
  assert.equal(honours.length, 2)
})

test('circular offset and stepping wrap smoothly in both directions', () => {
  assert.equal(stepArchiveIndex(0, 8, -1), 7)
  assert.equal(stepArchiveIndex(7, 8, 1), 0)
  assert.equal(computeCircularOffset(7, 0, 8), -1)
  assert.equal(computeCircularOffset(0, 7, 8), 1)
  assert.equal(computeCircularOffset(3, 3, 8), 0)
})

test('3D exhibition wall transforms elevate featured center and arrange surrounding prints at distinct depths', () => {
  const center = computeArchiveSlotTransform(1, 1, 8, 1280)
  const leftNear = computeArchiveSlotTransform(0, 1, 8, 1280)
  const rightNear = computeArchiveSlotTransform(2, 1, 8, 1280)
  const rightFar = computeArchiveSlotTransform(3, 1, 8, 1280)
  const recessed = computeArchiveSlotTransform(5, 1, 8, 1280)

  assert.equal(center.scale, 1)
  assert.ok(center.zPx > 0)
  assert.equal(center.rotateYDeg, 0)
  assert.equal(center.brightness, 1)

  // Immediate neighbors sit deeper in Z, smaller scale, mirrored X, subtle asymmetric Y
  assert.ok(leftNear.visible && rightNear.visible)
  assert.ok(leftNear.xPx < 0 && rightNear.xPx > 0)
  assert.ok(leftNear.zPx < 0 && rightNear.zPx < 0)
  assert.notEqual(leftNear.yPx, rightNear.yPx)
  assert.ok(center.scale > rightNear.scale && rightNear.scale > rightFar.scale)
  assert.ok(rightFar.visible && rightFar.zPx < rightNear.zPx)
  assert.equal(recessed.visible, false)
  assert.equal(recessed.opacity, 0)
})

test('mobile exhibition mode keeps center prominent with peeking side neighbors', () => {
  const center = computeArchiveSlotTransform(2, 2, 8, 390)
  const side = computeArchiveSlotTransform(3, 2, 8, 390)
  const far = computeArchiveSlotTransform(4, 2, 8, 390)

  assert.equal(center.visible, true)
  assert.equal(side.visible, true)
  assert.ok(side.scale < center.scale)
  assert.equal(far.visible, false)
})
