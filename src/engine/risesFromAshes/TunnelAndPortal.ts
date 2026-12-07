import * as THREE from 'three'
import { TUNNEL_CONSTANTS, TUNNEL_WAYPOINTS } from './risesFromAshesLogic'

export class TunnelAndPortal {
  public readonly group = new THREE.Group()
  public readonly curve: THREE.CatmullRomCurve3

  private readonly tunnelShellMat: THREE.ShaderMaterial
  private readonly entranceArchMat: THREE.MeshStandardMaterial
  private readonly lockSealMesh: THREE.Mesh
  private readonly lockSealMat: THREE.ShaderMaterial
  private readonly beaconMesh: THREE.Mesh
  private readonly beaconMat: THREE.ShaderMaterial
  private readonly portalMesh: THREE.Mesh
  private readonly portalMat: THREE.ShaderMaterial
  private readonly portalLight: THREE.PointLight
  private readonly entranceLight: THREE.PointLight
  private readonly streamMat: THREE.ShaderMaterial

  private readonly geometries: THREE.BufferGeometry[] = []
  private readonly materials: THREE.Material[] = []

  private unlocked = false
  private unlockAnim = 0

  constructor() {
    this.group.name = 'RisesFromAshes_TunnelAndPortal'

    const pts = TUNNEL_WAYPOINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5)

    // 1. Curved monumental tunnel tube shell
    const tubeGeo = new THREE.TubeGeometry(this.curve, 84, TUNNEL_CONSTANTS.tunnelRadius, 24, false)
    this.geometries.push(tubeGeo)

    this.tunnelShellMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTime: { value: 0 },
        uUnlocked: { value: 0 },
        uProgress: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uUnlocked;
        uniform float uProgress;
        varying vec2 vUv;

        void main() {
          float ribs = smoothstep(0.74, 0.96, abs(sin(vUv.x * 110.0)));
          float flow = 0.5 + 0.5 * sin(vUv.x * 38.0 - uTime * 3.4 + sin(vUv.y * 12.566));
          vec3 darkStone = vec3(0.04, 0.032, 0.028);
          vec3 goldVein = vec3(0.95, 0.66, 0.24);
          vec3 portalBloom = vec3(1.0, 0.86, 0.52);

          // Portal light bleed strictly gated by uUnlocked so locked tunnel never glows from afar
          float farGlow = pow(smoothstep(0.42, 1.0, vUv.x), 2.1) * uUnlocked;
          vec3 col = darkStone;
          col += goldVein * ribs * (0.04 + uUnlocked * 0.24 + uProgress * 0.35);
          col += goldVein * flow * 0.14 * uUnlocked * (0.35 + vUv.x * 0.65);
          col += portalBloom * farGlow * (0.45 + uProgress * 0.7);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
    this.materials.push(this.tunnelShellMat)

    const shellMesh = new THREE.Mesh(tubeGeo, this.tunnelShellMat)
    this.group.add(shellMesh)

    // 2. Sculpted outer & interior structural stone/bronze ribs along the curved tunnel
    const ribMat = new THREE.MeshStandardMaterial({
      color: '#1b1511',
      roughness: 0.78,
      metalness: 0.25,
    })
    this.entranceArchMat = new THREE.MeshStandardMaterial({
      color: '#1f1915',
      roughness: 0.86,
      metalness: 0.22,
      emissive: '#3a2208',
      emissiveIntensity: 0.0,
    })
    this.materials.push(ribMat, this.entranceArchMat)

    const ribGeo = new THREE.TorusGeometry(TUNNEL_CONSTANTS.tunnelRadius + 0.25, 0.55, 10, 28)
    const entranceRingGeo = new THREE.TorusGeometry(TUNNEL_CONSTANTS.tunnelRadius + 0.9, 1.05, 12, 36)
    this.geometries.push(ribGeo, entranceRingGeo)

    const ribCount = 18
    const up = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i < ribCount; i++) {
      const t = i / (ribCount - 1)
      const pt = this.curve.getPointAt(t)
      const tan = this.curve.getTangentAt(t)
      const mat = i === 0 || i === ribCount - 1 ? this.entranceArchMat : ribMat
      const geo = i === 0 ? entranceRingGeo : ribGeo
      const rib = new THREE.Mesh(geo, mat)
      rib.position.copy(pt)
      rib.lookAt(pt.clone().add(tan))
      this.group.add(rib)
    }

