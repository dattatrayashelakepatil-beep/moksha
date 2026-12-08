import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeFeatherToPhoenixTimeline,
  sampleFeatherSurfaceOrigin,
  sampleGoldenFeatherTransition,
} from './GoldenFeatherTransition';
import {
  computeCinematicAudioMix,
  shouldTriggerCrystalRubSound,
} from './SoundEngine';
import {
  evaluatePhoenixReturnsFormation,
} from './shaders/phoenixParticleAssembly';

describe('sampleGoldenFeatherTransition', () => {
  it('progresses deterministically through all 5 cinematic phases', () => {
    const arrival = sampleGoldenFeatherTransition(0.10, 0, false);
    const rotation = sampleGoldenFeatherTransition(0.34, 0, false);
    const passage = sampleGoldenFeatherTransition(0.55, 0, false);
    const disintegration = sampleGoldenFeatherTransition(0.76, 0, false);
    const reveal = sampleGoldenFeatherTransition(0.93, 0, false);

    assert.equal(arrival.phase, 'arrival');
    assert.equal(rotation.phase, 'rotation');
    assert.equal(passage.phase, 'passage');
    assert.equal(disintegration.phase, 'disintegration');
    assert.equal(reveal.phase, 'reveal');

    assert.ok(arrival.active && arrival.opacity > 0.3);
    assert.ok(rotation.opacity > 0.9);
    assert.ok(passage.opacity > 0.9);
    assert.ok(disintegration.disintegration > 0.25);
    assert.ok(reveal.sectionRevealDispersal > 0.35);
  });

  it('disintegrates from feather tip barbs first before central rachis shaft dissolves', () => {
    const earlyDisintegration = sampleGoldenFeatherTransition(0.72, 1, false);
    assert.equal(earlyDisintegration.phase, 'disintegration');
    assert.ok(
      earlyDisintegration.barbDetachProgress > earlyDisintegration.rachisDissolveProgress,
      `Expected barbDetachProgress (${earlyDisintegration.barbDetachProgress}) > rachisDissolveProgress (${earlyDisintegration.rachisDissolveProgress})`
    );
  });

  it('supports reversible scrolling and deactivates outside transition boundaries', () => {
    const inactiveStart = sampleGoldenFeatherTransition(0, 0, false);
    const inactiveEnd = sampleGoldenFeatherTransition(1, 0, false);
    assert.equal(inactiveStart.active, false);
    assert.equal(inactiveEnd.active, false);

    const forwardMid = sampleGoldenFeatherTransition(0.42, 2, true);
    const reverseMid = sampleGoldenFeatherTransition(0.42, 2, true);
    assert.deepEqual(forwardMid, reverseMid);
  });
});

describe('sampleFeatherSurfaceOrigin & computeFeatherToPhoenixTimeline', () => {
  it('samples 3D feather barbs and rachis with strict tip-to-shaft disintegration ordering', () => {
    const total = 1000;
    let tipBarbMinOrder = 1.0;
    let basalShaftMaxOrder = 0.0;

    for (let i = 0; i < total; i++) {
      const sample = sampleFeatherSurfaceOrigin(i, total);
      assert.equal(sample.position.length, 3);
      assert.ok(sample.tipToShaftOrder >= 0 && sample.tipToShaftOrder <= 1);
      if (sample.s > 0.85 && sample.b > 0.7) {
        tipBarbMinOrder = Math.min(tipBarbMinOrder, sample.tipToShaftOrder);
      }
      if (sample.s < 0.25 && sample.b < 0.08) {
        basalShaftMaxOrder = Math.max(basalShaftMaxOrder, sample.tipToShaftOrder);
      }
    }

    assert.ok(
      tipBarbMinOrder < 0.22,
      `Feather tip outer barbs must detach early (order=${tipBarbMinOrder})`
    );
    assert.ok(
      basalShaftMaxOrder > 0.72,
      `Basal central rachis shaft must detach last (order=${basalShaftMaxOrder})`
    );
  });

  it('transforms the Golden Feather into the Phoenix continuously without premature opacity fade', () => {
    const start = computeFeatherToPhoenixTimeline(0.04);
    const tipDisintegrating = computeFeatherToPhoenixTimeline(0.24);
    const midTransformation = computeFeatherToPhoenixTimeline(0.42);
    const phoenixSolidifying = computeFeatherToPhoenixTimeline(0.76);
    const completedPhoenix = computeFeatherToPhoenixTimeline(1.0);

    // Stage 1: Feather is intact and visible
    assert.equal(start.featherActive, true);
    assert.equal(start.featherMeshOpacity, 1.0);
    assert.equal(start.barbDetachProgress, 0);
    assert.equal(start.phoenixMeshDissolve, 1.0);

    // Stage 2: Barbs detach before rachis shaft while mesh opacity stays 1.0 (geometry erosion, not opacity fade!)
    assert.equal(tipDisintegrating.featherActive, true);
    assert.equal(tipDisintegrating.featherMeshOpacity, 1.0);
    assert.ok(
      tipDisintegrating.barbDetachProgress > tipDisintegrating.rachisDissolveProgress,
      'Outer barbs must detach before central rachis shaft'
    );
    assert.ok(tipDisintegrating.particleVisibility > 0.85, 'Detached particles must be actively flowing');

    // Stage 3: Particles flow continuously toward Phoenix formation while rachis finishes dissolving
    assert.ok(midTransformation.particleFlowProgress > tipDisintegrating.particleFlowProgress);
    assert.equal(midTransformation.featherMeshOpacity, 1.0);

    // Stage 4: Particles hand off into solidifying 3D Phoenix model with golden rim light
    assert.equal(phoenixSolidifying.featherActive, false);
    assert.ok(phoenixSolidifying.particleFlowProgress > 0.8);
    assert.ok(phoenixSolidifying.phoenixMeshDissolve < 0.5 && phoenixSolidifying.phoenixMeshDissolve > 0.02);
    assert.ok(phoenixSolidifying.goldenRimLight > 0.5);

    // Stage 5: Completed 3D Phoenix model
    assert.equal(completedPhoenix.phoenixMeshDissolve, 0);
    assert.equal(completedPhoenix.featherActive, false);
  });
});

