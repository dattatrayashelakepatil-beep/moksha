/**
 * MOKSHA X — Phoenix 3D Anatomical Redesign & GLB Export Pipeline
 *
 * Reads the untouched original `public/assets/phoenix/phoenix.glb` (preserving it 100% as backup),
 * decodes all 9 Draco primitives, sculpts the anatomy away from pigeon proportions toward the
 * MOKSHA X mythical firebird dimensional blueprint (5.20m wingspan, ~2.00m height with crest,
 * streamlined raptor skull, hooked beak, elongated graceful S-curved neck, athletic sternum chest,
 * sculpted layered wing coverts/primaries, flowing multi-tier imperial tail plumes, strong talons),
 * synchronizes all 55 skeleton joints, inverseBindMatrices, and all 6 animation clips,
 * writes the standalone upgraded `public/assets/phoenix/phoenix-moksha-x.glb`,
 * and renders a 4-view shaded BEFORE vs AFTER visual audit PNG to `/tmp/phoenix-redesign-audit.png`.
 */
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import zlib from 'node:zlib'
import * as THREE from 'three'

const ROOT_DIR = process.cwd()
const SRC_GLB = path.join(ROOT_DIR, 'public/assets/phoenix/phoenix.glb')
const DST_GLB = path.join(ROOT_DIR, 'public/assets/phoenix/phoenix-moksha-x.glb')
const AUDIT_PNG = '/tmp/phoenix-redesign-audit.png'

// ---------------------------------------------------------------------------
// 1. Load Draco WASM decoder in Node via VM sandbox
// ---------------------------------------------------------------------------
async function loadDraco() {
  const wrapperCode = fs.readFileSync(path.join(ROOT_DIR, 'public/draco/draco_wasm_wrapper.js'), 'utf8')
  const wasmBinary = fs.readFileSync(path.join(ROOT_DIR, 'public/draco/draco_decoder.wasm'))
  const sandbox = {
    console,
    Math,
    WebAssembly,
    Uint8Array,
    Int8Array,
    Uint16Array,
    Int16Array,
    Uint32Array,
    Int32Array,
    Float32Array,
    Float64Array,
    ArrayBuffer,
    DataView,
    Promise,
    setTimeout,
    clearTimeout,
    TextDecoder,
    TextEncoder,
    performance,
  }
  vm.createContext(sandbox)
  vm.runInContext(wrapperCode, sandbox)
  return sandbox.DracoDecoderModule({ wasmBinary })
}

// ---------------------------------------------------------------------------
// 2. Helpers: GLB parse, accessor read, Draco primitive decode
// ---------------------------------------------------------------------------
function parseGlb(filePath) {
  const buf = fs.readFileSync(filePath)
  const magic = buf.readUInt32LE(0)
  if (magic !== 0x46546c67) throw new Error('Invalid GLB header')
  const jsonLen = buf.readUInt32LE(12)
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
  const binHeaderStart = 20 + jsonLen
  const binLen = buf.readUInt32LE(binHeaderStart)
  const bin = buf.subarray(binHeaderStart + 8, binHeaderStart + 8 + binLen)
  return { gltf, bin }
}

function readRawAccessor(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx]
  const bv = gltf.bufferViews[acc.bufferView]
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0)
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type]
  const elemSize = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[acc.componentType]
  const stride = bv.byteStride || comps * elemSize
  const Ctor = {
    5120: Int8Array,
    5121: Uint8Array,
    5122: Int16Array,
    5123: Uint16Array,
    5125: Uint32Array,
    5126: Float32Array,
  }[acc.componentType]
  const out = new Ctor(acc.count * comps)
  for (let i = 0; i < acc.count; i++) {
    const row = base + i * stride
    for (let c = 0; c < comps; c++) {
      const o = row + c * elemSize
      if (acc.componentType === 5126) out[i * comps + c] = bin.readFloatLE(o)
      else if (acc.componentType === 5125) out[i * comps + c] = bin.readUInt32LE(o)
      else if (acc.componentType === 5123) out[i * comps + c] = bin.readUInt16LE(o)
      else if (acc.componentType === 5122) out[i * comps + c] = bin.readInt16LE(o)
      else if (acc.componentType === 5121) out[i * comps + c] = bin.readUInt8(o)
      else if (acc.componentType === 5120) out[i * comps + c] = bin.readInt8(o)
    }
  }
  return out
}

function decodeDracoPrimitive(draco, gltf, bin, prim) {
  const ext = prim.extensions.KHR_draco_mesh_compression
  const bv = gltf.bufferViews[ext.bufferView]
  const slice = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength)

  const decoder = new draco.Decoder()
  const buffer = new draco.DecoderBuffer()
  buffer.Init(new Int8Array(slice.buffer, slice.byteOffset, slice.byteLength), slice.byteLength)
  const mesh = new draco.Mesh()
  const status = decoder.DecodeBufferToMesh(buffer, mesh)
  if (!status.ok()) throw new Error(`Draco decode failed: ${status.error_msg()}`)

  const numPts = mesh.num_points()
  const numFaces = mesh.num_faces()

  // Decode indices
  const indices = new Uint32Array(numFaces * 3)
  const faceArr = new draco.DracoInt32Array()
  for (let f = 0; f < numFaces; f++) {
    decoder.GetFaceFromMesh(mesh, f, faceArr)
    indices[f * 3] = faceArr.GetValue(0)
    indices[f * 3 + 1] = faceArr.GetValue(1)
    indices[f * 3 + 2] = faceArr.GetValue(2)
  }
  draco.destroy(faceArr)

  function extractAttr(uniqueId, compType, numComps) {
    const attr = decoder.GetAttributeByUniqueId(mesh, uniqueId)
    if (!attr || attr.ptr === 0) return null
    const count = numPts * numComps
    if (compType === 5126) {
      const arr = new draco.DracoFloat32Array()
      decoder.GetAttributeFloatForAllPoints(mesh, attr, arr)
      const out = new Float32Array(count)
      for (let i = 0; i < count; i++) out[i] = arr.GetValue(i)
      draco.destroy(arr)
      return out
    }
    const arr = new draco.DracoUInt16Array()
    decoder.GetAttributeUInt16ForAllPoints(mesh, attr, arr)
    const out = compType === 5121 ? new Uint8Array(count) : new Uint16Array(count)
    for (let i = 0; i < count; i++) out[i] = arr.GetValue(i)
    draco.destroy(arr)
    return out
  }

  const position = extractAttr(ext.attributes.POSITION, 5126, 3)
  const normal = ext.attributes.NORMAL !== undefined ? extractAttr(ext.attributes.NORMAL, 5126, 3) : null
  const uv = ext.attributes.TEXCOORD_0 !== undefined ? extractAttr(ext.attributes.TEXCOORD_0, 5126, 2) : null
  const joints = ext.attributes.JOINTS_0 !== undefined ? extractAttr(ext.attributes.JOINTS_0, 5121, 4) : null
  const weights = ext.attributes.WEIGHTS_0 !== undefined ? extractAttr(ext.attributes.WEIGHTS_0, 5126, 4) : null

  draco.destroy(mesh)
  draco.destroy(buffer)
  draco.destroy(decoder)

  return {
    material: prim.material,
    materialName: gltf.materials[prim.material]?.name || `Mat_${prim.material}`,
    position,
    normal,
    uv,
    joints,
    weights,
    indices,
  }
}