    // 3. Entrance Lock Seal (dark smoky barrier when locked; dissolves cleanly upon 6/6 discovery)
    const entrancePt = this.curve.getPointAt(0)
    const entranceTan = this.curve.getTangentAt(0)
    const lockGeo = new THREE.CircleGeometry(TUNNEL_CONSTANTS.tunnelRadius - 0.1, 36)
    this.geometries.push(lockGeo)

    this.lockSealMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uDissolve: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uDissolve;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float rim = smoothstep(0.84, 0.99, r);
          float sigil = smoothstep(0.025, 0.0, abs(r - 0.56)) * 0.28;
          float alpha = (0.82 + rim * 0.14) * (1.0 - uDissolve);
          vec3 darkSeal = vec3(0.055, 0.044, 0.038);
          vec3 amberEdge = vec3(0.32, 0.2, 0.09);
          vec3 col = mix(darkSeal, amberEdge, clamp(rim * 0.32 + sigil, 0.0, 1.0));
          gl_FragColor = vec4(col, max(0.0, alpha));
        }
      `,
    })
    this.materials.push(this.lockSealMat)

    this.lockSealMesh = new THREE.Mesh(lockGeo, this.lockSealMat)
    this.lockSealMesh.position.copy(entrancePt)
    this.lockSealMesh.lookAt(entrancePt.clone().add(entranceTan))
    this.group.add(this.lockSealMesh)

    // 4. Vertical Golden Beacon above tunnel entrance (hidden until 6/6 unlocked)
    const beaconGeo = new THREE.CylinderGeometry(0.9, 3.6, 86, 20, 1, true)
    this.geometries.push(beaconGeo)
    this.beaconMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float verticalFade = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
          float shimmer = 0.78 + 0.22 * sin(vUv.y * 18.0 - uTime * 3.2);
          vec3 col = vec3(1.0, 0.78, 0.36);
          gl_FragColor = vec4(col, verticalFade * shimmer * uIntensity * 0.42);
        }
      `,
    })
    this.materials.push(this.beaconMat)
    this.beaconMesh = new THREE.Mesh(beaconGeo, this.beaconMat)
    this.beaconMesh.position.set(entrancePt.x, entrancePt.y + 42, entrancePt.z)
    this.beaconMesh.visible = false
    this.group.add(this.beaconMesh)

    // 5. Entrance guiding light (off while locked)
    this.entranceLight = new THREE.PointLight('#ffbe5c', 0, 52, 1.5)
    this.entranceLight.position.set(entrancePt.x, entrancePt.y + 2, entrancePt.z + 4)
    this.group.add(this.entranceLight)

    // 6. Streaming energy particles along tunnel spline (visible once unlocked)
    const streamCount = 420
    const streamGeo = new THREE.BufferGeometry()
    const sPos = new Float32Array(streamCount * 3)
    const sParams = new Float32Array(streamCount * 3)
    for (let i = 0; i < streamCount; i++) {
      const t = i / streamCount
      const pt = this.curve.getPointAt(t)
      const tan = this.curve.getTangentAt(t)
      const right = new THREE.Vector3().crossVectors(tan, up).normalize()
      const binorm = new THREE.Vector3().crossVectors(right, tan).normalize()
      const ang = i * 2.39996
      const rad = 2.6 + (i % 9) * 0.62
      sPos[i * 3] = pt.x + (right.x * Math.cos(ang) + binorm.x * Math.sin(ang)) * rad
      sPos[i * 3 + 1] = pt.y + (right.y * Math.cos(ang) + binorm.y * Math.sin(ang)) * rad
      sPos[i * 3 + 2] = pt.z + (right.z * Math.cos(ang) + binorm.z * Math.sin(ang)) * rad

      sParams[i * 3] = t
      sParams[i * 3 + 1] = ((i * 53) % 100) / 100
      sParams[i * 3 + 2] = 0.6 + ((i * 19) % 100) / 100
    }
    streamGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3))
    streamGeo.setAttribute('aParam', new THREE.BufferAttribute(sParams, 3))
    this.geometries.push(streamGeo)

    this.streamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uUnlocked: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aParam;
        uniform float uTime;
        uniform float uUnlocked;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.y += sin(uTime * 1.8 + aParam.x * 16.0) * 0.35;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float sz = (14.0 + aParam.y * 12.0) * uUnlocked;
          gl_PointSize = clamp((sz * uPixelRatio) / max(-mv.z, 1.0), 0.0, 9.0);
          vAlpha = (0.35 + 0.55 * aParam.x) * uUnlocked;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.01) discard;
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float soft = smoothstep(0.5, 0.06, d);
          gl_FragColor = vec4(1.0, 0.82, 0.45, soft * vAlpha);
        }
      `,
    })
    this.materials.push(this.streamMat)
    const streamPoints = new THREE.Points(streamGeo, this.streamMat)
    this.group.add(streamPoints)

    // 7. Golden Portal Gateway at tunnel exit (hidden & unlit until all 6 crystals discovered!)
    const exitPt = this.curve.getPointAt(1)
    const portalGeo = new THREE.CircleGeometry(TUNNEL_CONSTANTS.tunnelRadius + 0.4, 48)
    this.geometries.push(portalGeo)

    this.portalMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);
          float swirl = 0.5 + 0.5 * sin(ang * 5.0 - uTime * 3.2 + r * 9.0);
          float core = smoothstep(0.98, 0.06, r);
          float ring = smoothstep(0.14, 0.0, abs(r - 0.76)) * 0.85;
          vec3 innerGold = vec3(1.0, 0.95, 0.78);
          vec3 outerAmber = vec3(0.98, 0.62, 0.16);
          vec3 col = mix(outerAmber, innerGold, clamp(core * 0.85 + swirl * 0.25, 0.0, 1.0));
          float alpha = clamp((core * 0.82 + ring + swirl * 0.18) * uIntensity, 0.0, 1.0);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
    this.materials.push(this.portalMat)

    this.portalMesh = new THREE.Mesh(portalGeo, this.portalMat)
    this.portalMesh.position.copy(exitPt)
    this.portalMesh.visible = false
    this.group.add(this.portalMesh)

    this.portalLight = new THREE.PointLight('#ffd888', 0, 90, 1.3)
    this.portalLight.position.set(exitPt.x, exitPt.y, exitPt.z + 6)
    this.group.add(this.portalLight)
  }

  public setUnlocked(isUnlocked: boolean): void {
    this.unlocked = isUnlocked
  }

  public update(time: number, dt: number, tunnelProgress: number): void {
    const targetUnlock = this.unlocked ? 1 : 0
    this.unlockAnim += (targetUnlock - this.unlockAnim) * (1 - Math.exp(-dt * 2.8))

    this.tunnelShellMat.uniforms.uTime.value = time
    this.tunnelShellMat.uniforms.uUnlocked.value = this.unlockAnim
    this.tunnelShellMat.uniforms.uProgress.value = tunnelProgress

    this.entranceArchMat.color.set('#1f1915').lerp(new THREE.Color('#c89342'), this.unlockAnim)
    this.entranceArchMat.metalness = 0.22 + this.unlockAnim * 0.56
    this.entranceArchMat.roughness = 0.86 - this.unlockAnim * 0.52
    this.entranceArchMat.emissiveIntensity = this.unlockAnim * 0.55

    this.lockSealMat.uniforms.uTime.value = time
    this.lockSealMat.uniforms.uDissolve.value = this.unlockAnim
    this.lockSealMesh.visible = this.unlockAnim < 0.96

    this.beaconMesh.visible = this.unlockAnim > 0.02
    this.beaconMat.uniforms.uTime.value = time
    this.beaconMat.uniforms.uIntensity.value = this.unlockAnim * (1 - tunnelProgress * 0.8)

    this.entranceLight.intensity = this.unlockAnim * 3.8 * (1 - tunnelProgress * 0.6)

    this.streamMat.uniforms.uTime.value = time
    this.streamMat.uniforms.uUnlocked.value = this.unlockAnim

    // Portal remains completely hidden and unlit until unlocked
    this.portalMesh.visible = this.unlockAnim > 0.04
    this.portalMat.uniforms.uTime.value = time
    this.portalMat.uniforms.uIntensity.value = this.unlockAnim * (0.65 + tunnelProgress * 0.55)
    this.portalLight.intensity = this.unlockAnim * (2.5 + tunnelProgress * 8.5)
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose()
    for (const m of this.materials) m.dispose()
    this.group.clear()
  }
}
