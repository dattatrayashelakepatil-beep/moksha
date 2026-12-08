import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildOrganicStampLobes,
  computeCentralTextRevealRatio,
  computeFissureHeat,
  computeRevealRatio,
  createCoverageGrid,
  createSeededRng,
  generateFeatherVeins,
  generateFissureNetwork,
  hashStringToSeed,
  interpolateStrokePoints,
  isUvInsideCrystalSilhouette,
  markCoverageCells,
  resolveAshQualityBudget,
  spawnDisturbedParticles,
  stepSimulation,
  type HeatNode,
} from './ashRebirthEngine'

test('seeded PRNG and string hashing are deterministic across runs', () => {
  const seedA = hashStringToSeed('yashraj')
  const seedB = hashStringToSeed('yashraj')
  const seedC = hashStringToSeed('nikhil-dsouza')
  assert.equal(seedA, seedB)
  assert.notEqual(seedA, seedC)

  const rng1 = createSeededRng(seedA)
  const rng2 = createSeededRng(seedA)
  for (let i = 0; i < 8; i++) {
    assert.equal(rng1(), rng2())
  }
})

test('stroke interpolation samples smoothly along velocity trajectory and caps bursts', () => {
  const samples = interpolateStrokePoints(0, 0, 100, 0, 10, 18)
  assert.equal(samples.length, 10)
  assert.ok(Math.abs(samples[0].dirX - 1) < 1e-6)
  assert.ok(Math.abs(samples[0].dirY) < 1e-6)
  assert.equal(samples[samples.length - 1].x, 100)

  const capped = interpolateStrokePoints(0, 0, 2000, 0, 5, 18)
  assert.equal(capped.length, 18)
})

test('organic stamp lobes break circularity with asymmetric radii and offsets', () => {
  const rng = createSeededRng(42)
  const lobes = buildOrganicStampLobes(120, 80, 34, 1, 0, rng)
  assert.equal(lobes.length, 6)
  // Core lobe should be noticeably non-circular (rx > ry)
  assert.ok(lobes[0].rx > lobes[0].ry)
  // Satellite lobes must offset around center
  const hasOffset = lobes.slice(1).some((l) => Math.hypot(l.x - 120, l.y - 80) > 8)
  assert.equal(hasOffset, true)
})

test('dual-layer particles keep embers strictly a minority and respect max cap', () => {
  const rng = createSeededRng(101)
  const spawned = spawnDisturbedParticles({
    x: 150,
    y: 120,
    dirX: 1,
    dirY: 0,
    speed: 24,
    radius: 32,
    count: 200,
    maxParticles: 160,
    currentCount: 20,
    rng,
    emberChance: 0.17,
  })

  // Respects cap: max 160 - 20 = 140
  assert.equal(spawned.length, 140)

  const embers = spawned.filter((p) => p.kind === 'ember')
  const ash = spawned.filter((p) => p.kind === 'ash')
  assert.ok(embers.length > 0, 'should spawn some ember particles')
  assert.ok(ash.length > embers.length * 3, 'ash particles should strongly outnumber embers')

  // Embers drift upward initially (vy < 0)
  const risingEmbers = embers.filter((e) => e.vy < 0)
  assert.equal(risingEmbers.length, embers.length)
})

test('simulation step applies ember buoyancy, cools heat nodes, and transitions to idle', () => {
  const rng = createSeededRng(7)
  let particles = spawnDisturbedParticles({
    x: 100,
    y: 100,
    dirX: 0.8,
    dirY: -0.6,
    speed: 20,
    radius: 26,
    count: 24,
    maxParticles: 100,
    currentCount: 0,
    rng,
  })
  let heatNodes: HeatNode[] = [{ x: 100, y: 100, radius: 42, intensity: 0.85, age: 0, maxAge: 0.7 }]

  const firstStep = stepSimulation(particles, heatNodes, 0.016)
  assert.equal(firstStep.isIdle, false)
  assert.ok(firstStep.heatNodes[0].intensity < 0.85)

  // Step 2.5 seconds forward -> everything should expire cleanly to idle (zero wasted RAF)
  particles = firstStep.particles
  heatNodes = firstStep.heatNodes
  let idle = false
  for (let i = 0; i < 80; i++) {
    const res = stepSimulation(particles, heatNodes, 0.04)
    particles = res.particles
    heatNodes = res.heatNodes
    idle = res.isIdle
  }
  assert.equal(idle, true)
  assert.equal(particles.length, 0)
  assert.equal(heatNodes.length, 0)
})

test('coverage grid persists cleared regions monotonically across strokes', () => {
  const grid = createCoverageGrid(16, 10)
  assert.equal(computeRevealRatio(grid, 16, 10), 0)

  markCoverageCells(grid, 16, 10, 0.35, 0.5, 0.18, 0.24, 0.9)
  const afterFirst = computeRevealRatio(grid, 16, 10)
  assert.ok(afterFirst > 0.05)

  markCoverageCells(grid, 16, 10, 0.65, 0.5, 0.2, 0.26, 0.9)
  const afterSecond = computeRevealRatio(grid, 16, 10)
  assert.ok(afterSecond > afterFirst + 0.05)
})

test('fissure network and feather veins generate non-empty geometry and react to local cursor heat', () => {
  const fissures = generateFissureNetwork(420, 260, 55, 6)
  const feathers = generateFeatherVeins(420, 260, 55, 4)
  assert.ok(fissures.length >= 20)
  assert.ok(feathers.length >= 40)

  const target = fissures[0]
  const coldHeat = computeFissureHeat(target, [])
  const warmHeat = computeFissureHeat(target, [
    { x: target.mx, y: target.my, radius: 50, intensity: 0.9, age: 0, maxAge: 0.8 },
  ])
  assert.ok(warmHeat > coldHeat + 0.5)
})

test('quality budgets scale down on mobile and reduced-motion devices', () => {
  const desktop = resolveAshQualityBudget(1440, false)
  const mobile = resolveAshQualityBudget(390, false)
  const reduced = resolveAshQualityBudget(1440, true)

  assert.ok(desktop.maxParticles > mobile.maxParticles)
  assert.ok(mobile.maxParticles > reduced.maxParticles)
})

test('crystal silhouette UV bounds and central text reveal ratio evaluate interior rubbing', () => {
  assert.equal(isUvInsideCrystalSilhouette(0.5, 0.5), true)
  assert.equal(isUvInsideCrystalSilhouette(0.02, 0.02), false)
  assert.equal(isUvInsideCrystalSilhouette(0.98, 0.95), false)

  const grid = createCoverageGrid(16, 20)
  assert.equal(computeCentralTextRevealRatio(grid, 16, 20), 0)
  markCoverageCells(grid, 16, 20, 0.36, 0.52, 0.28, 0.2, 0.95)
  const firstStrokeRatio = computeCentralTextRevealRatio(grid, 16, 20)
  assert.ok(firstStrokeRatio > 0.18, `Expected partial central text reveal > 0.18, got ${firstStrokeRatio}`)

  markCoverageCells(grid, 16, 20, 0.64, 0.52, 0.28, 0.2, 0.95)
  const secondStrokeRatio = computeCentralTextRevealRatio(grid, 16, 20)
  assert.ok(secondStrokeRatio > firstStrokeRatio + 0.15)
})
