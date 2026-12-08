import * as THREE from 'three'

/**
 * Scene 5 & 6 — Warp-Speed Fire Tunnel behind the Phoenix.
 *
 * Renders hundreds of thin radial light streaks across 3 parallax depth layers in an
 * analogous fire palette cooling outward from the vanishing point:
 *   white-gold (#fff3d0) -> gold (#ffb627) -> flame orange (#ff5a0a) -> crimson (#7a0f0f)
 * over a warm near-black (#0d0402) backdrop.
 *
 * Uses NDC far-plane depth (z = 0.999) + hardware depthTest so the 3D Phoenix stays
 * crisp and in front, while dimming streaks directly behind it and adding a thin gold rim.
 */
export class PhoenixPortalTunnel {
  public readonly mesh: THREE.Mesh
  private geometry: THREE.PlaneGeometry
  private material: THREE.ShaderMaterial

  constructor(isMobile = false, prefersReducedMotion = false) {
    this.geometry = new THREE.PlaneGeometry(2, 2)
    this.material = new THREE.ShaderMaterial({
      name: 'MokshaPortalTunnel',
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uPhase: { value: 0 },
        uAspect: { value: 16 / 9 },
        uMobile: { value: isMobile ? 1.0 : 0.0 },
        uReducedMotion: { value: prefersReducedMotion ? 1.0 : 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          // Sit cleanly behind 3D Phoenix geometry in clip space while staying above skybox
          gl_Position = vec4(position.xy, 0.9985, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;

        uniform float uTime;
        uniform float uIntensity;
        uniform float uPhase;
        uniform float uAspect;
        uniform float uMobile;
        uniform float uReducedMotion;

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        // Computes one radial depth layer of crisp warp-speed fire streaks
        vec3 evalWarpLayer(
          float ang,
          float r,
          float speedDrive,
          float rayCount,
          float layerSeed,
          float layerSpeed,
          vec3 colHot,
          vec3 colMid,
          vec3 colOuter
        ) {
          float sector = (ang / 6.2831853 + 0.5) * rayCount;
          float rayId = floor(sector);
          float rayLocal = fract(sector) - 0.5;

          float h1 = hash12(vec2(rayId, layerSeed));
          float h2 = hash12(vec2(rayId, layerSeed + 17.3));
          float h3 = hash12(vec2(rayId, layerSeed + 41.7));

          // Random streak thickness & angular jitter
          float width = mix(0.06, 0.22, h2 * h2);
          float angularMask = smoothstep(width, width * 0.15, abs(rayLocal));
          if (angularMask <= 0.001) return vec3(0.0);

          // Radial streak acceleration: short/faint near center, stretching toward edges
          float cycle = fract(h1 + speedDrive * layerSpeed * (0.72 + h3 * 0.55));
          float headR = 0.025 + pow(cycle, 2.35) * 1.38;
          float streakLen = mix(0.04, 0.42, pow(cycle, 1.45)) * (0.65 + h3 * 0.7);
          float tailR = max(0.015, headR - streakLen);

          float radialMask =
            smoothstep(tailR, tailR + streakLen * 0.45, r) *
            smoothstep(headR + 0.02, headR - 0.015, r);

          // Fade in gently near vanishing point, brighten as streak accelerates outward
          float radialBright = smoothstep(0.025, 0.16, r) * (0.35 + 0.85 * cycle);
          float intensity = angularMask * radialMask * radialBright * (0.45 + 0.55 * h2);

          // Fire palette cooling outward: white-gold -> gold -> flame orange -> crimson
          float coolT = clamp((r - 0.06) / 0.78, 0.0, 1.0);
          vec3 streakCol = mix(colHot, colMid, smoothstep(0.0, 0.48, coolT));
          streakCol = mix(streakCol, colOuter, smoothstep(0.38, 1.0, coolT));

          return streakCol * intensity;
        }

        void main() {
          if (uIntensity < 0.004) discard;

          vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
          float r = length(p);
          float ang = atan(p.y, p.x + 0.00001);

          // Analogous Phoenix fire palette
          vec3 colBg       = vec3(0.051, 0.016, 0.008); // #0d0402 warm near-black
          vec3 colCrimson  = vec3(0.478, 0.059, 0.059); // #7a0f0f outer crimson
          vec3 colOrange   = vec3(1.000, 0.353, 0.039); // #ff5a0a flame orange
          vec3 colGold     = vec3(1.000, 0.714, 0.153); // #ffb627 inner gold
          vec3 colWhiteGold= vec3(1.000, 0.953, 0.816); // #fff3d0 hottest center

          // Build up speed as Phoenix enters, peak mid-tunnel, ease out on exit; still for reduced motion
          float phaseBell = sin(clamp(uPhase, 0.0, 1.0) * 3.14159265);
          float speedMult = mix(0.35 + phaseBell * 1.45, 0.0, uReducedMotion);
          float drive = mix(uPhase * 4.8 + uTime * (0.55 + phaseBell * 1.25), 1.35, uReducedMotion) * (uReducedMotion > 0.5 ? 1.0 : (0.65 + speedMult * 0.45));

          // Fewer radial sectors on small screens for locked 60fps mobile performance
          float rayBase = mix(190.0, 110.0, uMobile);

          // 3 parallax depth layers moving at distinct speeds
          vec3 layerFar  = evalWarpLayer(ang, r, drive, rayBase * 1.25, 1.0, 0.55, colGold, colOrange, colCrimson);
          vec3 layerMid  = evalWarpLayer(ang, r, drive, rayBase,        7.0, 0.95, colWhiteGold, colOrange, colCrimson);
          vec3 layerNear = evalWarpLayer(ang, r, drive, rayBase * 0.55, 19.0, 1.45, colWhiteGold, colGold, colOrange);

          vec3 streaks = layerFar * 0.65 + layerMid * 0.95 + layerNear * 1.15;

          // Keep Phoenix sharpest & brightest: dim streaks directly behind center silhouette
          float behindPhoenixDim = mix(0.24, 1.0, smoothstep(0.05, 0.27, r));
          streaks *= behindPhoenixDim;

          // Subtle trailing tail embers drifting downward-left behind the Phoenix
          float tailAngleDiff = abs(atan(sin(ang + 1.57), cos(ang + 1.57)));
          float emberZone = smoothstep(0.95, 0.08, tailAngleDiff) * smoothstep(0.08, 0.22, r) * smoothstep(0.65, 0.18, r);
          float emberNoise = hash12(floor(vec2(ang * 42.0, r * 36.0 - drive * 3.2)));
          float tailEmbers = smoothstep(0.965, 0.998, emberNoise) * emberZone;

          // Small intense white-gold core at vanishing point + soft boundless aura behind Phoenix
          float corePoint = exp(-r * r * 145.0) * (0.55 + 0.45 * phaseBell);
          float softHalo = exp(-r * r * 26.0) * (0.24 + 0.18 * phaseBell);

          // Boundless warm near-black space fading smoothly to zero edge
          vec3 col = colBg * 0.65;
          col += streaks;
          col += mix(colOrange, colGold, 0.55) * tailEmbers * 1.3;
          col += colGold * softHalo;
          col += colWhiteGold * corePoint * 1.45;

          float alpha = clamp(uIntensity * (0.94 * smoothstep(0.0, 0.25, uIntensity) + length(streaks) * 0.25), 0.0, 0.98);
          gl_FragColor = vec4(col * uIntensity, alpha);
        }
      `,
    })

    this.mesh = new THREE.Mesh(this.geometry, this.material)
    this.mesh.name = 'MokshaPhoenixPortalTunnel'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -2
    this.mesh.visible = false
  }

  public setAspect(aspect: number): void {
    this.material.uniforms.uAspect.value = Math.max(aspect, 0.4)
  }

  public update(time: number, intensity: number, phase: number): void {
    const active = intensity > 0.004
    this.mesh.visible = active
    if (!active) return
    this.material.uniforms.uTime.value = time
    this.material.uniforms.uIntensity.value = THREE.MathUtils.clamp(intensity, 0, 1)
    this.material.uniforms.uPhase.value = THREE.MathUtils.clamp(phase, 0, 1)
  }

  public dispose(): void {
    this.mesh.parent?.remove(this.mesh)
    this.geometry.dispose()
    this.material.dispose()
  }
}
