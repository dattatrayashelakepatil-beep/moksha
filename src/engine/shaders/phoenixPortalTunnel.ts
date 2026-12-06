import * as THREE from 'three'

/**
 * Scene 5 & 6 — Fiery Energy Tunnel & Luminous Wing-Passage Transition Layer.
 *
 * Renders a fullscreen GPU volumetric fire-feather vortex and solar flare rush strictly
 * during the scroll-into-the-Phoenix passage (introProgress ~0.70..0.99), then sets
 * `visible = false` for zero draw-call overhead during normal website interaction.
 */
export class PhoenixPortalTunnel {
  public readonly mesh: THREE.Mesh
  private geometry: THREE.PlaneGeometry
  private material: THREE.ShaderMaterial

  constructor() {
    this.geometry = new THREE.PlaneGeometry(2, 2)
    this.material = new THREE.ShaderMaterial({
      name: 'MokshaPortalTunnel',
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uPhase: { value: 0 },
        uAspect: { value: 16 / 9 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;

        uniform float uTime;
        uniform float uIntensity;
        uniform float uPhase;
        uniform float uAspect;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        void main() {
          if (uIntensity < 0.004) discard;

          vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
          float r = length(p);
          float ang = atan(p.y, p.x + 0.00001);

          // Polar tunnel coordinates rushing smoothly forward as visitor enters the Phoenix
          float travel = uPhase * 7.5 + uTime * 1.1;
          float invR = 0.42 / (r + 0.14);

          // Swirling layered fiery feather plumes around the passage perimeter
          float swirl = ang * 3.0 + sin(invR * 1.4 - travel * 0.6) * 0.85;
          float n1 = vnoise(vec2(swirl * 1.6, invR * 2.1 - travel));
          float n2 = vnoise(vec2(ang * 5.0 - uTime * 0.4, invR * 4.2 - travel * 1.45));
          float featherStreaks = smoothstep(0.32, 0.88, n1 * 0.65 + n2 * 0.35);

          // Fine high-speed radial ember sparks whipping past the viewport edges
          float sparkNoise = vnoise(vec2(ang * 14.0, invR * 7.5 - travel * 2.4));
          float sparkMask = smoothstep(0.68, 0.96, sparkNoise);
          float sparks = (sparkMask * sparkMask) * smoothstep(0.08, 0.55, r);

          // Luminous wing-gateway opening: warm glowing aperture in the center that parts as uPhase -> 1
          float apertureOpen = smoothstep(0.55, 1.0, uPhase);
          float ringMask = smoothstep(0.04 + apertureOpen * 0.42, 0.52 + apertureOpen * 0.22, r);
          float centerFlash = exp(-r * r * mix(4.2, 1.6, sin(uPhase * 3.14159265))) *
                              sin(clamp(uPhase, 0.0, 1.0) * 3.14159265);

          // Subtle horizontal anamorphic solar flare bar across the Phoenix's heart
          float anamorphic = exp(-abs(p.y) * 14.0) * exp(-abs(p.x) * 2.1) * centerFlash * 0.65;

          vec3 deepCrimson = vec3(0.75, 0.12, 0.11);
          vec3 fieryEmber = vec3(1.45, 0.42, 0.08);
          vec3 moltenGold = vec3(2.15, 1.35, 0.44);
          vec3 solarCore = vec3(2.5, 2.05, 1.35);

          vec3 tunnelCol = mix(deepCrimson, fieryEmber, featherStreaks);
          tunnelCol = mix(tunnelCol, moltenGold, smoothstep(0.45, 0.95, n2) * 0.72);

          vec3 col = tunnelCol * featherStreaks * ringMask * 0.92;
          col += moltenGold * sparks * 1.35;
          col += mix(fieryEmber, solarCore, 0.62) * (centerFlash * 0.82 + anamorphic);

          float alpha = clamp((featherStreaks * ringMask * 0.68 + sparks * 0.65 + centerFlash * 0.78 + anamorphic) * uIntensity, 0.0, 0.96);
          gl_FragColor = vec4(col * uIntensity, alpha);
        }
      `,
    })

    this.mesh = new THREE.Mesh(this.geometry, this.material)
    this.mesh.name = 'MokshaPhoenixPortalTunnel'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 22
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