// ---------------------------------------------------------------------------
// 3. Smooth Anatomical Sculpting Field (De-Pigeonization -> Mythical Firebird)
// ---------------------------------------------------------------------------
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/**
 * Shared continuous world-space anatomical deformation applied to BOTH skeleton joints
 * AND mesh vertices so skeletal skinning remains 100% synchronized with zero stretching.
 *
 * Original phoenix.glb bind landmarks:
 * - Chest: (0, 0.656, 0.057), Hips: (0, 0.538, -0.057)
 * - Neck1: (0, 0.860, 0.213), Neck2: (0, 0.942, 0.262), Head: (0, 0.956, 0.281)
 * - Wing_Arm_L: (0.148, 0.772, 0.055), Wing_Hand_L: (0.861, 0.824, 0.045), Wingtip X: ±1.834
 * - Tail: (0, 0.373, -0.262), Tail tip Z: -1.880
 * - Legs: Y 0.057..0.466
 */
function warpAnatomicalSpace(x, y, z, options = {}) {
  const { isMesh = false, matName = '' } = options
  const absX = Math.abs(x)
  const signX = x >= 0 ? 1 : -1

  // Regional smooth masks
  const wingMask = smoothstep(0.14, 0.38, absX)
  const outerWingMask = smoothstep(0.75, 1.65, absX)
  const torsoMask = (1 - wingMask) * smoothstep(0.28, 0.52, y) * (1 - smoothstep(0.78, 0.94, y))
  const neckZone = (1 - wingMask) * smoothstep(0.72, 0.94, y) * smoothstep(0.06, 0.24, z)
  const headZone = (1 - wingMask) * smoothstep(0.86, 0.96, y) * smoothstep(0.14, 0.28, z)
  const beakZone = (1 - wingMask) * smoothstep(0.90, 0.97, y) * smoothstep(0.32, 0.42, z)
  const tailZone = (1 - wingMask) * smoothstep(-0.18, -0.45, z)
  const legZone = (1 - wingMask) * (1 - smoothstep(0.34, 0.50, y)) * smoothstep(-0.22, -0.02, z)

  let nx = x
  let ny = y
  let nz = z

  // 1) GLOBAL TORSO / SHOULDER ATHLETIC PROPORTIONS
  // Broaden shoulders cleanly & elongate athletic chest/torso toward 0.85m
  const shoulderBand = smoothstep(0.58, 0.78, y) * (1 - smoothstep(0.82, 0.95, y))
  nx *= 1.0 + shoulderBand * 0.22 * (1 - wingMask)

  // Lengthen torso along Z slightly (athletic raptor body vs stubby pigeon)
  const chestLift = smoothstep(0.45, 0.78, y) * (1 - tailZone)
  ny += chestLift * 0.14
  nz += smoothstep(0.02, 0.28, z) * (1 - tailZone) * 0.08

  // 2) GRACEFUL ELONGATED S-CURVED ROYAL NECK (eliminates stubby pigeon neck!)
  // Clamp elongation strictly to Y in [0.68, 0.92] so Head/Eyes/Beak (Y >= 0.92) shift cleanly
  // as a crisp, undistorted raptor skull while the neck lengthens into a graceful mythical S-curve!
  const neckT = smoothstep(0.68, 0.92, y) * smoothstep(0.02, 0.26, z) * (1 - wingMask)
  ny += neckT * 0.30
  nz += neckT * 0.14 - Math.sin(neckT * Math.PI) * 0.042
  // Gracefully taper neck width (prevents chunky/cylindrical pigeon neck)
  const neckPinch = smoothstep(0.74, 0.87, y) * (1 - smoothstep(0.90, 0.96, y)) * (1 - wingMask)
  nx *= 1.0 - neckPinch * 0.18

  // 3) STREAMLINED MYTHICAL HEAD & HOOKED RAPTOR BEAK (mesh-specific precision sculpting)
  if (isMesh) {
    // Slim the overly round pigeon skull horizontally & elongate aerodynamically
    if (matName === 'RW_Face_Plumage' || headZone > 0.01) {
      const hWeight = matName === 'RW_Face_Plumage' ? smoothstep(0.88, 0.95, y) : headZone * 0.85
      // Narrow cheeks/skull width (0.247m -> ~0.205m target)
      nx *= 1.0 - 0.18 * hWeight
      // Slight aerodynamic vertical compaction of round pigeon dome + angular brow above eyes
      const dome = smoothstep(0.96, 1.055, y)
      ny -= dome * 0.014 * hWeight
      const browArea = smoothstep(0.99, 1.045, y) * smoothstep(0.28, 0.40, z)
      ny += browArea * 0.018 * hWeight
      nz += smoothstep(0.32, 0.41, z) * 0.022 * hWeight
      // Streamline occiput cleanly backward into the imperial crest
      const occiput = smoothstep(0.92, 1.04, y) * (1 - smoothstep(0.18, 0.30, z))
      nz -= occiput * 0.036 * hWeight
    }

    // Scale up & recess fiery amber-gold eyes (0.024m -> ~0.044m diameter) so face reads fierce & expressive
    if (matName === 'RW_Eye_Orange' || matName === 'RW_Eyelid') {
      const eyeCenterX = signX * 0.060
      const eyeCenterY = 1.003
      const eyeCenterZ = 0.358
      const dx = x - eyeCenterX
      const dy = y - eyeCenterY
      const dz = z - eyeCenterZ
      const eyeScale = matName === 'RW_Eye_Orange' ? 1.62 : 1.54
      nx = signX * 0.056 + dx * eyeScale * 0.84
      ny += dy * (eyeScale - 1.0) + 0.004
      nz += dz * (eyeScale - 1.0) + 0.014
    }

    // Transform thin straight pigeon beak into a fierce curved hooked raptor beak (~0.20m length)
    if (matName === 'RW_Beak' || beakZone > 0.45) {
      const bT = smoothstep(0.345, 0.496, z) // 0 at base -> 1 at beak tip
      const bWeight = matName === 'RW_Beak' ? 1.0 : beakZone
      // Widen base for powerful predatory maxilla (0.041m -> ~0.075m), sharpen toward tip
      const widthMod = (1.82 * (1 - bT * 0.64) - 1.0) * bWeight
      nx *= 1.0 + widthMod
      // Elongate beak forward (+0.052m -> ~0.20m total) and carve strong downward raptor hook at tip!
      nz += bT * 0.052 * bWeight
      const archUp = Math.sin(bT * Math.PI) * 0.016
      const hookDown = Math.pow(bT, 2.25) * 0.056
      ny += (archUp - hookDown) * bWeight
    }

    // De-pigeonize the bumpy round chest (RW_Plumage): sculpt crisp aerodynamic sternum keel & athletic taper
    if (matName === 'RW_Plumage' && torsoMask > 0.05) {
      // Pull excessive ventral puffiness slightly inward on sides, accentuate noble central sternum keel
      const frontBelly = smoothstep(0.14, 0.34, z) * smoothstep(0.35, 0.72, y) * (1 - smoothstep(0.75, 0.90, y))
      const keelFactor = Math.exp(-Math.pow(absX / 0.12, 2))
      nz += frontBelly * (keelFactor * 0.025 - (1 - keelFactor) * 0.048)
      nx *= 1.0 - torsoMask * (1 - shoulderBand) * 0.10
      // Taper lower belly smoothly into tail base
      const lowerWaist = (1 - smoothstep(0.38, 0.62, y)) * torsoMask
      nx *= 1.0 - lowerWaist * 0.14
      ny += lowerWaist * 0.03
    }
  }

  // 4) MAJESTIC 5.20m WINGSPAN EXPANSION & AERODYNAMIC CAMBER
  // Original wing span X: ±1.834m (3.668m) -> Target ±2.60m (5.20m), ratio 1.418x
  if (absX > 0.12) {
    const spanT = smoothstep(0.12, 1.834, absX)
    // Smooth horizontal extension from shoulder (0.148 -> 0.25) out to wingtip (1.834 -> 2.60)
    const extraX = spanT * 0.765
    nx += signX * extraX
    // Heroic cathedral dihedral arch & graceful rearward sweep toward outer primaries
    const archY = Math.sin(spanT * Math.PI * 0.85) * 0.14 + Math.pow(spanT, 2.0) * 0.16
    ny += archY * wingMask
    nz -= Math.pow(spanT, 1.65) * 0.26 * wingMask
    // Slightly widen wing chord for lush majestic primary/secondary plumage (target 0.65m chord)
    if (isMesh && matName === 'RW_Feather') {
      const chordTrail = smoothstep(0.02, -0.58, z)
      nz -= chordTrail * 0.12 * (0.45 + 0.55 * outerWingMask)
    }
  }

  // 5) FLOWING IMPERIAL TAIL SCULPT (graceful S-curve & majestic length/fan)
  if (z < -0.18 && wingMask < 0.5) {
    const tTail = smoothstep(-0.18, -1.88, z)
    // Extend slightly & give sweeping royal Phoenix vertical undulation (never a flat board!)
    nz -= tTail * 0.24
    ny += (Math.sin(tTail * Math.PI * 1.15) * 0.14 + tTail * 0.16) * tailZone
    // Gently widen majestic outer tail spread while tapering dramatic central ribbon
    nx *= 1.0 + tTail * 0.14 * tailZone
  }

  // 6) STRONG RAPTOR LEGS & TALONS (lengthened thighs/shins/claws vs stubby pigeon feet)
  if (legZone > 0.01) {
    const legDrop = (0.46 - Math.min(y, 0.46)) * 0.28 * legZone
    ny -= legDrop
    // Slight athletic outward stance on thighs/shins
    nx *= 1.0 + 0.08 * legZone
    if (isMesh && matName === 'RW_Claw_Bird') {
      // Sharpen & extend curved raptor talons
      const clawOut = smoothstep(0.06, 0.27, z)
      nz += clawOut * 0.035
      ny -= clawOut * 0.018
    }
  }

  return [nx, ny, nz]
}

