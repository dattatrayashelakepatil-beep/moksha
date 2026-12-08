import test from 'node:test'
import assert from 'node:assert/strict'
import {
  GOLDEN_RATIO,
  GOLDEN_TYPE_SCALE,
  TYPOGRAPHY_COLORS,
  computeAdjacentScaleRatios,
} from './typographyScale'

test('GOLDEN_TYPE_SCALE matches exact 6-level Golden Ratio desktop sizes in ascending order', () => {
  const desktopSizes = GOLDEN_TYPE_SCALE.map((level) => level.desktopPx)
  assert.deepEqual(desktopSizes, [10, 16, 26, 42, 68, 110])
})

test('Adjacent Golden Ratio scale levels stay tightly centered around 1.618', () => {
  const ratios = computeAdjacentScaleRatios()
  assert.equal(ratios.length, 5)
  for (const ratio of ratios) {
    assert.ok(
      Math.abs(ratio - GOLDEN_RATIO) <= 0.03,
      `Expected adjacent scale ratio ${ratio.toFixed(4)} to be within 0.03 of 1.618`
    )
  }
})

test('Mobile font sizes proportionally reduce from desktop sizes without dropping below 10px', () => {
  for (const level of GOLDEN_TYPE_SCALE) {
    assert.ok(
      level.mobilePx >= 10 && level.mobilePx <= level.desktopPx,
      `Level ${level.id} mobilePx (${level.mobilePx}) must be between 10 and desktopPx (${level.desktopPx})`
    )
    assert.ok(level.clampCss.startsWith('clamp('), `Level ${level.id} must use fluid clamp()`)
  }
})

test('Typography system uses Cormorant Garamond for headings, Manrope for body, and IBM Plex Mono for meta', () => {
  const allowedFamilies = new Set(['Cormorant Garamond', 'Manrope', 'IBM Plex Mono'])
  for (const level of GOLDEN_TYPE_SCALE) {
    assert.ok(allowedFamilies.has(level.fontFamily))
  }
  assert.equal(GOLDEN_TYPE_SCALE[0].fontFamily, 'IBM Plex Mono')
  assert.equal(GOLDEN_TYPE_SCALE[1].fontFamily, 'Manrope')
  assert.equal(GOLDEN_TYPE_SCALE[2].fontFamily, 'Cormorant Garamond')
  assert.equal(GOLDEN_TYPE_SCALE[3].fontFamily, 'Cormorant Garamond')
  assert.equal(GOLDEN_TYPE_SCALE[4].fontFamily, 'Cormorant Garamond')
  assert.equal(GOLDEN_TYPE_SCALE[5].fontFamily, 'Cormorant Garamond')
})

test('TYPOGRAPHY_COLORS defines exact Champagne Gold, Warm Ivory, and Muted Champagne tokens', () => {
  assert.equal(TYPOGRAPHY_COLORS.champagneGold, '#E8C98D')
  assert.equal(TYPOGRAPHY_COLORS.warmIvory, '#FFF0D6')
  assert.equal(TYPOGRAPHY_COLORS.mutedChampagne, '#D8C5A5')
})
