import * as THREE from 'three'

export const SIMPLEX_NOISE_3D_GLSL = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise3D(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod289(i);
  vec4 p = permute(permute(permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));

  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`

export interface BurnUniformHandle {
  uDissolve: { value: number }
  uDissolveMode: { value: number }
  uAwakenGlow: { value: number }
  uEntryEnergy: { value: number }
  uTime: { value: number }
  uFireIntensity: { value: number }
  uWingEnergy: { value: number }
  uChestCenter: { value: THREE.Vector3 }
}

interface MaterialTuningProfile {
  fireWeight: number
  rimWeight: number
  sheenWeight: number
  isSculptedFeather: boolean
  isEye?: boolean
  isCrest?: boolean
  isBeak?: boolean
  doubleSided: boolean
  envMapIntensity: number
  roughnessMul?: number
  metalnessAdd?: number
  normalScaleMul?: number
  emissiveIntensity?: number
  colorTint?: string
  crimsonGrade: number
}

/**
 * Per-material art-direction calibration for all 12 materials inside phoenix-moksha-x.glb
 * (and fallback compatibility for all 9 materials inside original phoenix.glb).
 *
 * Palette: Dark Burgundy (#3A0E1B), Deep Crimson (#8C1B26), Burnt Scarlet (#C82D26),
 * Molten Copper (#C2612A), Antique Gold (#D99B38), Amber (#FFB84A), Warm Ivory (#F5EBDD).
 *
 * Implements the 8-part Body Shining System + Awakening & Subsurface Feather Backlight:
 * 1. Controlled metallic sheen on selected feather zones
 * 2. Subtle emissive feather edges & rachis highlights
 * 3. Animated golden-crimson light sweep across plumage
 * 4. Dual-tone Fresnel silhouette rim illumination & warm feather subsurface scattering
 * 5. Studio RoomEnvironment reflections
 * 6. Fine procedural feather barb micro-detail
 * 7. Controlled crimson & gold specular reflections (plus golden-amber raptor beak tip gleam)
 * 8. Coordinated core-outward assembly reveal + eye/crest awakening illumination
 */
export function getPhoenixMaterialProfile(materialName: string): MaterialTuningProfile {
  switch (materialName) {
    case 'MKX_Phoenix_V2_Plumage':
      return {
        fireWeight: 0.76,
        rimWeight: 0.88,
        sheenWeight: 0.96,
        isSculptedFeather: false,
        doubleSided: true,
        envMapIntensity: 1.42,
        emissiveIntensity: 0.95,
        crimsonGrade: 0.14,
      }
    case 'MKX_Imperial_Crest':
      return {
        fireWeight: 0.96,
        rimWeight: 0.98,
        sheenWeight: 1.0,
        isSculptedFeather: true,
        isCrest: true,
        doubleSided: true,
        envMapIntensity: 1.52,
        roughnessMul: 0.74,
        metalnessAdd: 0.18,
        emissiveIntensity: 0.7,
        colorTint: '#dc582b',
        crimsonGrade: 0.44,
      }
    case 'MKX_Wing_Plumes':
      return {
        fireWeight: 0.9,
        rimWeight: 0.92,
        sheenWeight: 0.98,
        isSculptedFeather: true,
        doubleSided: true,
        envMapIntensity: 1.44,
        roughnessMul: 0.8,
        metalnessAdd: 0.16,
        emissiveIntensity: 0.62,
        colorTint: '#cc4529',
        crimsonGrade: 0.48,
      }
    case 'MKX_Tail_Streamers':
      return {
        fireWeight: 1.0,
        rimWeight: 1.0,
        sheenWeight: 1.0,
        isSculptedFeather: true,
        doubleSided: true,
        envMapIntensity: 1.46,
        roughnessMul: 0.72,
        metalnessAdd: 0.2,
        emissiveIntensity: 0.82,
        colorTint: '#e6662c',
        crimsonGrade: 0.4,
      }
    case 'RW_Feather_Fire':
      return {
        fireWeight: 0.96,
        rimWeight: 0.9,
        sheenWeight: 0.96,
        isSculptedFeather: false,
        doubleSided: true,
        envMapIntensity: 1.32,
        roughnessMul: 0.76,
        metalnessAdd: 0.2,
        emissiveIntensity: 1.15,
        colorTint: '#e26835',
        crimsonGrade: 0.66,
      }
    case 'RW_Feather':
      return {
        fireWeight: 0.72,
        rimWeight: 0.8,
        sheenWeight: 0.94,
        isSculptedFeather: false,
        doubleSided: true,
        envMapIntensity: 1.34,
        roughnessMul: 0.78,
        metalnessAdd: 0.18,
        emissiveIntensity: 0.78,
        colorTint: '#b8382f',
        crimsonGrade: 0.82,
      }
    case 'RW_Plumage':
      return {
        fireWeight: 0.28,
        rimWeight: 0.68,
        sheenWeight: 0.88,
        isSculptedFeather: false,
        doubleSided: false,
        envMapIntensity: 1.14,
        roughnessMul: 0.94,
        metalnessAdd: 0.15,
        normalScaleMul: 0.52,
        colorTint: '#8e2429',
        crimsonGrade: 0.9,
      }
    case 'RW_Face_Plumage':
      // Crisp, clearly visible sculpted crimson face with burnished bronze brow catchlights
      return {
        fireWeight: 0.05,
        rimWeight: 0.56,
        sheenWeight: 0.62,
        isSculptedFeather: false,
        doubleSided: true,
        envMapIntensity: 0.98,
        roughnessMul: 0.96,
        metalnessAdd: 0.1,
        normalScaleMul: 0.42,
        colorTint: '#ac3430',
        crimsonGrade: 0.86,
      }
    case 'RW_Eye_Orange':
      // Expressive fierce luminous amber-gold jewel eye with crisp specular glint
      return {
        fireWeight: 0.0,
        rimWeight: 0.18,
        sheenWeight: 0.0,
        isSculptedFeather: false,
        isEye: true,
        doubleSided: false,
        envMapIntensity: 2.25,
        roughnessMul: 0.3,
        emissiveIntensity: 1.65,
        colorTint: '#ffca5c',
        crimsonGrade: 0.0,
      }
    case 'RW_Eyelid':
      return {
        fireWeight: 0.0,
        rimWeight: 0.18,
        sheenWeight: 0.14,
        isSculptedFeather: false,
        doubleSided: false,
        envMapIntensity: 0.58,
        colorTint: '#320d16',
        crimsonGrade: 0.78,
      }
    case 'RW_Beak':
      return {
        fireWeight: 0.0,
        rimWeight: 0.58,
        sheenWeight: 0.68,
        isSculptedFeather: false,
        isBeak: true,
        doubleSided: false,
        envMapIntensity: 1.9,
        roughnessMul: 0.48,
        metalnessAdd: 0.4,
        colorTint: '#46281c',
        crimsonGrade: 0.24,
      }
    case 'RW_Claw_Bird':
      return {
        fireWeight: 0.0,
        rimWeight: 0.4,
        sheenWeight: 0.5,
        isSculptedFeather: false,
        doubleSided: false,
        envMapIntensity: 1.6,
        roughnessMul: 0.58,
        metalnessAdd: 0.24,
        colorTint: '#2b1814',
        crimsonGrade: 0.18,
      }
    case 'RW_Leg':
      return {
        fireWeight: 0.0,
        rimWeight: 0.34,
        sheenWeight: 0.38,
        isSculptedFeather: false,
        doubleSided: false,
        envMapIntensity: 1.08,
        metalnessAdd: 0.14,
        colorTint: '#54261c',
        crimsonGrade: 0.48,
      }
    default:
      return {
        fireWeight: 0.0,
        rimWeight: 0.36,
        sheenWeight: 0.42,
        isSculptedFeather: false,
        doubleSided: false,
        envMapIntensity: 1.02,
        crimsonGrade: 0.45,
      }
  }
}

export function getMaterialFireWeight(materialName: string): number {
  return getPhoenixMaterialProfile(materialName).fireWeight
}

/**
 * Injects the MOKSHA X cinematic feather PBR re-grade, animated golden-crimson sheen light sweeps,
 * procedural barb/rachis micro-detail, warm feather subsurface backlight, eye/crest awakening glow,
 * and dual-mode burn dissolve (wingtip-inward exit + core-outward seamless particle handoff).
 */
export function injectBurnDissolveIntoMaterial(
  material: THREE.Material,
  sharedUniforms: BurnUniformHandle,
  coreRadius = 2.85,
  fireWeight?: number
): void {
  const profile = getPhoenixMaterialProfile(material.name || '')
  const matFireWeight = fireWeight !== undefined ? fireWeight : profile.fireWeight

  material.transparent = false
  material.depthWrite = true
  material.side = profile.doubleSided ? THREE.DoubleSide : THREE.FrontSide

  if ('isMeshStandardMaterial' in material && (material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
    const std = material as THREE.MeshStandardMaterial
    std.envMapIntensity = profile.envMapIntensity
    if (profile.roughnessMul !== undefined) {
      std.roughness = THREE.MathUtils.clamp(std.roughness * profile.roughnessMul, 0.08, 0.96)
    }
    if (profile.metalnessAdd !== undefined) {
      std.metalness = THREE.MathUtils.clamp(std.metalness + profile.metalnessAdd, 0.0, 0.84)
    }
    if (profile.normalScaleMul !== undefined && std.normalScale) {
      std.normalScale.multiplyScalar(profile.normalScaleMul)
    }
    if (profile.emissiveIntensity !== undefined && (std.emissiveMap || profile.isSculptedFeather || profile.isEye)) {
      std.emissiveIntensity = profile.emissiveIntensity
    }
    if (profile.colorTint) {
      std.color.multiply(new THREE.Color(profile.colorTint))
    }
  }

  const prevOnBeforeCompile = material.onBeforeCompile
  const cacheTag = `mkx-phoenix-v4-${profile.isSculptedFeather ? 'feather' : 'base'}-${material.name || 'std'}`
  material.customProgramCacheKey = () => cacheTag

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) {
      prevOnBeforeCompile(shader, renderer)
    }

    shader.uniforms.uDissolve = sharedUniforms.uDissolve
    shader.uniforms.uDissolveMode = sharedUniforms.uDissolveMode
    shader.uniforms.uAwakenGlow = sharedUniforms.uAwakenGlow
    shader.uniforms.uEntryEnergy = sharedUniforms.uEntryEnergy
    shader.uniforms.uBurnTime = sharedUniforms.uTime
    shader.uniforms.uCoreRadius = { value: coreRadius }
    shader.uniforms.uFireIntensity = sharedUniforms.uFireIntensity
    shader.uniforms.uWingEnergy = sharedUniforms.uWingEnergy
    shader.uniforms.uChestCenter = sharedUniforms.uChestCenter
    shader.uniforms.uMatFireWeight = { value: matFireWeight }
    shader.uniforms.uMatRimWeight = { value: profile.rimWeight }
    shader.uniforms.uMatSheenWeight = { value: profile.sheenWeight }
    shader.uniforms.uCrimsonGrade = { value: profile.crimsonGrade }
    shader.uniforms.uIsSculptedFeather = { value: profile.isSculptedFeather ? 1.0 : 0.0 }
    shader.uniforms.uIsEye = { value: profile.isEye ? 1.0 : 0.0 }
    shader.uniforms.uIsCrest = { value: profile.isCrest ? 1.0 : 0.0 }
    shader.uniforms.uIsBeak = { value: profile.isBeak ? 1.0 : 0.0 }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBurnLocalPos;
        varying vec2 vFeatherUv;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBurnLocalPos = position;
        vFeatherUv = uv;`
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uDissolve;
        uniform float uDissolveMode;
        uniform float uAwakenGlow;
        uniform float uEntryEnergy;
        uniform float uBurnTime;
        uniform float uCoreRadius;
        uniform float uFireIntensity;
        uniform float uWingEnergy;
        uniform vec3 uChestCenter;
        uniform float uMatFireWeight;
        uniform float uMatRimWeight;
        uniform float uMatSheenWeight;
        uniform float uCrimsonGrade;
        uniform float uIsSculptedFeather;
        uniform float uIsEye;
        uniform float uIsCrest;
        uniform float uIsBeak;
        varying vec3 vBurnLocalPos;
        varying vec2 vFeatherUv;
        ${SIMPLEX_NOISE_3D_GLSL}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 cRelMap = vBurnLocalPos - uChestCenter;

        // Sculpted skinned feathers (Crown Crest, Neck Hackles, Wing Plumes, Tail Streamers):
        // fine procedural feather barb striation, luminous central rachis shaft, and root-to-tip colour gradient
        if (uIsSculptedFeather > 0.5) {
          float centerDist = abs(vFeatherUv.x - 0.5) * 2.0;
          float barbNotch = sin(vFeatherUv.y * 54.0 - centerDist * 7.0) * 0.048 * smoothstep(0.16, 0.92, vFeatherUv.y);
          float tipShape = smoothstep(1.0, 0.74, vFeatherUv.y);
          float vaneMask = (1.0 - centerDist) + barbNotch;
          if (vaneMask < mix(0.06, 0.22, 1.0 - tipShape) && vFeatherUv.y > 0.10) discard;

          float barbStriation = sin(vFeatherUv.y * 86.0 - centerDist * 26.0) * 0.5 + 0.5;
          float rachisD = centerDist * 6.8;
          float rachisShaft = exp(-(rachisD * rachisD)) * (1.0 - vFeatherUv.y * 0.35);

          vec3 darkObsidian = vec3(0.10, 0.024, 0.028);
          vec3 deepCrimson = vec3(0.46, 0.088, 0.078);
          vec3 moltenCopper = vec3(0.76, 0.30, 0.095);
          vec3 phoenixAmber = vec3(0.95, 0.54, 0.16);

          vec3 featherCol = mix(darkObsidian, deepCrimson, smoothstep(0.0, 0.42, vFeatherUv.y));
          featherCol = mix(featherCol, moltenCopper, smoothstep(0.30, 0.76, vFeatherUv.y) * (0.58 + 0.42 * barbStriation));
          featherCol = mix(featherCol, phoenixAmber, smoothstep(0.68, 0.98, vFeatherUv.y) * 0.78 + rachisShaft * 0.32);
          diffuseColor.rgb = featherCol;
        } else if (uCrimsonGrade > 0.01) {
          float ext = smoothstep(0.32, 2.45, length(vec3(cRelMap.x * 0.92, cRelMap.y * 0.55, min(cRelMap.z, 0.0) * 0.88)));
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 darkObsidian = vec3(0.095, 0.022, 0.025);
          vec3 deepCrimson = vec3(0.48, 0.092, 0.082);
          vec3 moltenCopper = vec3(0.76, 0.31, 0.095);
          vec3 phoenixAmber = vec3(0.94, 0.54, 0.17);

          vec3 graded = mix(darkObsidian, deepCrimson, smoothstep(0.08, 0.52, lum));
          graded = mix(graded, moltenCopper, smoothstep(0.44, 0.80, lum) * (0.48 + 0.52 * ext));
          graded = mix(graded, phoenixAmber, smoothstep(0.76, 0.99, lum) * (0.36 + 0.64 * ext));

          // Fast analytic feather-barb micro-variation (replaces extra per-fragment 3D Simplex evaluation)
          float featherMicro = sin(cRelMap.x * 26.0 + cRelMap.z * 18.0) * cos(cRelMap.y * 22.0) * 0.085;
          graded *= (0.93 + featherMicro);
          diffuseColor.rgb = mix(diffuseColor.rgb, graded, uCrimsonGrade * 0.84);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 chestRelPos = vBurnLocalPos - uChestCenter;
        float radDist = length(chestRelPos);
        float awaken = clamp(uAwakenGlow, 0.0, 1.25);

        // 0) Expressive Raptor Eye Ignition & Translucent Amber Beak Tip Gleam
        if (uIsEye > 0.5) {
          float eyePulse = 0.92 + 0.08 * sin(uBurnTime * 3.8);
          totalEmissiveRadiance *= (0.28 + 0.72 * awaken);
          totalEmissiveRadiance += vec3(1.55, 0.74, 0.16) * smoothstep(0.15, 1.0, awaken) * eyePulse;
        }
        if (uIsBeak > 0.5) {
          float beakTip = smoothstep(0.18, 0.42, chestRelPos.z);
          totalEmissiveRadiance += vec3(0.58, 0.28, 0.07) * beakTip * (0.18 + 0.38 * awaken);
        }

        // 1) Controlled Phoenix-Orange & Ivory-Edge Fresnel Rim, Subsurface Feather Backlight & Light Sweep
        #ifndef FLAT_SHADED
        if (uMatRimWeight > 0.01 || uMatSheenWeight > 0.01) {
          vec3 nRim = normalize(vNormal);
          vec3 vRim = normalize(vViewPosition);
          float ndv = abs(dot(nRim, vRim));
          float fresnel = pow(max(0.0001, 1.0 - ndv), 2.55);
          float tipBias = smoothstep(0.28, 2.25, radDist);

          vec3 crimsonRim = vec3(0.62, 0.14, 0.09);
          vec3 orangeRim = vec3(1.05, 0.46, 0.14);
          vec3 rimHue = mix(crimsonRim, orangeRim, tipBias);
          totalEmissiveRadiance += rimHue * fresnel * uMatRimWeight * (0.22 + 0.30 * uFireIntensity + 0.18 * awaken);

          // Restrained subsurface scattering glow through thin flight/crest feathers
          if (uIsSculptedFeather > 0.5 || uMatFireWeight > 0.55) {
            float sss = pow(max(0.0001, 1.0 - ndv), 1.8) * (0.20 + 0.80 * tipBias);
            totalEmissiveRadiance += vec3(0.72, 0.24, 0.05) * sss * (0.11 + 0.16 * awaken);
          }

          // Animated molten-copper metallic light sweep gliding along wings & body
          if (uMatSheenWeight > 0.01) {
            float sweepCoord = chestRelPos.x * 0.58 - chestRelPos.z * 0.72 + chestRelPos.y * 0.35;
            float sweepPhase = fract(uBurnTime * 0.16);
            float sweepPos = mix(-2.6, 2.8, sweepPhase);
            float sweepDelta = (sweepCoord - sweepPos) * 1.45;
            float sweepWave = exp(-(sweepDelta * sweepDelta));
            float glanceBase = max(0.0, 1.0 - abs(ndv - 0.32));
            float glance = glanceBase * glanceBase * glanceBase;
            vec3 sheenCol = mix(vec3(0.92, 0.28, 0.10), vec3(1.28, 0.68, 0.26), 0.55 + 0.45 * tipBias);
            totalEmissiveRadiance += sheenCol * sweepWave * glance * uMatSheenWeight * (0.18 + 0.24 * uWingEnergy + 0.16 * awaken);

            // Dynamic firelight under-bounce illuminating chest & lower wing plumage
            float ventralGlow = smoothstep(0.35, -0.45, nRim.y) * smoothstep(2.4, 0.1, radDist);
            totalEmissiveRadiance += vec3(0.62, 0.18, 0.04) * ventralGlow * uMatSheenWeight * uFireIntensity * 0.16;
          }
        }
        #endif

        // 2) Living incandescent fire veins along crown crest, outer wing primaries, & tail ribbons
        // Single 3D Simplex sample + analytic harmonic flicker keeps plumage sculptural and GPU-fast
        if (uMatFireWeight > 0.01 && uFireIntensity > 0.005) {
          float spanMetric = length(vec3(chestRelPos.x * 0.92, chestRelPos.y * 0.48, min(chestRelPos.z, 0.0) * 0.95));
          float tipFactor = uIsSculptedFeather > 0.5
            ? smoothstep(0.42, 0.98, vFeatherUv.y)
            : smoothstep(0.56, 2.35, spanMetric);
          float heartGlow = exp(-radDist * 2.65) * (0.10 + 0.48 * uEntryEnergy);

          float veinFlow = snoise3D(chestRelPos * 4.5 + vec3(0.0, -uBurnTime * 2.1, uBurnTime * 1.4)) * 0.5 + 0.5;
          float emberFlicker = clamp(
            veinFlow * 0.68 + 0.32 * (0.5 + 0.5 * sin(chestRelPos.x * 11.0 - uBurnTime * 5.4 + chestRelPos.z * 9.0)),
            0.0,
            1.0
          );
          float veinMask = smoothstep(0.42, 0.88, veinFlow) * (0.20 + 0.80 * tipFactor);
          float pulse = (0.78 + 0.22 * sin(uBurnTime * 4.6 + spanMetric * 2.4)) + uWingEnergy * 0.42;
          float crestBoost = uIsCrest > 0.5 ? (0.42 + 0.72 * awaken) : 1.0;

          vec3 crimsonFlame = vec3(0.76, 0.14, 0.07);
          vec3 emberOrange = vec3(1.08, 0.36, 0.08);
          vec3 moltenCore = vec3(1.42, 0.78, 0.28);
          vec3 fireTint = mix(crimsonFlame, emberOrange, tipFactor);
          fireTint = mix(fireTint, moltenCore, smoothstep(0.68, 0.96, emberFlicker) * tipFactor);

          float glowBoost = uMatFireWeight * uFireIntensity * pulse * crestBoost * (heartGlow + (0.12 + 0.68 * veinMask) * tipFactor);
          totalEmissiveRadiance += fireTint * clamp(glowBoost, 0.0, 0.92);
        }

        // 3) Luminous Scene-5 Entry Portal Energy Surge across chest & inner wing arch
        if (uEntryEnergy > 0.01) {
          float portalCore = exp(-radDist * 1.15);
          vec3 portalFlame = mix(vec3(1.45, 0.42, 0.09), vec3(2.25, 1.38, 0.52), portalCore);
          totalEmissiveRadiance += portalFlame * uEntryEnergy * (0.38 + 0.92 * portalCore);
        }`
      )
      .replace(
        '#include <tonemapping_fragment>',
        `
        if (uDissolve > 0.001) {
          vec3 dPos = vBurnLocalPos - uChestCenter;
          float n = snoise3D(dPos * 2.1 + vec3(0.0, -uBurnTime * 0.42, 0.0)) * 0.5 + 0.5;
          float nFine = snoise3D(dPos * 6.4 + vec3(0.0, uBurnTime * 0.18, 0.0)) * 0.5 + 0.5;
          float noiseVal = mix(n, nFine, 0.36);

          // Dual-mode organic dissolve field:
          // uDissolveMode == 0.0: Wingtip-first burn-out (hero exit)
          // uDissolveMode == 1.0: Core-outward particle assembly crystallization (head & chest lock first, then wings & tail!)
          float extDist = clamp(length(dPos) / uCoreRadius, 0.0, 1.0);
          float spatialBias = mix(1.0 - extDist, 1.0 - extDist * 0.88, uDissolveMode);
          float burnField = noiseVal * mix(0.54, 0.38, uDissolveMode) + spatialBias * mix(0.60, 0.74, uDissolveMode);
          float threshold = uDissolve * 1.16;

          if (burnField < threshold) {
            discard;
          }

          float bandWidth = mix(0.15, 0.18, uDissolveMode);
          float edge = threshold + bandWidth - burnField;
          if (edge > 0.0) {
            float tEdge = clamp(edge / bandWidth, 0.0, 1.0);
            vec3 emberFire = vec3(2.15, 0.42, 0.08);
            vec3 emberHot = vec3(3.45, 2.05, 0.62);
            float blendEdge = smoothstep(0.0, 0.92, tEdge) * mix(1.0, 0.86, uDissolveMode);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(emberFire, emberHot, tEdge), blendEdge);
          }
        }
        #include <tonemapping_fragment>
        `
      )
  }

  material.needsUpdate = true
}