// ---------------------------------------------------------------------------
// 4. Sculpted Skinned 3D Feather Builder (Rachis + Cambered Barbs + Bone Skinning)
// ---------------------------------------------------------------------------
function buildSkinnedFeatherAssembly(specs, jointNameToIndex) {
  const positions = []
  const normals = []
  const uvs = []
  const joints = []
  const weights = []
  const indices = []

  const upRef = new THREE.Vector3(0, 1, 0)
  const sideRef = new THREE.Vector3(0, 0, 1)
  const pt = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  const normal = new THREE.Vector3()

  for (const spec of specs) {
    const curve = new THREE.CatmullRomCurve3(spec.points.map((p) => new THREE.Vector3(p[0], p[1], p[2])))
    const segs = spec.segs || 14
    const cols = 5 // outer-left barb, mid-left camber, central rachis ridge, mid-right camber, outer-right barb
    const baseVertex = positions.length / 3

    for (let i = 0; i <= segs; i++) {
      const t = i / segs
      curve.getPoint(t, pt)
      curve.getTangent(t, tangent).normalize()

      const ref = Math.abs(tangent.dot(upRef)) > 0.92 ? sideRef : upRef
      side.crossVectors(tangent, ref).normalize()
      if (spec.twist) {
        side.applyAxisAngle(tangent, spec.twist * t)
      }
      normal.crossVectors(side, tangent).normalize()

      // Realistic tapered feather silhouette: narrow quill base -> full mid-vane -> razor flame tip
      const env = Math.sin(Math.pow(t, 0.68) * Math.PI)
      const width =
        (spec.baseWidth || 0.014) * Math.pow(1 - t, 2.0) +
        (spec.midWidth || 0.045) * env +
        (spec.tipWidth || 0.004) * t * (1 - t)
      const arch = (spec.arch || 0.014) * Math.sin(Math.pow(t, 0.8) * Math.PI)

      // Compute bone weights along feather length (supports multi-bone smooth bending!)
      const jIds = [0, 0, 0, 0]
      const jWts = [0, 0, 0, 0]
      if (spec.boneChain && spec.boneChain.length > 1) {
        const posF = t * (spec.boneChain.length - 1)
        const idx0 = Math.min(spec.boneChain.length - 1, Math.floor(posF))
        const idx1 = Math.min(spec.boneChain.length - 1, idx0 + 1)
        const frac = posF - idx0
        jIds[0] = jointNameToIndex.get(spec.boneChain[idx0]) ?? 0
        jIds[1] = jointNameToIndex.get(spec.boneChain[idx1]) ?? jIds[0]
        jWts[0] = 1 - frac
        jWts[1] = frac
      } else {
        jIds[0] = jointNameToIndex.get(spec.bone) ?? 0
        jWts[0] = 1.0
      }

      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1) // 0, 0.25, 0.5, 0.75, 1.0
        const s = (u - 0.5) * 2 // -1, -0.5, 0, +0.5, +1
        // Central rachis ridge peaks at c===2, smooth cambered bevel across c===1,3, cupped barb edge at c===0,4
        const camber = c === 2 ? arch * 1.15 : c === 1 || c === 3 ? arch * 0.45 : -arch * 0.35

        positions.push(
          pt.x + side.x * (s * width) + normal.x * camber,
          pt.y + side.y * (s * width) + normal.y * camber,
          pt.z + side.z * (s * width) + normal.z * camber
        )

        const nx = normal.x + side.x * s * 0.42
        const ny = normal.y + side.y * s * 0.42
        const nz = normal.z + side.z * s * 0.42
        const nl = Math.hypot(nx, ny, nz) || 1
        normals.push(nx / nl, ny / nl, nz / nl)
        uvs.push(u, t)

        joints.push(jIds[0], jIds[1], jIds[2], jIds[3])
        weights.push(jWts[0], jWts[1], jWts[2], jWts[3])
      }
    }

    for (let i = 0; i < segs; i++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = baseVertex + i * cols + c
        const b = baseVertex + (i + 1) * cols + c
        const d = baseVertex + i * cols + c + 1
        const e = baseVertex + (i + 1) * cols + c + 1
        indices.push(a, b, d, d, b, e)
      }
    }
  }

  return {
    position: new Float32Array(positions),
    normal: new Float32Array(normals),
    uv: new Float32Array(uvs),
    joints: new Uint8Array(joints),
    weights: new Float32Array(weights),
    indices: new Uint32Array(indices),
  }
}

function recomputeSmoothNormals(position, indices) {
  const normals = new Float32Array(position.length)
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3
    const i1 = indices[i + 1] * 3
    const i2 = indices[i + 2] * 3
    const ax = position[i1] - position[i0]
    const ay = position[i1 + 1] - position[i0 + 1]
    const az = position[i1 + 2] - position[i0 + 2]
    const bx = position[i2] - position[i0]
    const by = position[i2 + 1] - position[i0 + 1]
    const bz = position[i2 + 2] - position[i0 + 2]
    const nx = ay * bz - az * by
    const ny = az * bx - ax * bz
    const nz = ax * by - ay * bx
    normals[i0] += nx
    normals[i0 + 1] += ny
    normals[i0 + 2] += nz
    normals[i1] += nx
    normals[i1 + 1] += ny
    normals[i1 + 2] += nz
    normals[i2] += nx
    normals[i2 + 1] += ny
    normals[i2 + 2] += nz
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1
    normals[i] /= l
    normals[i + 1] /= l
    normals[i + 2] /= l
  }
  return normals
}