describe('computeCinematicAudioMix & shouldTriggerCrystalRubSound', () => {
  const baseFrame = {
    inJourneyZone: true,
    journeyProgress: 0,
    fireIntensity: 0.2,
    wingEnergy: 0.2,
    speedNorm: 0.3,
    tunnelSpeedFactor: 1.0,
    cameraRoll: 0,
    finalLightProgress: 0,
    featherProgress: 0,
    sceneId: 'hero',
  };

  it('maps timeline progress across all Phoenix narrative sound stages', () => {
    const particlesMix = computeCinematicAudioMix({ ...baseFrame, journeyProgress: 0.05 });
    const formationMix = computeCinematicAudioMix({ ...baseFrame, journeyProgress: 0.22 });
    const awakeningMix = computeCinematicAudioMix({ ...baseFrame, journeyProgress: 0.33, wingEnergy: 0.9 });
    const tunnelMix = computeCinematicAudioMix({
      ...baseFrame,
      journeyProgress: 0.58,
      tunnelSpeedFactor: 1.4,
      cameraRoll: 0.25,
    });
    const finalLightMix = computeCinematicAudioMix({
      ...baseFrame,
      journeyProgress: 0.88,
      finalLightProgress: 0.85,
    });
    const websiteMix = computeCinematicAudioMix({
      ...baseFrame,
      inJourneyZone: false,
      journeyProgress: 1.0,
      sceneId: 'universe',
    });

    assert.equal(particlesMix.stage, 'particles');
    assert.equal(formationMix.stage, 'formation');
    assert.equal(awakeningMix.stage, 'awakening');
    assert.equal(tunnelMix.stage, 'tunnel');
    assert.equal(finalLightMix.stage, 'final-light');
    assert.equal(websiteMix.stage, 'website');

    assert.ok(formationMix.formationRiseGain > particlesMix.formationRiseGain);
    assert.ok(tunnelMix.tunnelOrchestralGain > awakeningMix.tunnelOrchestralGain);
    assert.ok(finalLightMix.finalCrescendoGain > tunnelMix.finalCrescendoGain);
    assert.ok(websiteMix.ambienceGain <= 0.10);
    assert.equal(websiteMix.tunnelOrchestralGain, 0);
  });

  it('throttles crystal rub sound triggers to prevent audio overlap or spam', () => {
    assert.equal(shouldTriggerCrystalRubSound(1000, 0, 165), true);
    assert.equal(shouldTriggerCrystalRubSound(1080, 1000, 165), false);
    assert.equal(shouldTriggerCrystalRubSound(1170, 1000, 165), true);
  });
});

describe('evaluatePhoenixReturnsFormation (Homepage Opening & Phoenix Returns shared curve)', () => {
  it('starts at scroll=0 with thousands of scattered particles visible and the Phoenix completely unformed', () => {
    const initial = evaluatePhoenixReturnsFormation(0);
    assert.equal(initial.assemblyVisibility, 1.0);
    assert.ok(initial.assemblyProgress >= 0.04 && initial.assemblyProgress <= 0.06);
    assert.equal(initial.assemblyHandoff, 0);
    assert.equal(initial.effectiveDissolve, 1.0);
    assert.equal(initial.dissolveMode, 1.0);
  });

  it('progressively converges particles into wings, body, head, and tail and hands off smoothly to the 3D Phoenix model', () => {
    const initial = evaluatePhoenixReturnsFormation(0);
    const wingsConverging = evaluatePhoenixReturnsFormation(0.28);
    const bodyEmerging = evaluatePhoenixReturnsFormation(0.55);
    const handoffStage = evaluatePhoenixReturnsFormation(0.75);
    const completed = evaluatePhoenixReturnsFormation(1.0);

    // Progressive particle assembly convergence
    assert.ok(wingsConverging.assemblyProgress > initial.assemblyProgress);
    assert.ok(bodyEmerging.assemblyProgress > wingsConverging.assemblyProgress);
    assert.ok(handoffStage.assemblyProgress > bodyEmerging.assemblyProgress);
    assert.equal(completed.assemblyProgress, 1.0);

    // During early formation (0..0.42), Phoenix solid mesh remains dissolved while particles lead
    assert.equal(wingsConverging.effectiveDissolve, 1.0);
    assert.equal(wingsConverging.assemblyVisibility, 1.0);

    // During mid-to-late formation (0.42..0.90), Phoenix mesh solidifies while particles integrate seamlessly
    assert.ok(bodyEmerging.effectiveDissolve < 1.0 && bodyEmerging.effectiveDissolve > 0.4);
    assert.ok(handoffStage.effectiveDissolve < bodyEmerging.effectiveDissolve);
    assert.ok(handoffStage.assemblyHandoff > 0.3 && handoffStage.assemblyHandoff < 1.0);

    // At completion (1.0), full 3D Phoenix is formed and particle cloud hands off completely
    assert.equal(completed.effectiveDissolve, 0);
    assert.equal(completed.assemblyHandoff, 1.0);
    assert.equal(completed.assemblyVisibility, 0);
  });
});