// ---------------------------------------------------------------------------
// 5. Pure-Node Software Z-Buffer Shaded Rasterizer -> PNG for Visual Audit!
// ---------------------------------------------------------------------------
function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return (c ^ 0xffffffff) >>> 0
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  function chunk(type, data) {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length, 0)
    const t = Buffer.from(type, 'ascii')
    const crcBuf = Buffer.alloc(4)
    crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0)
    return Buffer.concat([len, t, data, crcBuf])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  }
  const idat = zlib.deflateSync(raw, { level: 6 })
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}

function renderPanel(rgba, fullW, ox, oy, pw, ph, prims, camDir, upDir, center, span) {
  const zbuf = new Float32Array(pw * ph).fill(-1e9)
  const fwd = new THREE.Vector3(...camDir).normalize()
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(...upDir), fwd).normalize()
  const up = new THREE.Vector3().crossVectors(fwd, right).normalize()
  const lightDir = new THREE.Vector3(0.45, 0.72, 0.52).normalize()
  const rimDir = new THREE.Vector3(-0.6, 0.3, -0.7).normalize()
  const scale = (Math.min(pw, ph) * 0.86) / span

  const matColors = {
    RW_Plumage: [0.58, 0.14, 0.16],
    RW_Feather: [0.76, 0.24, 0.16],
    RW_Feather_Fire: [0.95, 0.48, 0.16],
    RW_Face_Plumage: [0.68, 0.18, 0.18],
    RW_Beak: [0.22, 0.16, 0.14],
    RW_Eye_Orange: [1.0, 0.78, 0.24],
    RW_Eyelid: [0.18, 0.06, 0.08],
    RW_Leg: [0.32, 0.16, 0.12],
    RW_Claw_Bird: [0.16, 0.12, 0.10],
    MKX_Imperial_Crest: [1.0, 0.62, 0.18],
    MKX_Wing_Plumes: [0.88, 0.34, 0.14],
    MKX_Tail_Streamers: [1.0, 0.56, 0.16],
  }

  for (const p of prims) {
    const col = matColors[p.materialName] || [0.78, 0.32, 0.18]
    const pos = p.position
    const idx = p.indices
    for (let t = 0; t < idx.length; t += 3) {
      const i0 = idx[t] * 3
      const i1 = idx[t + 1] * 3
      const i2 = idx[t + 2] * 3
      const ax = pos[i0] - center[0], ay = pos[i0 + 1] - center[1], az = pos[i0 + 2] - center[2]
      const bx = pos[i1] - center[0], by = pos[i1 + 1] - center[1], bz = pos[i1 + 2] - center[2]
      const cx = pos[i2] - center[0], cy = pos[i2 + 1] - center[1], cz = pos[i2 + 2] - center[2]

      const sx0 = (ax * right.x + ay * right.y + az * right.z) * scale + pw * 0.5
      const sy0 = -(ax * up.x + ay * up.y + az * up.z) * scale + ph * 0.5
      const sz0 = ax * fwd.x + ay * fwd.y + az * fwd.z

      const sx1 = (bx * right.x + by * right.y + bz * right.z) * scale + pw * 0.5
      const sy1 = -(bx * up.x + by * up.y + bz * up.z) * scale + ph * 0.5
      const sz1 = bx * fwd.x + by * fwd.y + bz * fwd.z

      const sx2 = (cx * right.x + cy * right.y + cz * right.z) * scale + pw * 0.5
      const sy2 = -(cx * up.x + cy * up.y + cz * up.z) * scale + ph * 0.5
      const sz2 = cx * fwd.x + cy * fwd.y + cz * fwd.z

      const minX = Math.max(0, Math.floor(Math.min(sx0, sx1, sx2)))
      const maxX = Math.min(pw - 1, Math.ceil(Math.max(sx0, sx1, sx2)))
      const minY = Math.max(0, Math.floor(Math.min(sy0, sy1, sy2)))
      const maxY = Math.min(ph - 1, Math.ceil(Math.max(sy0, sy1, sy2)))
      const area = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0)
      if (Math.abs(area) < 1e-4) continue

      // Face normal for crisp shading
      const e1x = bx - ax, e1y = by - ay, e1z = bz - az
      const e2x = cx - ax, e2y = cy - ay, e2z = cz - az
      let fnx = e1y * e2z - e1z * e2y
      let fny = e1z * e2x - e1x * e2z
      let fnz = e1x * e2y - e1y * e2x
      const fl = Math.hypot(fnx, fny, fnz) || 1
      fnx /= fl; fny /= fl; fnz /= fl
      if (fnx * fwd.x + fny * fwd.y + fnz * fwd.z < 0) {
        fnx = -fnx; fny = -fny; fnz = -fnz
      }
      const ndl = Math.max(0, fnx * lightDir.x + fny * lightDir.y + fnz * lightDir.z)
      const rim = Math.pow(1 - Math.abs(fnx * fwd.x + fny * fwd.y + fnz * fwd.z), 2.2)
      const rimL = Math.max(0, fnx * rimDir.x + fny * rimDir.y + fnz * rimDir.z)
      const shade = 0.28 + ndl * 0.78
      const r = Math.min(255, Math.round((col[0] * shade + rim * 0.35 + rimL * 0.14) * 255))
      const g = Math.min(255, Math.round((col[1] * shade + rim * 0.18 + rimL * 0.08) * 255))
      const b = Math.min(255, Math.round((col[2] * shade + rim * 0.08 + rimL * 0.18) * 255))

      const invArea = 1 / area
      for (let py = minY; py <= maxY; py++) {
        for (let px = minX; px <= maxX; px++) {
          const w0 = ((sx1 - px) * (sy2 - py) - (sx2 - px) * (sy1 - py)) * invArea
          const w1 = ((sx2 - px) * (sy0 - py) - (sx0 - px) * (sy2 - py)) * invArea
          const w2 = 1 - w0 - w1
          if (w0 >= 0 && w1 >= 0 && w2 >= 0) {
            const z = w0 * sz0 + w1 * sz1 + w2 * sz2
            const zi = py * pw + px
            if (z > zbuf[zi]) {
              zbuf[zi] = z
              const out = ((oy + py) * fullW + (ox + px)) * 4
              rgba[out] = r
              rgba[out + 1] = g
              rgba[out + 2] = b
              rgba[out + 3] = 255
            }
          }
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 6. Main Pipeline
// ---------------------------------------------------------------------------
async function main() {
  const draco = await loadDraco()
  const { gltf, bin } = parseGlb(SRC_GLB)

  // Decode all 9 original primitives
  const origPrims = gltf.meshes[0].primitives.map((p) => decodeDracoPrimitive(draco, gltf, bin, p))

  // Compute exact world bind transforms of the original 55-bone skeleton
  const skin = gltf.skins[0]
  const parentMap = new Map()
  gltf.nodes.forEach((n, idx) => (n.children || []).forEach((c) => parentMap.set(c, idx)))

  const origWorldMat = new Map()
  const origLocalMat = new Map()
  function computeOrigWorld(nodeIdx) {
    if (origWorldMat.has(nodeIdx)) return origWorldMat.get(nodeIdx)
    const n = gltf.nodes[nodeIdx]
    const t = new THREE.Vector3(...(n.translation || [0, 0, 0]))
    const q = new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1]))
    const s = new THREE.Vector3(...(n.scale || [1, 1, 1]))
    const local = new THREE.Matrix4().compose(t, q, s)
    origLocalMat.set(nodeIdx, local)
    const p = parentMap.get(nodeIdx)
    const world = p !== undefined ? new THREE.Matrix4().multiplyMatrices(computeOrigWorld(p), local) : local.clone()
    origWorldMat.set(nodeIdx, world)
    return world
  }
  gltf.nodes.forEach((_, idx) => computeOrigWorld(idx))

  // Joint lookup
  const jointNameToIndex = new Map()
  const jointNodeIndices = skin.joints
  jointNodeIndices.forEach((nIdx, ji) => {
    jointNameToIndex.set(gltf.nodes[nIdx].name, ji)
  })

  // Compute warped world positions for all skeleton joints
  const newJointWorldPos = new Map()
  const jointDeltaLocalT = new Map() // nodeIdx -> new local translation [x,y,z]
  for (const nIdx of jointNodeIndices) {
    const wp = new THREE.Vector3().setFromMatrixPosition(origWorldMat.get(nIdx))
    const [wx, wy, wz] = warpAnatomicalSpace(wp.x, wp.y, wp.z, { isMesh: false })
    newJointWorldPos.set(nIdx, new THREE.Vector3(wx, wy, wz))
  }

  // Compute new local translations & new world matrices (preserving exact bone orientations so animations stay 100% clean!)
  const newWorldMat = new Map()
  function computeNewWorld(nodeIdx) {
    if (newWorldMat.has(nodeIdx)) return newWorldMat.get(nodeIdx)
    const n = gltf.nodes[nodeIdx]
    const q = new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1]))
    const s = new THREE.Vector3(...(n.scale || [1, 1, 1]))
    const p = parentMap.get(nodeIdx)

    let newLocalT = new THREE.Vector3(...(n.translation || [0, 0, 0]))
    if (newJointWorldPos.has(nodeIdx)) {
      const targetW = newJointWorldPos.get(nodeIdx)
      if (p !== undefined) {
        const pWorld = computeNewWorld(p)
        const pWorldInv = new THREE.Matrix4().copy(pWorld).invert()
        newLocalT = targetW.clone().applyMatrix4(pWorldInv)
      } else {
        newLocalT = targetW.clone()
      }
      jointDeltaLocalT.set(nodeIdx, [newLocalT.x, newLocalT.y, newLocalT.z])
    }

    const local = new THREE.Matrix4().compose(newLocalT, q, s)
    const world = p !== undefined ? new THREE.Matrix4().multiplyMatrices(computeNewWorld(p), local) : local.clone()
    newWorldMat.set(nodeIdx, world)
    return world
  }
  gltf.nodes.forEach((_, idx) => computeNewWorld(idx))

  // Build new inverseBindMatrices matching the warped bind skeleton
  const newIBMs = new Float32Array(jointNodeIndices.length * 16)
  jointNodeIndices.forEach((nIdx, ji) => {
    const inv = new THREE.Matrix4().copy(newWorldMat.get(nIdx)).invert()
    inv.toArray(newIBMs, ji * 16)
  })

  // Sculpt all 9 decoded base primitives using the exact synchronized deformation field
  const sculptedPrims = origPrims.map((p) => {
    const pos = new Float32Array(p.position.length)
    for (let i = 0; i < p.position.length; i += 3) {
      const [nx, ny, nz] = warpAnatomicalSpace(p.position[i], p.position[i + 1], p.position[i + 2], {
        isMesh: true,
        matName: p.materialName,
      })
      pos[i] = nx
      pos[i + 1] = ny
      pos[i + 2] = nz
    }
    const norm = recomputeSmoothNormals(pos, p.indices)
    return {
      ...p,
      position: pos,
      normal: norm,
    }
  })

  // Landmark helpers from warped skeleton for sculpting high-detail skinned feather assemblies
  const W = (name) => {
    const ji = jointNameToIndex.get(name)
    return newJointWorldPos.get(jointNodeIndices[ji])
  }
  const headW = W('Head')
  const neck2W = W('Neck2')
  const neck1W = W('Neck1')
  const chestW = W('Chest')
  const tailW = W('Tail')
  const tr1W = W('Tail_Ribbon_1')
  const tr2W = W('Tail_Ribbon_2')
  const tr3W = W('Tail_Ribbon_3')

  // -------------------------------------------------------------------------
  // Sculpted Skinned Assembly A: Imperial 7-Plume Crown Crest + Brow Tufts + 22 Layered Neck Hackles
  // -------------------------------------------------------------------------
  const crestAndHackleSpecs = [
    // Hero Central Regal Crown Plume (sweeps aerodynamically back off forehead, ~0.37m rise)
    {
      bone: 'Head',
      segs: 18,
      baseWidth: 0.024,
      midWidth: 0.044,
      tipWidth: 0.004,
      arch: 0.016,
      points: [
        [headW.x, headW.y + 0.088, headW.z + 0.082],
        [headW.x, headW.y + 0.175, headW.z - 0.045],
        [headW.x, headW.y + 0.275, headW.z - 0.24],
        [headW.x, headW.y + 0.345, headW.z - 0.46],
      ],
    },
    // Inner Flanking Crown Plumes (L/R)
    ...[-1, 1].map((s) => ({
      bone: 'Head',
      segs: 16,
      baseWidth: 0.019,
      midWidth: 0.036,
      tipWidth: 0.004,
      arch: 0.013,
      twist: s * 0.28,
      points: [
        [headW.x + s * 0.025, headW.y + 0.082, headW.z + 0.065],
        [headW.x + s * 0.064, headW.y + 0.155, headW.z - 0.06],
        [headW.x + s * 0.105, headW.y + 0.228, headW.z - 0.23],
        [headW.x + s * 0.138, headW.y + 0.272, headW.z - 0.41],
      ],
    })),
    // Outer Sweeping Crown Plumes (L/R, ~0.30m graceful royal spread)
    ...[-1, 1].map((s) => ({
      bone: 'Head',
      segs: 14,
      baseWidth: 0.015,
      midWidth: 0.028,
      tipWidth: 0.003,
      arch: 0.01,
      twist: s * 0.44,
      points: [
        [headW.x + s * 0.042, headW.y + 0.068, headW.z + 0.045],
        [headW.x + s * 0.092, headW.y + 0.122, headW.z - 0.075],
        [headW.x + s * 0.132, headW.y + 0.168, headW.z - 0.215],
        [headW.x + s * 0.155, headW.y + 0.192, headW.z - 0.34],
      ],
    })),
    // Fierce Swept Raptor Brow-Ridge / Cheek Plumes right above the deep-set glowing eyes (L/R)
    ...[-1, 1].map((s) => ({
      bone: 'Head',
      segs: 14,
      baseWidth: 0.014,
      midWidth: 0.026,
      tipWidth: 0.003,
      arch: 0.009,
      twist: s * 0.55,
      points: [
        [headW.x + s * 0.046, headW.y + 0.064, headW.z + 0.105],
        [headW.x + s * 0.082, headW.y + 0.084, headW.z + 0.008],
        [headW.x + s * 0.115, headW.y + 0.102, headW.z - 0.125],
        [headW.x + s * 0.138, headW.y + 0.112, headW.z - 0.245],
      ],
    })),
  ]

  // 24 Fuller Layered Overlapping Neck Hackle Collar Feathers hugging the graceful curved neck
  const neckRows = [
    { anchor: neck2W, boneChain: ['Neck2', 'Neck1'], count: 8, radius: 0.084, len: 0.24, w: 0.046, yOff: 0.012 },
    { anchor: neck1W, boneChain: ['Neck1', 'Chest'], count: 8, radius: 0.112, len: 0.29, w: 0.056, yOff: 0.008 },
    {
      anchor: new THREE.Vector3().lerpVectors(neck1W, chestW, 0.52),
      boneChain: ['Chest', 'Neck1'],
      count: 8,
      radius: 0.148,
      len: 0.34,
      w: 0.068,
      yOff: 0.015,
    },
  ]
  for (const row of neckRows) {
    for (let i = 0; i < row.count; i++) {
      const frac = i / (row.count - 1)
      const angle = THREE.MathUtils.lerp(-Math.PI * 0.78, Math.PI * 0.78, frac)
      const sx = Math.sin(angle)
      const sy = Math.cos(angle)
      const r0 = row.radius
      const p0 = [row.anchor.x + sx * r0, row.anchor.y + row.yOff + sy * r0 * 0.62, row.anchor.z + 0.025]
      const p1 = [
        row.anchor.x + sx * (r0 + 0.032),
        row.anchor.y + row.yOff + sy * (r0 + 0.025) * 0.60 - row.len * 0.28,
        row.anchor.z - row.len * 0.38,
      ]
      const p2 = [
        row.anchor.x + sx * (r0 + 0.052),
        row.anchor.y + row.yOff + sy * (r0 + 0.018) * 0.52 - row.len * 0.62,
        row.anchor.z - row.len * 0.84,
      ]
      crestAndHackleSpecs.push({
        boneChain: row.boneChain,
        segs: 10,
        baseWidth: row.w * 0.62,
        midWidth: row.w,
        tipWidth: 0.006,
        arch: 0.012,
        twist: sx * 0.28,
        points: [p0, p1, p2],
      })
    }
  }

  // -------------------------------------------------------------------------
  // Sculpted Skinned Assembly B: Layered Shoulder Coverts & Flush Aerodynamic Primary Wing Blades
  // -------------------------------------------------------------------------
  const wingPlumeSpecs = []
  for (const sideSign of [-1, 1]) {
    const sfx = sideSign > 0 ? 'L' : 'R'
    const armW = W(`Wing_Arm_${sfx}`)
    const handW = W(`Wing_Hand_${sfx}`)

    // 7 overlapping upper shoulder/forewing covert blades hugging the dorsal airfoil curve
    for (let i = 0; i < 7; i++) {
      const t = i / 6
      const root = new THREE.Vector3().lerpVectors(armW, handW, 0.08 + t * 0.82)
      const bone = t < 0.45 ? `Wing_Arm_${sfx}` : `Wing_Fore_${sfx}`
      const len = 0.28 + Math.sin(t * Math.PI) * 0.14
      wingPlumeSpecs.push({
        bone,
        segs: 10,
        baseWidth: 0.042,
        midWidth: 0.072,
        tipWidth: 0.008,
        arch: 0.012,
        points: [
          [root.x, root.y + 0.028, root.z + 0.03],
          [root.x + sideSign * 0.07, root.y + 0.022, root.z - len * 0.48],
          [root.x + sideSign * 0.14, root.y - 0.012, root.z - len],
        ],
      })
    }

    // 5 sculpted primary tip blades seated FLUSH along the outer wingtip airfoil (zero gap above wing!)
    for (let pIdx = 1; pIdx <= 5; pIdx++) {
      const pBoneName = `Prim${pIdx}_${sfx}`
      const pW = W(pBoneName)
      const f = (pIdx - 1) / 4 // 0 (inner primary) -> 1 (outermost wingtip blade)
      const tipLen = 0.48 + f * 0.34
      const sweepBack = 0.34 + (1 - f) * 0.38
      // Match warped outer wingtip plane seamlessly (gentle arch without separating upward)
      const tipDrop = -0.025 + f * 0.055
      wingPlumeSpecs.push({
        boneChain: [`Wing_Hand_${sfx}`, pBoneName],
        segs: 14,
        baseWidth: 0.032,
        midWidth: 0.058 - f * 0.008,
        tipWidth: 0.004,
        arch: 0.012,
        twist: sideSign * (0.08 + f * 0.10),
        points: [
          [pW.x + sideSign * 0.12, pW.y - 0.015, pW.z - 0.04],
          [pW.x + sideSign * (0.12 + tipLen * 0.44), pW.y + tipDrop * 0.35, pW.z - sweepBack * 0.40],
          [pW.x + sideSign * (0.12 + tipLen * 0.80), pW.y + tipDrop * 0.75, pW.z - sweepBack * 0.76],
          [pW.x + sideSign * (0.12 + tipLen), pW.y + tipDrop, pW.z - sweepBack],
        ],
      })
    }
  }

  // -------------------------------------------------------------------------
  // Sculpted Skinned Assembly C: 9 Flowing Multi-Tier Imperial Phoenix Tail Plumes
  // -------------------------------------------------------------------------
  const tailStreamerSpecs = [
    // Central Royal Sovereign Streamer (sweeps gracefully along the entire ribbon chain!)
    {
      boneChain: ['Tail_Ribbon_1', 'Tail_Ribbon_2', 'Tail_Ribbon_3'],
      segs: 24,
      baseWidth: 0.048,
      midWidth: 0.088,
      tipWidth: 0.008,
      arch: 0.022,
      points: [
        [tr1W.x, tr1W.y + 0.03, tr1W.z],
        [tr2W.x, tr2W.y + 0.12, tr2W.z - 0.04],
        [tr3W.x, tr3W.y + 0.08, tr3W.z - 0.16],
        [0, tr3W.y - 0.06, tr3W.z - 0.62],
        [0, tr3W.y + 0.06, tr3W.z - 1.02],
      ],
    },
    // 4 Tiered Sweeping Flanking Pairs (L/R)
    ...[0.14, 0.27, 0.40, 0.52].flatMap((spread, tier) =>
      [-1, 1].map((s) => {
        const lenScale = 1.0 - tier * 0.13
        const tailBone = s > 0 ? `Tail_L${Math.min(3, tier + 1)}` : `Tail_R${Math.min(3, tier + 1)}`
        const endZ = tr3W.z - (0.78 - tier * 0.16)
        return {
          boneChain: ['Tail', tailBone, 'Tail_Ribbon_2', 'Tail_Ribbon_3'],
          segs: 18,
          baseWidth: 0.034,
          midWidth: 0.066 - tier * 0.006,
          tipWidth: 0.006,
          arch: 0.016,
          twist: s * (0.18 + tier * 0.08),
          points: [
            [tailW.x + s * (0.04 + tier * 0.02), tailW.y + 0.02, tailW.z - 0.04],
            [s * spread * 0.55, tr2W.y + 0.09 - tier * 0.015, tr2W.z - 0.02],
            [s * spread * 0.92, tr3W.y + 0.05 + tier * 0.02, tr3W.z - 0.12 * lenScale],
            [s * (spread * 1.12), tr3W.y - 0.03 + tier * 0.04, endZ],
          ],
        }
      })
    ),
  ]

  const crestGeo = buildSkinnedFeatherAssembly(crestAndHackleSpecs, jointNameToIndex)
  const wingGeo = buildSkinnedFeatherAssembly(wingPlumeSpecs, jointNameToIndex)
  const tailGeo = buildSkinnedFeatherAssembly(tailStreamerSpecs, jointNameToIndex)

  const newMaterialsStartIdx = gltf.materials.length
  const addedMaterials = [
    {
      name: 'MKX_Imperial_Crest',
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorFactor: [0.84, 0.24, 0.16, 1.0],
        metallicFactor: 0.26,
        roughnessFactor: 0.34,
      },
      emissiveFactor: [0.42, 0.14, 0.03],
    },
    {
      name: 'MKX_Wing_Plumes',
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorFactor: [0.78, 0.22, 0.15, 1.0],
        metallicFactor: 0.24,
        roughnessFactor: 0.36,
      },
      emissiveFactor: [0.36, 0.11, 0.025],
    },
    {
      name: 'MKX_Tail_Streamers',
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorFactor: [0.88, 0.28, 0.14, 1.0],
        metallicFactor: 0.28,
        roughnessFactor: 0.30,
      },
      emissiveFactor: [0.55, 0.20, 0.04],
    },
  ]

  const allPrims = [
    ...sculptedPrims,
    { material: newMaterialsStartIdx, materialName: 'MKX_Imperial_Crest', ...crestGeo },
    { material: newMaterialsStartIdx + 1, materialName: 'MKX_Wing_Plumes', ...wingGeo },
    { material: newMaterialsStartIdx + 2, materialName: 'MKX_Tail_Streamers', ...tailGeo },
  ]

  // -------------------------------------------------------------------------
  // 7. Rebuild clean, spec-compliant GLTF 2.0 binary (no Draco dependency!)
  // -------------------------------------------------------------------------
  const chunks = []
  let byteCursor = 0
  const newBufferViews = []
  const newAccessors = []

  function appendBytes(bufOrTyped, target) {
    const raw = Buffer.isBuffer(bufOrTyped)
      ? bufOrTyped
      : Buffer.from(bufOrTyped.buffer, bufOrTyped.byteOffset, bufOrTyped.byteLength)
    // 4-byte align
    const pad = (4 - (byteCursor % 4)) % 4
    if (pad > 0) {
      chunks.push(Buffer.alloc(pad))
      byteCursor += pad
    }
    const offset = byteCursor
    chunks.push(raw)
    byteCursor += raw.length
    const bv = { buffer: 0, byteOffset: offset, byteLength: raw.length }
    if (target) bv.target = target
    newBufferViews.push(bv)
    return newBufferViews.length - 1
  }

  function addAccessor(typedArr, componentType, type, target, computeMinMax = false) {
    const bvIdx = appendBytes(typedArr, target)
    const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type]
    const count = typedArr.length / comps
    const acc = { bufferView: bvIdx, componentType, count, type }
    if (computeMinMax) {
      const min = new Array(comps).fill(Infinity)
      const max = new Array(comps).fill(-Infinity)
      for (let i = 0; i < count; i++) {
        for (let c = 0; c < comps; c++) {
          const v = typedArr[i * comps + c]
          if (v < min[c]) min[c] = v
          if (v > max[c]) max[c] = v
        }
      }
      acc.min = min
      acc.max = max
    }
    newAccessors.push(acc)
    return newAccessors.length - 1
  }

  // Copy images cleanly into new BIN
  const newImages = (gltf.images || []).map((img) => {
    const oldBv = gltf.bufferViews[img.bufferView]
    const slice = bin.subarray(oldBv.byteOffset || 0, (oldBv.byteOffset || 0) + oldBv.byteLength)
    const bvIdx = appendBytes(Buffer.from(slice))
    return { ...img, bufferView: bvIdx }
  })

  // Rebuild animations with synchronized warped rest translations
  const newAnimations = (gltf.animations || []).map((anim) => {
    const samplerInputCache = new Map()
    const newSamplers = anim.samplers.map((samp, sIdx) => {
      // Find channel targeting this sampler
      const ch = anim.channels.find((c) => c.sampler === sIdx)
      const targetNodeIdx = ch ? ch.target.node : -1
      const targetPath = ch ? ch.target.path : ''

      let inAccIdx
      if (samplerInputCache.has(samp.input)) {
        inAccIdx = samplerInputCache.get(samp.input)
      } else {
        const inData = readRawAccessor(gltf, bin, samp.input)
        inAccIdx = addAccessor(inData, 5126, 'SCALAR', undefined, true)
        samplerInputCache.set(samp.input, inAccIdx)
      }

      const origOutAcc = gltf.accessors[samp.output]
      const outData = readRawAccessor(gltf, bin, samp.output)

      if (targetPath === 'translation' && jointDeltaLocalT.has(targetNodeIdx)) {
        const origNodeT = gltf.nodes[targetNodeIdx].translation || [0, 0, 0]
        const newNodeT = jointDeltaLocalT.get(targetNodeIdx)
        const dx = newNodeT[0] - origNodeT[0]
        const dy = newNodeT[1] - origNodeT[1]
        const dz = newNodeT[2] - origNodeT[2]
        for (let k = 0; k < outData.length; k += 3) {
          outData[k] += dx
          outData[k + 1] += dy
          outData[k + 2] += dz
        }
      }

      const outAccIdx = addAccessor(outData, origOutAcc.componentType, origOutAcc.type)
      return { input: inAccIdx, interpolation: samp.interpolation || 'LINEAR', output: outAccIdx }
    })

    return {
      name: anim.name,
      channels: anim.channels,
      samplers: newSamplers,
    }
  })

  // Add new IBM accessor
  const newIbmAccIdx = addAccessor(newIBMs, 5126, 'MAT4')

  // Add all 12 sculpted + new skinned primitives
  const newMeshPrims = allPrims.map((p) => {
    const posAcc = addAccessor(p.position, 5126, 'VEC3', 34962, true)
    const normAcc = addAccessor(p.normal, 5126, 'VEC3', 34962)
    const uvAcc = p.uv ? addAccessor(p.uv, 5126, 'VEC2', 34962) : undefined
    const jointsAcc = p.joints ? addAccessor(p.joints, 5121, 'VEC4', 34962) : undefined
    const weightsAcc = p.weights ? addAccessor(p.weights, 5126, 'VEC4', 34962) : undefined
    const idxAcc = addAccessor(p.indices, 5125, 'SCALAR', 34963)
    const attributes = { POSITION: posAcc, NORMAL: normAcc }
    if (uvAcc !== undefined) attributes.TEXCOORD_0 = uvAcc
    if (jointsAcc !== undefined) attributes.JOINTS_0 = jointsAcc
    if (weightsAcc !== undefined) attributes.WEIGHTS_0 = weightsAcc
    return {
      attributes,
      indices: idxAcc,
      material: p.material,
      mode: 4,
    }
  })

  // Update nodes with new warped local translations
  const newNodes = gltf.nodes.map((n, idx) => {
    const copy = { ...n }
    if (jointDeltaLocalT.has(idx)) {
      copy.translation = jointDeltaLocalT.get(idx)
    }
    return copy
  })

  const totalBinBuf = Buffer.concat(chunks)
  const padBin = (4 - (totalBinBuf.length % 4)) % 4
  const finalBin = padBin ? Buffer.concat([totalBinBuf, Buffer.alloc(padBin)]) : totalBinBuf

  const extensionsUsed = (gltf.extensionsUsed || []).filter((e) => e !== 'KHR_draco_mesh_compression')
  const extensionsRequired = (gltf.extensionsRequired || []).filter((e) => e !== 'KHR_draco_mesh_compression')

  const outGltf = {
    asset: {
      version: '2.0',
      generator: 'MOKSHA X Phoenix Anatomical Sculptor v2.0',
    },
    ...(extensionsUsed.length ? { extensionsUsed } : {}),
    ...(extensionsRequired.length ? { extensionsRequired } : {}),
    scene: gltf.scene ?? 0,
    scenes: gltf.scenes,
    nodes: newNodes,
    materials: [...gltf.materials, ...addedMaterials],
    meshes: [{ name: 'Phoenix_MokshaX_Imperial', primitives: newMeshPrims }],
    skins: [{ ...skin, inverseBindMatrices: newIbmAccIdx }],
    textures: gltf.textures,
    images: newImages,
    samplers: gltf.samplers,
    animations: newAnimations,
    accessors: newAccessors,
    bufferViews: newBufferViews,
    buffers: [{ byteLength: finalBin.length }],
  }

  let jsonBuf = Buffer.from(JSON.stringify(outGltf), 'utf8')
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4
  if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)])

  const totalLen = 12 + 8 + jsonBuf.length + 8 + finalBin.length
  const header = Buffer.alloc(12)
  header.writeUInt32LE(0x46546c67, 0)
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(totalLen, 8)

  const jsonHdr = Buffer.alloc(8)
  jsonHdr.writeUInt32LE(jsonBuf.length, 0)
  jsonHdr.writeUInt32LE(0x4e4f534a, 4)

  const binHdr = Buffer.alloc(8)
  binHdr.writeUInt32LE(finalBin.length, 0)
  binHdr.writeUInt32LE(0x004e4942, 4)

  const glbOut = Buffer.concat([header, jsonHdr, jsonBuf, binHdr, finalBin])
  fs.writeFileSync(DST_GLB, glbOut)

  // -------------------------------------------------------------------------
  // 8. Exact Dimensional Audit Table (BEFORE vs AFTER)
  // -------------------------------------------------------------------------
  function measureBBox(primsList) {
    let min = [1e9, 1e9, 1e9]
    let max = [-1e9, -1e9, -1e9]
    let verts = 0
    let tris = 0
    for (const p of primsList) {
      verts += p.position.length / 3
      tris += p.indices.length / 3
      for (let i = 0; i < p.position.length; i += 3) {
        min[0] = Math.min(min[0], p.position[i])
        min[1] = Math.min(min[1], p.position[i + 1])
        min[2] = Math.min(min[2], p.position[i + 2])
        max[0] = Math.max(max[0], p.position[i])
        max[1] = Math.max(max[1], p.position[i + 1])
        max[2] = Math.max(max[2], p.position[i + 2])
      }
    }
    return { min, max, size: max.map((v, i) => v - min[i]), verts, tris }
  }

  function measureMat(primsList, name) {
    const p = primsList.find((x) => x.materialName === name)
    if (!p) return null
    return measureBBox([p])
  }

  const beforeAll = measureBBox(origPrims)
  const afterAll = measureBBox(allPrims)
  const bSkull = measureMat(origPrims, 'RW_Face_Plumage')
  const aSkull = measureMat(allPrims, 'RW_Face_Plumage')
  const bBeak = measureMat(origPrims, 'RW_Beak')
  const aBeak = measureMat(allPrims, 'RW_Beak')
  const bEye = measureMat(origPrims, 'RW_Eye_Orange')
  const aEye = measureMat(allPrims, 'RW_Eye_Orange')
  const aCrest = measureMat(allPrims, 'MKX_Imperial_Crest')
  const aTail = measureMat(allPrims, 'MKX_Tail_Streamers')

  console.log('\n=== MOKSHA X PHOENIX GLB BUILD COMPLETE ===')
  console.log(`Output: ${DST_GLB} (${(glbOut.length / 1024 / 1024).toFixed(2)} MB)`)
  console.log(`Original phoenix.glb: ${beforeAll.verts} verts, ${beforeAll.tris} tris | Size (W×H×D): ${beforeAll.size.map((v) => v.toFixed(3)).join(' × ')} m`)
  console.log(`Upgraded phoenix-moksha-x.glb: ${afterAll.verts} verts, ${afterAll.tris} tris | Size (W×H×D): ${afterAll.size.map((v) => v.toFixed(3)).join(' × ')} m`)
  console.log(`Skull W×H×D: ${bSkull.size.map((v) => v.toFixed(3)).join('×')} -> ${aSkull.size.map((v) => v.toFixed(3)).join('×')} m`)
  console.log(`Beak  W×H×L: ${bBeak.size.map((v) => v.toFixed(3)).join('×')} -> ${aBeak.size.map((v) => v.toFixed(3)).join('×')} m`)
  console.log(`Eye   diam : ${bEye.size[1].toFixed(4)} -> ${aEye.size[1].toFixed(4)} m`)
  console.log(`Crest+Hackle bbox: ${aCrest.size.map((v) => v.toFixed(3)).join('×')} m (crest top Y=${aCrest.max[1].toFixed(3)}m)`)
  console.log(`Tail Streamers bbox: ${aTail.size.map((v) => v.toFixed(3)).join('×')} m`)
  console.log(`Neck (Chest->Head): ${new THREE.Vector3().setFromMatrixPosition(origWorldMat.get(jointNodeIndices[jointNameToIndex.get('Chest')])).distanceTo(new THREE.Vector3().setFromMatrixPosition(origWorldMat.get(jointNodeIndices[jointNameToIndex.get('Head')]))).toFixed(3)}m -> ${chestW.distanceTo(headW).toFixed(3)}m`)

  // -------------------------------------------------------------------------
  // 9. Render 4-Angle Shaded Comparison (Top = Original, Bottom = Redesigned)
  // -------------------------------------------------------------------------
  const pw = 360
  const ph = 300
  const fullW = pw * 4
  const fullH = ph * 2
  const rgba = Buffer.alloc(fullW * fullH * 4)
  // Obsidian background #070912
  for (let i = 0; i < fullW * fullH; i++) {
    rgba[i * 4] = 7
    rgba[i * 4 + 1] = 9
    rgba[i * 4 + 2] = 18
    rgba[i * 4 + 3] = 255
  }

  const views = [
    { dir: [0, 0, 1], up: [0, 1, 0] }, // Front
    { dir: [0.62, 0.24, 0.75], up: [0, 1, 0] }, // Hero Three-Quarter
    { dir: [1, 0, 0], up: [0, 1, 0] }, // Side Profile
    { dir: [0, 1, 0.01], up: [0, 0, -1] }, // Top-Down Wingspan
  ]

  const bCtr = beforeAll.min.map((v, i) => (v + beforeAll.max[i]) * 0.5)
  const aCtr = afterAll.min.map((v, i) => (v + afterAll.max[i]) * 0.5)
  const bSpan = Math.max(...beforeAll.size) * 1.06
  const aSpan = Math.max(...afterAll.size) * 1.06

  views.forEach((v, idx) => {
    renderPanel(rgba, fullW, idx * pw, 0, pw, ph, origPrims, v.dir, v.up, bCtr, bSpan)
    renderPanel(rgba, fullW, idx * pw, ph, pw, ph, allPrims, v.dir, v.up, aCtr, aSpan)
  })

  fs.writeFileSync(AUDIT_PNG, encodePng(fullW, fullH, rgba))
  console.log(`Visual comparison rendered to ${AUDIT_PNG}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
