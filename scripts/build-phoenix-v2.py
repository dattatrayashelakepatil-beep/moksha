#!/usr/bin/env python3
"""
Builds public/assets/phoenix/phoenix_v2.glb directly from the user's retrieved
C0903063.max (uncompressed 3ds Max Editable Mesh) and c7db1c0.dds (256x256 DXT1a
Phoenix UV atlas) without modifying any original source files.

Pipeline:
1. Parses OLE2 Scene stream of C0903063.max (exact 828 verts, 1001 faces, Map Channel 1 UVs).
2. Aligns mesh to canonical MOKSHA X orientation (+Z forward, +Y dorsal up, +/-X wingspan = 5.10u).
3. Performs 1x PN-curved midpoint subdivision (1001 -> 4004 smooth triangles) preserving exact UVs.
4. Decodes c7db1c0.dds with full DXT1a alpha, strips magenta bleed, dilates RGB border into
   transparent pixels, upscales 256->1024 Lanczos, and generates matching Albedo+Alpha, Normal,
   MetallicRoughness, and Emissive 1024x1024 PNG textures.
5. Adds precision-fitted anatomical 3D upgrades (luminous raptor eyes, imperial crown crest plumes,
   outer golden wingtip fire plumes, and glowing tail streamers).
6. Builds a 29-bone MOKSHA X anatomical skeleton, computes smooth vertex skin weights, and bakes
   3 looping glTF 2.0 animations (Glide, Fly, Call).
7. Exports valid glTF 2.0 Binary to public/assets/phoenix/phoenix_v2.glb and renders multi-angle
   verification comparison sheets.
"""

import json
import math
import os
import struct
import subprocess
import sys
from pathlib import Path

SRC_DIR = Path(
    "/tmp/phoenix-work/extracted/phoenixmodel/(31822)/open3dmodel (1).com_model/Model_C0903063"
)
MAX_PATH = SRC_DIR / "C0903063.max"
DDS_PATH = SRC_DIR / "c7db1c0.dds"
WORK_DIR = Path("/tmp/phoenix-work/v2_build")
OUT_GLB = Path("public/assets/phoenix/phoenix_v2.glb")
ARTIFACT_DIR = Path(
    "/app/applet/.aistudio/artifacts/brain/5414396c-a9a4-4815-bbe3-69a911ebfcd9"
)

# ---------- Vector / Quaternion Math ----------


def vadd(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def vsub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def vmul(a, s):
    return (a[0] * s, a[1] * s, a[2] * s)


def vdot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def vcross(a, b):
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def vlen(a):
    return math.sqrt(vdot(a, a))


def vnorm(a):
    l = vlen(a)
    if l < 1e-9:
        return (0.0, 1.0, 0.0)
    return (a[0] / l, a[1] / l, a[2] / l)


def euler_xyz_to_quat(rx, ry, rz):
    cx, sx = math.cos(rx * 0.5), math.sin(rx * 0.5)
    cy, sy = math.cos(ry * 0.5), math.sin(ry * 0.5)
    cz, sz = math.cos(rz * 0.5), math.sin(rz * 0.5)
    qx = sx * cy * cz + cx * sy * sz
    qy = cx * sy * cz - sx * cy * sz
    qz = cx * cy * sz + sx * sy * cz
    qw = cx * cy * cz - sx * sy * sz
    l = math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw) or 1.0
    return (qx / l, qy / l, qz / l, qw / l)


def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v


def smoothstep(e0, e1, x):
    t = clamp((x - e0) / max(e1 - e0, 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


# ---------- 1. Read C0903063.max OLE2 Editable Mesh ----------


def load_max_mesh(max_path: Path):
    data = max_path.read_bytes()
    sec_size = 1 << struct.unpack_from("<H", data, 30)[0]
    dir_first = struct.unpack_from("<I", data, 48)[0]
    difat = struct.unpack_from("<109I", data, 76)
    fat = []
    for s in difat:
        if s >= 0xFFFFFFFC:
            break
        off = (s + 1) * sec_size
        fat.extend(struct.unpack_from(f"<{sec_size // 4}I", data, off))

    def read_chain(start, size=None):
        out = bytearray()
        cur = start
        visited = set()
        while cur < 0xFFFFFFFA and cur not in visited and cur < len(fat):
            visited.add(cur)
            off = (cur + 1) * sec_size
            out.extend(data[off : off + sec_size])
            cur = fat[cur]
        return bytes(out[:size] if size is not None else out)

    dir_bytes = read_chain(dir_first)
    scene = None
    for i in range(0, len(dir_bytes), 128):
        e = dir_bytes[i : i + 128]
        if len(e) < 128:
            break
        nlen = struct.unpack_from("<H", e, 64)[0]
        if e[66] == 0 or nlen == 0:
            continue
        if e[: nlen - 2].decode("utf-16le", errors="ignore") == "Scene":
            s, sz = struct.unpack_from("<II", e, 116)
            scene = read_chain(s, sz)
            break

    if scene is None:
        raise RuntimeError("Could not find Scene stream in C0903063.max")

    # Verified exact Editable Mesh (0x08fe) chunk offsets inside C0903063.max
    v_count = struct.unpack_from("<I", scene, 88281)[0]
    verts = [struct.unpack_from("<3f", scene, 88285 + i * 12) for i in range(v_count)]

    f_count = struct.unpack_from("<I", scene, 98227)[0]
    faces = [struct.unpack_from("<5I", scene, 98231 + i * 20) for i in range(f_count)]

    # Map Channel 1 (0x2394 / 0x2396 second block) = UV coordinates in [0..1]
    tv_count = struct.unpack_from("<I", scene, 140295)[0]
    tverts = [struct.unpack_from("<3f", scene, 140299 + i * 12) for i in range(tv_count)]

    tf_count = struct.unpack_from("<I", scene, 150241)[0]
    tfaces = [struct.unpack_from("<3I", scene, 150245 + i * 12) for i in range(tf_count)]

    assert v_count == 828 and f_count == 1001 and tv_count == 828 and tf_count == 1001
    return verts, faces, tverts, tfaces


# ---------- 2. Canonical Alignment (+Z forward, +Y up, +/-X wingspan = 5.10) ----------


def align_mesh_canonical(verts, faces, tverts, tfaces):
    v_uvs = [[] for _ in range(len(verts))]
    for fi, f in enumerate(faces):
        tf = tfaces[fi]
        for k in range(3):
            u, v, _ = tverts[tf[k]]
            v_uvs[f[k]].append((u, 1.0 - v))

    wing_verts = [
        verts[i]
        for i, uvs in enumerate(v_uvs)
        if uvs and sum(p[0] for p in uvs) / len(uvs) < 0.25
    ]
    best_d = -1.0
    wtA = wing_verts[0]
    wtB = wing_verts[0]
    for i in range(len(wing_verts)):
        for j in range(i + 1, len(wing_verts)):
            d = vdot(vsub(wing_verts[i], wing_verts[j]), vsub(wing_verts[i], wing_verts[j]))
            if d > best_d:
                best_d = d
                wtA = wing_verts[i]
                wtB = wing_verts[j]

    def mean_region(pred):
        ps = [
            verts[i]
            for i, uvs in enumerate(v_uvs)
            if uvs
            and pred(
                sum(p[0] for p in uvs) / len(uvs), sum(p[1] for p in uvs) / len(uvs)
            )
        ]
        return (
            sum(p[0] for p in ps) / len(ps),
            sum(p[1] for p in ps) / len(ps),
            sum(p[2] for p in ps) / len(ps),
        )

    cHead = mean_region(lambda u, v: 0.28 <= u <= 0.56 and v <= 0.22)
    cTail = mean_region(lambda u, v: u >= 0.70 and v >= 0.80)
    cBody = mean_region(lambda u, v: 0.45 <= u <= 0.82 and 0.26 <= v <= 0.62)

    axisX = vnorm(vsub(wtB, wtA))
    fwd_raw = vsub(cHead, cTail)
    fwd_orth = vsub(fwd_raw, vmul(axisX, vdot(fwd_raw, axisX)))
    axisZ = vnorm(fwd_orth)
    axisY = vnorm(vcross(axisZ, axisX))

    if vdot(vsub(cHead, cBody), axisY) < 0.0:
        axisY = vmul(axisY, -1.0)
        axisX = vmul(axisX, -1.0)

    wing_mid = vmul(vadd(wtA, wtB), 0.5)
    origin = (
        cBody[0] * 0.55 + wing_mid[0] * 0.45,
        cBody[1] * 0.55 + wing_mid[1] * 0.45,
        cBody[2] * 0.55 + wing_mid[2] * 0.45,
    )
    scale = 5.10 / math.sqrt(best_d)

    def to_canon(p):
        d = vsub(p, origin)
        return (vdot(d, axisX) * scale, vdot(d, axisY) * scale + 0.60, vdot(d, axisZ) * scale)

    cverts = [to_canon(p) for p in verts]

    # Fine-center X so left & right wingtips are exact mirror-symmetric around X = 0
    xs = [p[0] for p in cverts]
    x_shift = (min(xs) + max(xs)) * 0.5
    cverts = [(p[0] - x_shift, p[1], p[2]) for p in cverts]

    # Check triangle winding consistency: compute average radial dot with face normal
    center = (0.0, 0.75, -0.25)
    outward_score = 0.0
    for f in faces:
        p0, p1, p2 = cverts[f[0]], cverts[f[1]], cverts[f[2]]
        n = vcross(vsub(p1, p0), vsub(p2, p0))
        mid = vmul(vadd(vadd(p0, p1), p2), 1.0 / 3.0)
        outward_score += vdot(n, vsub(mid, center))
    flip_winding = outward_score < 0.0

    # Keep glTF UV convention: glTF V=0 is top of image, whereas 3ds Max V=0 is bottom
    out_uvs = [(u, 1.0 - v) for (u, v, _w) in tverts]
    out_faces = [
        (f[0], f[2], f[1]) if flip_winding else (f[0], f[1], f[2]) for f in faces
    ]
    out_tfaces = [
        (tf[0], tf[2], tf[1]) if flip_winding else (tf[0], tf[1], tf[2])
        for tf in tfaces
    ]
    return cverts, out_faces, out_uvs, out_tfaces


# ---------- 3. 1x PN-Curved Midpoint Subdivision (1001 -> 4004 smooth tris) ----------


def subdivide_curved_mesh(verts, faces, uvs, tfaces):
    # Compute smooth vertex normals on the base welded mesh for curved PN midpoint lifting
    v_norms = [[0.0, 0.0, 0.0] for _ in range(len(verts))]
    for i0, i1, i2 in faces:
        p0, p1, p2 = verts[i0], verts[i1], verts[i2]
        n = vcross(vsub(p1, p0), vsub(p2, p0))
        for idx in (i0, i1, i2):
            v_norms[idx][0] += n[0]
            v_norms[idx][1] += n[1]
            v_norms[idx][2] += n[2]
    v_norms = [vnorm(tuple(n)) for n in v_norms]

    # Expand per-(posIdx, uvIdx) pair so UV seams never smear across subdivided edges
    new_pos = []
    new_uv = []
    key_to_idx = {}

    def get_corner(vi, ti):
        k = ("v", vi, ti)
        if k not in key_to_idx:
            key_to_idx[k] = len(new_pos)
            new_pos.append(verts[vi])
            new_uv.append(uvs[ti])
        return key_to_idx[k]

    def get_edge_mid(vi0, ti0, vi1, ti1):
        # Canonicalize order so shared edges produce identical curved midpoints (watertight!)
        if (vi0, ti0) > (vi1, ti1):
            vi0, ti0, vi1, ti1 = vi1, ti1, vi0, ti0
        k = ("e", vi0, ti0, vi1, ti1)
        if k not in key_to_idx:
            p0, p1 = verts[vi0], verts[vi1]
            n0, n1 = v_norms[vi0], v_norms[vi1]
            edge = vsub(p1, p0)
            # Subtle PN-triangle quadratic projection along vertex normals (keeps feather cards crisp!)
            # Reduce curvature lift on thin wingtip/tail planes while rounding body/head/neck
            is_core = abs(p0[0] + p1[0]) * 0.5 < 0.72 and (p0[2] + p1[2]) * 0.5 > -1.05
            lift_strength = 0.16 if is_core else 0.06
            # Project midpoint onto tangent planes of p0 and p1 and blend
            mid = vmul(vadd(p0, p1), 0.5)
            d0 = vdot(vsub(mid, p0), n0)
            d1 = vdot(vsub(mid, p1), n1)
            p_proj0 = vsub(mid, vmul(n0, d0))
            p_proj1 = vsub(mid, vmul(n1, d1))
            curved = vmul(vadd(p_proj0, p_proj1), 0.5)
            pos = vadd(vmul(mid, 1.0 - lift_strength), vmul(curved, lift_strength))
            uv0, uv1 = uvs[ti0], uvs[ti1]
            uv = ((uv0[0] + uv1[0]) * 0.5, (uv0[1] + uv1[1]) * 0.5)
            key_to_idx[k] = len(new_pos)
            new_pos.append(pos)
            new_uv.append(uv)
        return key_to_idx[k]

    new_tris = []
    for fi, (i0, i1, i2) in enumerate(faces):
        t0, t1, t2 = tfaces[fi]
        c0 = get_corner(i0, t0)
        c1 = get_corner(i1, t1)
        c2 = get_corner(i2, t2)
        m01 = get_edge_mid(i0, t0, i1, t1)
        m12 = get_edge_mid(i1, t1, i2, t2)
        m20 = get_edge_mid(i2, t2, i0, t0)
        new_tris.append((c0, m01, m20))
        new_tris.append((m01, c1, m12))
        new_tris.append((m20, m12, c2))
        new_tris.append((m01, m12, m20))

    # Compute smooth vertex normals welded by spatial position so UV seams shade seamlessly!
    pos_accum = {}
    for a, b, c in new_tris:
        p0, p1, p2 = new_pos[a], new_pos[b], new_pos[c]
        n = vcross(vsub(p1, p0), vsub(p2, p0))
        for idx in (a, b, c):
            pk = (round(new_pos[idx][0], 4), round(new_pos[idx][1], 4), round(new_pos[idx][2], 4))
            acc = pos_accum.get(pk)
            if acc is None:
                pos_accum[pk] = [n[0], n[1], n[2]]
            else:
                acc[0] += n[0]
                acc[1] += n[1]
                acc[2] += n[2]

    new_norms = []
    for p in new_pos:
        pk = (round(p[0], 4), round(p[1], 4), round(p[2], 4))
        new_norms.append(vnorm(tuple(pos_accum[pk])))

    return new_pos, new_norms, new_uv, new_tris


# ---------- 4. 1024x1024 PBR Texture Suite from c7db1c0.dds ----------


def build_pbr_textures(dds_path: Path, work_dir: Path):
    work_dir.mkdir(parents=True, exist_ok=True)
    raw256_png = work_dir / "src256_rgba.png"
    subprocess.check_call(
        ["ffmpeg", "-v", "error", "-y", "-i", str(dds_path), "-pix_fmt", "rgba", str(raw256_png)]
    )

    W, H = 256, 256
    raw = bytearray(
        subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                str(raw256_png),
                "-f",
                "rawvideo",
                "-pix_fmt",
                "rgba",
                "-",
            ]
        )
    )

    # 1. Strip magenta border pixels cleanly into alpha=0 & clean low-alpha fringe
    alpha_mask = bytearray(W * H)
    rgb = bytearray(W * H * 3)
    for i in range(W * H):
        r, g, b, a = raw[i * 4 : i * 4 + 4]
        is_magenta = r > 180 and g < 72 and b > 170
        if a < 128 or is_magenta:
            alpha_mask[i] = 0
        else:
            alpha_mask[i] = 255
            # Subtle rich royal crimson/gold saturation boost preserving authentic artwork
            rgb[i * 3] = min(255, int(r * 1.04))
            rgb[i * 3 + 1] = min(255, int(g * 1.01))
            rgb[i * 3 + 2] = max(0, int(b * 0.94))

    # 2. Dilate opaque RGB 12px into transparent regions to eliminate mipmap dark/white halos!
    filled = bytearray(alpha_mask)
    for _ in range(12):
        next_filled = bytearray(filled)
        next_rgb = bytearray(rgb)
        for y in range(H):
            for x in range(W):
                idx = y * W + x
                if filled[idx]:
                    continue
                sr = sg = sb = cnt = 0
                for dy in (-1, 0, 1):
                    ny = y + dy
                    if ny < 0 or ny >= H:
                        continue
                    for dx in (-1, 0, 1):
                        nx = x + dx
                        if nx < 0 or nx >= W:
                            continue
                        nidx = ny * W + nx
                        if filled[nidx]:
                            sr += rgb[nidx * 3]
                            sg += rgb[nidx * 3 + 1]
                            sb += rgb[nidx * 3 + 2]
                            cnt += 1
                if cnt > 0:
                    next_filled[idx] = 255
                    next_rgb[idx * 3] = sr // cnt
                    next_rgb[idx * 3 + 1] = sg // cnt
                    next_rgb[idx * 3 + 2] = sb // cnt
        filled = next_filled
        rgb = next_rgb

    # Write dilated 256 RGB and 256 Alpha separately so Lanczos upscale never bleeds transparency
    dilated_rgb_path = work_dir / "dilated_256.ppm"
    with open(dilated_rgb_path, "wb") as f:
        f.write(f"P6\n{W} {H}\n255\n".encode() + rgb)
    alpha_256_path = work_dir / "alpha_256.pgm"
    with open(alpha_256_path, "wb") as f:
        f.write(f"P5\n{W} {H}\n255\n".encode() + alpha_mask)

    # Upscale 256 -> 1024 using Lanczos + subtle feather-barb unsharp mask
    S = 1024
    rgb1024_raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(dilated_rgb_path),
            "-vf",
            f"scale={S}:{S}:flags=lanczos,unsharp=5:5:0.75:5:5:0.0",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-",
        ]
    )
    alpha1024_raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(alpha_256_path),
            "-vf",
            f"scale={S}:{S}:flags=lanczos",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "gray",
            "-",
        ]
    )

    # Assemble 1024x1024 RGBA Albedo, Normal, MetallicRoughness (ORM), and Emissive maps!
    albedo_rgba = bytearray(S * S * 4)
    lum = [0.0] * (S * S)
    orm_rgb = bytearray(S * S * 3)
    emissive_rgb = bytearray(S * S * 3)

    for y in range(S):
        v_img = y / S
        for x in range(S):
            u_img = x / S
            idx = y * S + x
            r = rgb1024_raw[idx * 3]
            g = rgb1024_raw[idx * 3 + 1]
            b = rgb1024_raw[idx * 3 + 2]
            a = alpha1024_raw[idx]
            # Crisp anti-aliased alpha transition around 128 for razor-sharp feather cutouts
            a_crisp = int(clamp((a - 96) * 4.0, 0, 255))

            # Micro feather-barb sheen modulation on high-res texture
            barb = math.sin((u_img * 210.0 + v_img * 340.0) * math.pi) * 0.032
            r_out = int(clamp(r * (1.0 + barb), 0, 255))
            g_out = int(clamp(g * (1.0 + barb * 0.9), 0, 255))
            b_out = int(clamp(b * (1.0 + barb * 0.5), 0, 255))

            albedo_rgba[idx * 4] = r_out
            albedo_rgba[idx * 4 + 1] = g_out
            albedo_rgba[idx * 4 + 2] = b_out
            albedo_rgba[idx * 4 + 3] = a_crisp

            l_val = (0.299 * r_out + 0.587 * g_out + 0.114 * b_out) / 255.0
            lum[idx] = l_val

            # Metallic-Roughness calibration:
            # Bright gold areas (high R & G, low B) -> metallic gold sheen + glossy specular
            goldness = clamp((r_out / 255.0) * (g_out / 255.0) * 1.45 - (b_out / 255.0) * 0.35, 0.0, 1.0)
            is_beak_or_crest = (0.25 <= u_img <= 0.44 and 0.05 <= v_img <= 0.17) or (
                0.22 <= u_img <= 0.62 and 0.60 <= v_img <= 0.80
            )
            rough = clamp(0.68 - goldness * 0.34 - (0.14 if is_beak_or_crest else 0.0), 0.24, 0.78)
            metal = clamp(0.08 + goldness * 0.48 + (0.16 if is_beak_or_crest else 0.0), 0.06, 0.72)

            orm_rgb[idx * 3] = 255  # AO = 1.0
            orm_rgb[idx * 3 + 1] = int(rough * 255)
            orm_rgb[idx * 3 + 2] = int(metal * 255)

            # Controlled Emissive Map: ONLY golden wingtips, royal tail flame tips, crest & eye!
            is_wing_tip = u_img < 0.34 and v_img < 0.76 and goldness > 0.36
            is_tail_flame = v_img > 0.78 and goldness > 0.32
            is_eye_zone = 0.40 <= u_img <= 0.52 and 0.04 <= v_img <= 0.14
            is_tail_fan_tip = u_img > 0.74 and 0.22 <= v_img <= 0.60 and goldness > 0.30
            em_gain = 0.0
            if is_eye_zone:
                em_gain = 0.85
            elif is_tail_flame:
                em_gain = smoothstep(0.30, 0.72, goldness) * 0.92
            elif is_wing_tip:
                em_gain = smoothstep(0.34, 0.78, goldness) * 0.78
            elif is_tail_fan_tip:
                em_gain = smoothstep(0.28, 0.72, goldness) * 0.62
            if a_crisp > 128 and em_gain > 0.01:
                emissive_rgb[idx * 3] = min(255, int(r_out * em_gain * 1.12))
                emissive_rgb[idx * 3 + 1] = min(255, int(g_out * em_gain * 0.92))
                emissive_rgb[idx * 3 + 2] = min(255, int(b_out * em_gain * 0.45))

    # Sobel tangent-space Normal Map from 1024 luminance + micro feather-barb relief
    normal_rgb = bytearray(S * S * 3)
    strength = 2.6
    for y in range(S):
        ym = max(0, y - 1)
        yp = min(S - 1, y + 1)
        for x in range(S):
            xm = max(0, x - 1)
            xp = min(S - 1, x + 1)
            tl = lum[ym * S + xm]
            t = lum[ym * S + x]
            tr = lum[ym * S + xp]
            l = lum[y * S + xm]
            r = lum[y * S + xp]
            bl = lum[yp * S + xm]
            b = lum[yp * S + x]
            br = lum[yp * S + xp]
            dx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl)
            dy = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr)
            nx = -dx * strength
            ny = -dy * strength
            nz = 1.0
            nl = math.sqrt(nx * nx + ny * ny + nz * nz)
            idx = (y * S + x) * 3
            normal_rgb[idx] = int(clamp((nx / nl * 0.5 + 0.5) * 255.0, 0, 255))
            normal_rgb[idx + 1] = int(clamp((ny / nl * 0.5 + 0.5) * 255.0, 0, 255))
            normal_rgb[idx + 2] = int(clamp((nz / nl * 0.5 + 0.5) * 255.0, 0, 255))

    def encode_png(raw_bytes: bytes, pix_fmt: str, out_path: Path, target_size: int = S):
        vf_args = ["-vf", f"scale={target_size}:{target_size}:flags=lanczos"] if target_size != S else []
        p = subprocess.Popen(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-f",
                "rawvideo",
                "-pix_fmt",
                pix_fmt,
                "-s",
                f"{S}x{S}",
                "-i",
                "-",
                *vf_args,
                "-compression_level",
                "9",
                str(out_path),
            ],
            stdin=subprocess.PIPE,
        )
        p.communicate(raw_bytes)
        assert p.returncode == 0
        return out_path.read_bytes()

    albedo_png = encode_png(bytes(albedo_rgba), "rgba", work_dir / "phoenix_v2_albedo.png", 1024)
    normal_png = encode_png(bytes(normal_rgb), "rgb24", work_dir / "phoenix_v2_normal.png", 512)
    orm_png = encode_png(bytes(orm_rgb), "rgb24", work_dir / "phoenix_v2_orm.png", 512)
    emissive_png = encode_png(bytes(emissive_rgb), "rgb24", work_dir / "phoenix_v2_emissive.png", 512)

    print(
        f"Built PBR textures (1024 albedo + 512 normal/orm/emissive): albedo={len(albedo_png)//1024}KB, "
        f"normal={len(normal_png)//1024}KB, orm={len(orm_png)//1024}KB, emissive={len(emissive_png)//1024}KB"
    )
    return albedo_png, normal_png, orm_png, emissive_png


# ---------- 5. Sculpted Anatomical 3D Enhancements ----------


def build_curved_feather_ribbon(points, widths, arch_dir=(0.0, 1.0, 0.0)):
    """Builds a smooth tapered sculpted 3D feather plume with central rachis ridge."""
    pos = []
    uvs = []
    tris = []
    n = len(points)
    for i in range(n):
        t = i / max(n - 1, 1)
        p = points[i]
        tang = vnorm(vsub(points[min(n - 1, i + 1)], points[max(0, i - 1)]))
        side = vnorm(vcross(tang, arch_dir))
        if vlen(side) < 0.1:
            side = (1.0, 0.0, 0.0)
        up = vnorm(vcross(side, tang))
        w = widths[i]
        ridge = w * 0.22 * (1.0 - t * 0.5)
        pL = vsub(p, vmul(side, w))
        pC = vadd(p, vmul(up, ridge))
        pR = vadd(p, vmul(side, w))
        pos.extend([pL, pC, pR])
        uvs.extend([(0.0, t), (0.5, t), (1.0, t)])
        if i < n - 1:
            b = i * 3
            nb = (i + 1) * 3
            tris.append((b, nb, b + 1))
            tris.append((b + 1, nb, nb + 1))
            tris.append((b + 1, nb + 1, b + 2))
            tris.append((b + 2, nb + 1, nb + 2))
    # Smooth normals
    norms = [[0.0, 0.0, 0.0] for _ in range(len(pos))]
    for a, b, c in tris:
        fn = vcross(vsub(pos[b], pos[a]), vsub(pos[c], pos[a]))
        for idx in (a, b, c):
            norms[idx][0] += fn[0]
            norms[idx][1] += fn[1]
            norms[idx][2] += fn[2]
    norms = [vnorm(tuple(x)) for x in norms]
    return pos, norms, uvs, tris


def build_uv_sphere(center, radius, segs=12, rings=8):
    pos, norms, uvs, tris = [], [], [], []
    for r in range(rings + 1):
        v = r / rings
        phi = v * math.pi
        for s in range(segs + 1):
            u = s / segs
            theta = u * math.pi * 2.0
            nx = math.sin(phi) * math.cos(theta)
            ny = math.cos(phi)
            nz = math.sin(phi) * math.sin(theta)
            pos.append((center[0] + nx * radius, center[1] + ny * radius, center[2] + nz * radius))
            norms.append((nx, ny, nz))
            uvs.append((u, v))
    stride = segs + 1
    for r in range(rings):
        for s in range(segs):
            a = r * stride + s
            b = a + stride
            tris.append((a, b, a + 1))
            tris.append((a + 1, b, b + 1))
    return pos, norms, uvs, tris


def merge_parts(parts):
    pos, norms, uvs, tris = [], [], [], []
    for p, n, u, t in parts:
        off = len(pos)
        pos.extend(p)
        norms.extend(n)
        uvs.extend(u)
        tris.extend([(a + off, b + off, c + off) for (a, b, c) in t])
    return pos, norms, uvs, tris


def build_anatomical_enhancements():
    # 1. Subtle recessed golden-amber iris catchlights nestled inside the authentic C0903063 eye sockets
    # (zero protruding bulges; illuminates cleanly during Scene 3 Phoenix awakening!)
    eyes = merge_parts(
        [
            build_uv_sphere((0.036, 0.992, 0.818), 0.009, 10, 6),
            build_uv_sphere((-0.036, 0.992, 0.818), 0.009, 10, 6),
        ]
    )

    # 2. Sleek Swept-Back Imperial Royal Crown Filaments (follows the authentic C0903063 twin royal
    # horns cleanly rearward in a low aerodynamic crest rake instead of standing upright)
    crest_parts = []
    crest_specs = [
        (0.0, 0.018, 0.44, 0.075, 1.02),
        (0.036, 0.015, 0.48, 0.06, 1.015),
        (-0.036, 0.015, 0.48, 0.06, 1.015),
        (0.062, 0.012, 0.36, 0.035, 0.995),
        (-0.062, 0.012, 0.36, 0.035, 0.995),
    ]
    for sx, w0, length, lift, y_start in crest_specs:
        pts, ws = [], []
        for i in range(9):
            t = i / 8.0
            x = sx * (1.0 + t * 1.15)
            y = y_start + math.sin(t * math.pi * 0.85) * lift - (t ** 2) * 0.025
            z = 0.74 - t * length
            pts.append((x, y, z))
            # Needle-sharp feathered taper
            taper = math.sin(max(0.04, t) * math.pi) ** 0.55 * (1.0 - t * 0.78)
            ws.append(w0 * taper)
        crest_parts.append(build_curved_feather_ribbon(pts, ws, (0.0, 1.0, 0.0)))
    crest = merge_parts(crest_parts)

    # 3. Delicate Layered Outer Primary Wingtip Fire Plumes flush with the outer flight feathers
    wing_parts = []
    for side in (1.0, -1.0):
        for k in range(5):
            frac = k / 4.0
            base_x = side * (1.76 + frac * 0.52)
            base_y = 0.58 - frac * 0.14
            base_z = 0.20 + frac * 0.18
            plen = 0.46 - frac * 0.05
            pts, ws = [], []
            for i in range(7):
                t = i / 6.0
                px = base_x + side * t * plen * (0.76 + frac * 0.18)
                py = base_y - t * 0.05 + math.sin(t * math.pi) * 0.02
                pz = base_z - t * plen * (0.52 - frac * 0.24)
                pts.append((px, py, pz))
                ws.append(0.034 * (1.0 - t * 0.86) * (0.75 + 0.25 * math.sin(t * math.pi)))
            wing_parts.append(build_curved_feather_ribbon(pts, ws, (0.0, 1.0, 0.0)))
    wing_plumes = merge_parts(wing_parts)

    # 4. Slender Molten-Gold Tail Energy Streamers weaving gracefully alongside the 3 royal tail ribbons
    tail_parts = []
    tail_specs = [
        (0.0, 0.84, -0.86, -3.52, 0.044, 0.0),
        (0.18, 0.83, -0.90, -3.28, 0.034, 0.17),
        (-0.18, 0.83, -0.90, -3.28, 0.034, -0.17),
    ]
    for x0, y0, z0, z1, w0, flare_x in tail_specs:
        pts, ws = [], []
        for i in range(13):
            t = i / 12.0
            px = x0 + flare_x * (t ** 1.3) + math.sin(t * math.pi * 2.0) * 0.03
            py = y0 + math.sin(t * math.pi * 1.45) * 0.065 - t * 0.04
            pz = z0 + (z1 - z0) * t
            pts.append((px, py, pz))
            tip_flare = 1.0 + 0.48 * math.exp(-((t - 0.86) / 0.10) ** 2)
            ws.append(w0 * (1.0 - 0.56 * t) * tip_flare * (1.0 if t < 0.99 else 0.1))
        tail_parts.append(build_curved_feather_ribbon(pts, ws, (0.0, 1.0, 0.0)))
    tail_streamers = merge_parts(tail_parts)

    return eyes, crest, wing_plumes, tail_streamers


# ---------- 6. Full 29-Bone Anatomical Skeleton + Smooth Skinning + 3 Animations ----------


def build_skeleton():
    """
    29-bone anatomical hierarchy using exact MOKSHA X bone names expected by
    PhoenixEngine.ts, PhoenixFireEffects.ts, and PhoenixParticleAssembly.ts.
    Each tuple: (name, parent_idx_or_None, world_pos)
    """
    bones = [
        ("Root", None, (0.0, 0.056, 0.0)),           # 0
        ("Chest", 0, (0.0, 0.72, 0.05)),             # 1
        ("Neck1", 1, (0.0, 0.82, 0.42)),             # 2
        ("Neck2", 2, (0.0, 0.90, 0.62)),             # 3
        ("Head", 3, (0.0, 0.96, 0.78)),              # 4
        # Left Wing (+X)
        ("Wing_Arm_L", 1, (0.24, 0.78, 0.14)),       # 5
        ("Wing_Fore_L", 5, (0.86, 0.76, 0.24)),      # 6
        ("Wing_Hand_L", 6, (1.52, 0.68, 0.34)),      # 7
        ("Prim1_L", 7, (1.92, 0.58, 0.38)),          # 8
        ("Prim2_L", 7, (2.10, 0.54, 0.41)),          # 9
        ("Prim3_L", 7, (2.26, 0.50, 0.43)),          # 10
        ("Prim4_L", 7, (2.40, 0.46, 0.45)),          # 11
        ("Prim5_L", 7, (2.52, 0.43, 0.47)),          # 12
        # Right Wing (-X)
        ("Wing_Arm_R", 1, (-0.24, 0.78, 0.14)),      # 13
        ("Wing_Fore_R", 13, (-0.86, 0.76, 0.24)),    # 14
        ("Wing_Hand_R", 14, (-1.52, 0.68, 0.34)),    # 15
        ("Prim1_R", 15, (-1.92, 0.58, 0.38)),        # 16
        ("Prim2_R", 15, (-2.10, 0.54, 0.41)),        # 17
        ("Prim3_R", 15, (-2.26, 0.50, 0.43)),        # 18
        ("Prim4_R", 15, (-2.40, 0.46, 0.45)),        # 19
        ("Prim5_R", 15, (-2.52, 0.43, 0.47)),        # 20
        # Three Royal Flowing Tail Ribbons (-Z)
        ("Tail_Ribbon_1", 1, (0.0, 0.82, -0.95)),    # 21
        ("Tail_Ribbon_2", 21, (0.0, 0.88, -1.92)),   # 22
        ("Tail_Ribbon_3", 22, (0.0, 0.94, -2.92)),   # 23
        ("Tail_L1", 1, (0.16, 0.82, -0.98)),         # 24
        ("Tail_L2", 24, (0.26, 0.87, -1.92)),        # 25
        ("Tail_L3", 25, (0.34, 0.92, -2.85)),        # 26
        ("Tail_R1", 1, (-0.16, 0.82, -0.98)),        # 27
        ("Tail_R2", 27, (-0.26, 0.87, -1.92)),       # 28
        ("Tail_R3", 28, (-0.34, 0.92, -2.85)),       # 29
    ]
    return bones


def compute_skin_weights(positions, forced_zone=None):
    """
    Computes smooth, anatomically accurate 4-bone skinning (JOINTS_0, WEIGHTS_0)
    so wings beat smoothly with shoulder->forearm->hand->tip articulation,
    neck/head track cursor cleanly, and all 3 royal tail ribbons ripple fluidly.
    """
    joints_out = []
    weights_out = []

    def pack(pairs):
        # Merge duplicate joints, keep top 4, normalize sum = 1.0
        merged = {}
        for j, w in pairs:
            if w > 1e-5:
                merged[j] = merged.get(j, 0.0) + w
        items = sorted(merged.items(), key=lambda kv: -kv[1])[:4]
        total = sum(w for _, w in items) or 1.0
        js = [0, 0, 0, 0]
        ws = [0.0, 0.0, 0.0, 0.0]
        for k, (j, w) in enumerate(items):
            js[k] = j
            ws[k] = w / total
        return js, ws

    for x, y, z in positions:
        if forced_zone == "head":
            js, ws = pack([(4, 1.0)])
        elif forced_zone == "crest":
            t = clamp((0.80 - z) / 0.45, 0.0, 1.0)
            js, ws = pack([(4, 1.0 - t * 0.15), (3, t * 0.15)])
        elif forced_zone == "wing_plumes":
            ax = abs(x)
            hand = 7 if x >= 0 else 15
            prim_a = 8 if x >= 0 else 16
            prim_b = 12 if x >= 0 else 20
            tip_t = clamp((ax - 1.60) / 0.98, 0.0, 1.0)
            js, ws = pack([(hand, 1.0 - tip_t), (prim_a, tip_t * 0.45), (prim_b, tip_t * 0.55)])
        elif forced_zone == "tail_streamers":
            tz = clamp((-z - 0.72) / 2.65, 0.0, 1.0)
            if x > 0.08:
                b1, b2, b3 = 24, 25, 26
            elif x < -0.08:
                b1, b2, b3 = 27, 28, 29
            else:
                b1, b2, b3 = 21, 22, 23
            w1 = max(0.0, 1.0 - tz * 1.9)
            w2 = math.exp(-((tz - 0.5) / 0.34) ** 2)
            w3 = smoothstep(0.45, 0.98, tz)
            js, ws = pack([(1, max(0.0, 0.25 - tz)), (b1, w1), (b2, w2), (b3, w3)])
        else:
            # Main C0903063 Phoenix mesh anatomical weighting
            ax = abs(x)
            # 1. Wings: smoothly transition out from Chest (x ~ 0.16..0.38) across Arm -> Fore -> Hand -> Primaries
            if ax > 0.20 and z > -0.78:
                arm, fore, hand, p_mid, p_tip = (
                    (5, 6, 7, 10, 12) if x >= 0 else (13, 14, 15, 18, 20)
                )
                w_chest = 1.0 - smoothstep(0.18, 0.42, ax)
                w_arm = smoothstep(0.18, 0.38, ax) * (1.0 - smoothstep(0.68, 1.08, ax))
                w_fore = smoothstep(0.62, 0.96, ax) * (1.0 - smoothstep(1.32, 1.72, ax))
                w_hand = smoothstep(1.26, 1.62, ax) * (1.0 - smoothstep(1.92, 2.28, ax))
                w_tip = smoothstep(1.86, 2.38, ax)
                js, ws = pack(
                    [
                        (1, w_chest),
                        (arm, w_arm),
                        (fore, w_fore),
                        (hand, w_hand),
                        (p_tip if ax > 2.15 else p_mid, w_tip),
                    ]
                )
            # 2. Flowing Tail Ribbons (z < -0.58)
            elif z < -0.58:
                tz = clamp((-z - 0.58) / 2.75, 0.0, 1.0)
                # Separate central vs left/right ribbons smoothly by X
                if x > 0.12:
                    b1, b2, b3 = 24, 25, 26
                elif x < -0.12:
                    b1, b2, b3 = 27, 28, 29
                else:
                    b1, b2, b3 = 21, 22, 23
                w_chest = 1.0 - smoothstep(0.0, 0.16, tz)
                w1 = smoothstep(0.02, 0.18, tz) * (1.0 - smoothstep(0.35, 0.62, tz))
                w2 = smoothstep(0.28, 0.52, tz) * (1.0 - smoothstep(0.68, 0.92, tz))
                w3 = smoothstep(0.62, 0.95, tz)
                js, ws = pack([(1, w_chest), (b1, w1), (b2, w2), (b3, w3)])
            # 3. Neck & Head (z > 0.24)
            elif z > 0.24:
                w_chest = 1.0 - smoothstep(0.24, 0.46, z)
                w_n1 = smoothstep(0.24, 0.44, z) * (1.0 - smoothstep(0.54, 0.70, z))
                w_n2 = smoothstep(0.48, 0.64, z) * (1.0 - smoothstep(0.70, 0.80, z))
                w_head = smoothstep(0.66, 0.78, z)
                js, ws = pack([(1, w_chest), (2, w_n1), (3, w_n2), (4, w_head)])
            else:
                # Solid Chest core
                js, ws = pack([(1, 1.0)])

        joints_out.append(js)
        weights_out.append(ws)

    return joints_out, weights_out


def build_animations(bones):
    """
    Generates 3 smooth, biomechanically poised looping animation clips:
    - Glide (index 0): poised regal thermal soar (exact lock pose for Scene 2 particle assembly)
    - Fly   (index 1): majestic full-span wingbeat with forearm/hand phase lag & flowing tail wave
    - Call  (index 2): heroic Scene 3 / Rebirth awakening wing-spread & proud lifted gaze
    """
    clips = []

    def make_clip(name, duration, n_frames, pose_fn):
        times = [duration * (i / (n_frames - 1)) for i in range(n_frames)]
        # Track translations for Root (0) and rotations for animated bones
        bone_tracks = {}
        root_trans = []
        base_root = bones[0][2]
        for i in range(n_frames):
            phase = (i / (n_frames - 1)) * math.pi * 2.0
            dy, rots = pose_fn(phase)
            root_trans.append((base_root[0], base_root[1] + dy, base_root[2]))
            for bi, (rx, ry, rz) in rots.items():
                bone_tracks.setdefault(bi, []).append(euler_xyz_to_quat(rx, ry, rz))
        clips.append((name, times, root_trans, bone_tracks))

    # 1. Glide: regal wide soar with gentle subtle thermal flex
    def glide_pose(p):
        s = math.sin(p)
        s_lag = math.sin(p - 0.6)
        s_tail = math.sin(p - 1.1)
        return (
            s * 0.028,
            {
                1: (0.02 + s * 0.018, 0.0, 0.0),  # Chest
                2: (-0.02 - s * 0.015, 0.0, 0.0),  # Neck1
                4: (0.01, 0.0, 0.0),  # Head steady
                # Left wing (+X): Z rotation lifts/lowers wing!
                5: (0.0, 0.0, 0.06 + s * 0.075),
                6: (0.0, -0.04, 0.03 + s_lag * 0.065),
                7: (0.0, -0.03, 0.02 + s_tail * 0.05),
                # Right wing (-X): opposite Z sign lifts/lowers symmetrically
                13: (0.0, 0.0, -(0.06 + s * 0.075)),
                14: (0.0, 0.04, -(0.03 + s_lag * 0.065)),
                15: (0.0, 0.03, -(0.02 + s_tail * 0.05)),
                # Royal tail ribbons flowing gently
                21: (s * 0.05, 0.0, 0.0),
                22: (s_lag * 0.08, 0.0, 0.0),
                23: (s_tail * 0.11, 0.0, 0.0),
                24: (s * 0.045, 0.0, 0.0),
                25: (s_lag * 0.07, 0.0, 0.0),
                26: (s_tail * 0.10, 0.0, 0.0),
                27: (s * 0.045, 0.0, 0.0),
                28: (s_lag * 0.07, 0.0, 0.0),
                29: (s_tail * 0.10, 0.0, 0.0),
            },
        )

    # 2. Fly: majestic slow-powerful mythical firebird wingbeat with secondary lag
    def fly_pose(p):
        # Asymmetric wingbeat: strong downstroke, graceful lofted upstroke
        s = math.sin(p)
        s_fore = math.sin(p - 0.65)
        s_hand = math.sin(p - 1.25)
        s_tip = math.sin(p - 1.75)
        heave = -math.sin(p - 0.45) * 0.095
        arm_z = 0.04 + s * 0.40
        fore_z = 0.02 + s_fore * 0.28
        hand_z = s_hand * 0.22
        tip_z = s_tip * 0.14
        sweep_y = math.cos(p) * 0.12
        return (
            heave,
            {
                1: (0.03 + math.sin(p - 0.3) * 0.055, 0.0, 0.0),
                2: (-0.03 - math.sin(p - 0.3) * 0.035, 0.0, 0.0),
                3: (-0.015, 0.0, 0.0),
                4: (0.02, 0.0, 0.0),
                # Left wing (+X)
                5: (0.03 * math.cos(p), sweep_y, arm_z),
                6: (0.02 * math.cos(p - 0.5), -0.06 + sweep_y * 0.5, fore_z),
                7: (0.0, -0.05, hand_z),
                10: (0.0, 0.0, tip_z),
                12: (0.0, 0.0, tip_z * 1.15),
                # Right wing (-X)
                13: (0.03 * math.cos(p), -sweep_y, -arm_z),
                14: (0.02 * math.cos(p - 0.5), 0.06 - sweep_y * 0.5, -fore_z),
                15: (0.0, 0.05, -hand_z),
                18: (0.0, 0.0, -tip_z),
                20: (0.0, 0.0, -tip_z * 1.15),
                # Three royal tail ribbons trailing in counter-phase wave
                21: (math.sin(p - 0.8) * 0.10, 0.0, 0.0),
                22: (math.sin(p - 1.6) * 0.15, 0.0, 0.0),
                23: (math.sin(p - 2.4) * 0.20, 0.0, 0.0),
                24: (math.sin(p - 0.95) * 0.09, 0.03 * math.cos(p), 0.0),
                25: (math.sin(p - 1.75) * 0.14, 0.04 * math.cos(p - 0.7), 0.0),
                26: (math.sin(p - 2.55) * 0.18, 0.05 * math.cos(p - 1.4), 0.0),
                27: (math.sin(p - 1.1) * 0.09, -0.03 * math.cos(p), 0.0),
                28: (math.sin(p - 1.9) * 0.14, -0.04 * math.cos(p - 0.7), 0.0),
                29: (math.sin(p - 2.7) * 0.18, -0.05 * math.cos(p - 1.4), 0.0),
            },
        )

    # 3. Call: Heroic Awakening — broad open wings lifted high, chest elevated, royal gaze lifted
    def call_pose(p):
        swell = 0.5 - 0.5 * math.cos(p)
        arm_z = 0.12 + swell * 0.34
        fore_z = 0.08 + swell * 0.18
        sweep_y = -0.08 - swell * 0.16
        return (
            swell * 0.075,
            {
                1: (-0.08 - swell * 0.10, 0.0, 0.0),
                2: (-0.06 - swell * 0.08, 0.0, 0.0),
                3: (-0.04 - swell * 0.06, 0.0, 0.0),
                4: (-0.05 - swell * 0.08, 0.0, 0.0),
                5: (0.04, sweep_y, arm_z),
                6: (0.02, -0.04, fore_z),
                7: (0.0, -0.02, 0.06 + swell * 0.08),
                13: (0.04, -sweep_y, -arm_z),
                14: (0.02, 0.04, -fore_z),
                15: (0.0, 0.02, -(0.06 + swell * 0.08)),
                21: (-0.08 + math.sin(p) * 0.08, 0.0, 0.0),
                22: (-0.06 + math.sin(p - 0.8) * 0.12, 0.0, 0.0),
                23: (math.sin(p - 1.6) * 0.16, 0.0, 0.0),
                24: (-0.06 + math.sin(p - 0.2) * 0.07, 0.06 * swell, 0.0),
                25: (math.sin(p - 1.0) * 0.11, 0.08 * swell, 0.0),
                26: (math.sin(p - 1.8) * 0.15, 0.10 * swell, 0.0),
                27: (-0.06 + math.sin(p - 0.2) * 0.07, -0.06 * swell, 0.0),
                28: (math.sin(p - 1.0) * 0.11, -0.08 * swell, 0.0),
                29: (math.sin(p - 1.8) * 0.15, -0.10 * swell, 0.0),
            },
        )

    make_clip("Glide", 2.6, 25, glide_pose)
    make_clip("Fly", 1.35, 25, fly_pose)
    make_clip("Call", 2.2, 25, call_pose)
    return clips


# ---------- 7. Export Valid glTF 2.0 Binary (.glb) ----------


def export_glb(
    out_path: Path,
    body_mesh,
    eyes_mesh,
    crest_mesh,
    wing_mesh,
    tail_mesh,
    textures,
    bones,
    animations,
):
    albedo_png, normal_png, orm_png, emissive_png = textures
    bin_buf = bytearray()
    buffer_views = []
    accessors = []

    def add_bv(raw_bytes: bytes, target=None):
        while len(bin_buf) % 4 != 0:
            bin_buf.append(0)
        off = len(bin_buf)
        bin_buf.extend(raw_bytes)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(raw_bytes)}
        if target is not None:
            bv["target"] = target
        idx = len(buffer_views)
        buffer_views.append(bv)
        return idx

    def add_accessor(bv_idx, comp_type, count, acc_type, min_v=None, max_v=None):
        acc = {
            "bufferView": bv_idx,
            "componentType": comp_type,
            "count": count,
            "type": acc_type,
        }
        if min_v is not None:
            acc["min"] = min_v
        if max_v is not None:
            acc["max"] = max_v
        idx = len(accessors)
        accessors.append(acc)
        return idx

    # Embed 4 1024x1024 PNG textures
    images = []
    for png_bytes, name in [
        (albedo_png, "phoenix_v2_albedo"),
        (normal_png, "phoenix_v2_normal"),
        (orm_png, "phoenix_v2_orm"),
        (emissive_png, "phoenix_v2_emissive"),
    ]:
        bv = add_bv(png_bytes)
        images.append({"bufferView": bv, "mimeType": "image/png", "name": name})

    samplers = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}]
    gltf_textures = [{"sampler": 0, "source": i} for i in range(4)]

    materials = [
        {
            "name": "MKX_Phoenix_V2_Plumage",
            "doubleSided": True,
            "alphaMode": "MASK",
            "alphaCutoff": 0.45,
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": 0},
                "metallicRoughnessTexture": {"index": 2},
                "metallicFactor": 1.0,
                "roughnessFactor": 1.0,
            },
            "normalTexture": {"index": 1, "scale": 0.95},
            "emissiveTexture": {"index": 3},
            "emissiveFactor": [1.0, 0.88, 0.65],
        },
        {
            "name": "RW_Eye_Orange",
            "doubleSided": False,
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 0.72, 0.16, 1.0],
                "metallicFactor": 0.15,
                "roughnessFactor": 0.14,
            },
            "emissiveFactor": [1.0, 0.62, 0.10],
        },
        {
            "name": "MKX_Imperial_Crest",
            "doubleSided": True,
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.92, 0.36, 0.14, 1.0],
                "metallicFactor": 0.38,
                "roughnessFactor": 0.34,
            },
            "emissiveFactor": [0.48, 0.18, 0.04],
        },
        {
            "name": "MKX_Wing_Plumes",
            "doubleSided": True,
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.88, 0.32, 0.14, 1.0],
                "metallicFactor": 0.34,
                "roughnessFactor": 0.36,
            },
            "emissiveFactor": [0.42, 0.16, 0.04],
        },
        {
            "name": "MKX_Tail_Streamers",
            "doubleSided": True,
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.95, 0.44, 0.15, 1.0],
                "metallicFactor": 0.42,
                "roughnessFactor": 0.32,
            },
            "emissiveFactor": [0.58, 0.24, 0.05],
        },
    ]

    def build_primitive(mesh_tuple, mat_idx, forced_zone):
        pos, norms, uvs, tris = mesh_tuple
        joints, weights = compute_skin_weights(pos, forced_zone=forced_zone)
        n = len(pos)

        pos_bytes = bytearray()
        norm_bytes = bytearray()
        uv_bytes = bytearray()
        j_bytes = bytearray()
        w_bytes = bytearray()

        pmin = [1e9, 1e9, 1e9]
        pmax = [-1e9, -1e9, -1e9]
        for i in range(n):
            p = pos[i]
            for k in range(3):
                if p[k] < pmin[k]:
                    pmin[k] = p[k]
                if p[k] > pmax[k]:
                    pmax[k] = p[k]
            pos_bytes.extend(struct.pack("<3f", *p))
            norm_bytes.extend(struct.pack("<3f", *norms[i]))
            uv_bytes.extend(struct.pack("<2f", *uvs[i]))
            j_bytes.extend(struct.pack("<4H", *joints[i]))
            w_bytes.extend(struct.pack("<4f", *weights[i]))

        idx_bytes = bytearray()
        for a, b, c in tris:
            idx_bytes.extend(struct.pack("<3I", a, b, c))

        pos_acc = add_accessor(add_bv(bytes(pos_bytes), 34962), 5126, n, "VEC3", pmin, pmax)
        norm_acc = add_accessor(add_bv(bytes(norm_bytes), 34962), 5126, n, "VEC3")
        uv_acc = add_accessor(add_bv(bytes(uv_bytes), 34962), 5126, n, "VEC2")
        j_acc = add_accessor(add_bv(bytes(j_bytes), 34962), 5123, n, "VEC4")
        w_acc = add_accessor(add_bv(bytes(w_bytes), 34962), 5126, n, "VEC4")
        idx_acc = add_accessor(add_bv(bytes(idx_bytes), 34963), 5125, len(tris) * 3, "SCALAR")

        return {
            "attributes": {
                "POSITION": pos_acc,
                "NORMAL": norm_acc,
                "TEXCOORD_0": uv_acc,
                "JOINTS_0": j_acc,
                "WEIGHTS_0": w_acc,
            },
            "indices": idx_acc,
            "material": mat_idx,
        }

    meshes = [
        {
            "name": "MokshaPhoenixV2",
            "primitives": [
                build_primitive(body_mesh, 0, None),
                build_primitive(eyes_mesh, 1, "head"),
                build_primitive(crest_mesh, 2, "crest"),
                build_primitive(wing_mesh, 3, "wing_plumes"),
                build_primitive(tail_mesh, 4, "tail_streamers"),
            ],
        }
    ]

    # Build glTF nodes: 0..29 = skeleton bones, 30 = SkinnedMesh node
    nodes = []
    children_map = {i: [] for i in range(len(bones))}
    for i, (_name, parent, _wpos) in enumerate(bones):
        if parent is not None:
            children_map[parent].append(i)

    ibm_bytes = bytearray()
    for i, (name, parent, wpos) in enumerate(bones):
        if parent is None:
            local_t = list(wpos)
        else:
            pw = bones[parent][2]
            local_t = [wpos[0] - pw[0], wpos[1] - pw[1], wpos[2] - pw[2]]
        node = {
            "name": name,
            "translation": [round(v, 5) for v in local_t],
            "rotation": [0.0, 0.0, 0.0, 1.0],
        }
        if children_map[i]:
            node["children"] = children_map[i]
        nodes.append(node)
        # Inverse bind matrix (column-major translation by -wpos)
        ibm = [
            1.0, 0.0, 0.0, 0.0,
            0.0, 1.0, 0.0, 0.0,
            0.0, 0.0, 1.0, 0.0,
            -wpos[0], -wpos[1], -wpos[2], 1.0,
        ]
        ibm_bytes.extend(struct.pack("<16f", *ibm))

    mesh_node_idx = len(nodes)
    nodes.append({"name": "PhoenixV2_SkinnedMesh", "mesh": 0, "skin": 0})

    ibm_acc = add_accessor(add_bv(bytes(ibm_bytes)), 5126, len(bones), "MAT4")
    skins = [
        {
            "name": "PhoenixV2_Armature",
            "inverseBindMatrices": ibm_acc,
            "skeleton": 0,
            "joints": list(range(len(bones))),
        }
    ]

    # Build glTF animation clips
    gltf_anims = []
    for name, times, root_trans, bone_tracks in animations:
        t_bytes = struct.pack(f"<{len(times)}f", *times)
        t_acc = add_accessor(
            add_bv(t_bytes), 5126, len(times), "SCALAR", [times[0]], [times[-1]]
        )
        samplers_a = []
        channels_a = []

        # Root translation track
        rt_bytes = bytearray()
        for tr in root_trans:
            rt_bytes.extend(struct.pack("<3f", *tr))
        rt_acc = add_accessor(add_bv(bytes(rt_bytes)), 5126, len(root_trans), "VEC3")
        samplers_a.append({"input": t_acc, "interpolation": "LINEAR", "output": rt_acc})
        channels_a.append({"sampler": 0, "target": {"node": 0, "path": "translation"}})

        for bi, quats in sorted(bone_tracks.items()):
            q_bytes = bytearray()
            for q in quats:
                q_bytes.extend(struct.pack("<4f", *q))
            q_acc = add_accessor(add_bv(bytes(q_bytes)), 5126, len(quats), "VEC4")
            s_idx = len(samplers_a)
            samplers_a.append({"input": t_acc, "interpolation": "LINEAR", "output": q_acc})
            channels_a.append({"sampler": s_idx, "target": {"node": bi, "path": "rotation"}})

        gltf_anims.append({"name": name, "samplers": samplers_a, "channels": channels_a})

    while len(bin_buf) % 4 != 0:
        bin_buf.append(0)

    gltf_json = {
        "asset": {
            "version": "2.0",
            "generator": "MOKSHA X Phoenix V2 Pipeline (from C0903063.max + c7db1c0.dds)",
        },
        "scene": 0,
        "scenes": [{"name": "MokshaPhoenixV2Scene", "nodes": [0, mesh_node_idx]}],
        "nodes": nodes,
        "meshes": meshes,
        "skins": skins,
        "animations": gltf_anims,
        "materials": materials,
        "textures": gltf_textures,
        "images": images,
        "samplers": samplers,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_buf)}],
    }

    json_bytes = json.dumps(gltf_json, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
    header = struct.pack("<3I", 0x46546C67, 2, total_len)
    json_chunk = struct.pack("<2I", len(json_bytes), 0x4E4F534A) + json_bytes
    bin_chunk = struct.pack("<2I", len(bin_buf), 0x004E4942) + bytes(bin_buf)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(header + json_chunk + bin_chunk)
    print(
        f"Exported {out_path} ({out_path.stat().st_size:,} bytes) | "
        f"body={len(body_mesh[3])} tris, eyes={len(eyes_mesh[3])} tris, "
        f"crest={len(crest_mesh[3])} tris, wings={len(wing_mesh[3])} tris, tail={len(tail_mesh[3])} tris | "
        f"bones={len(bones)}, clips={[a['name'] for a in gltf_anims]}"
    )


# ---------- 8. Multi-Angle Software Preview Renderer for Visual Inspection ----------


def render_v2_previews(body_mesh, eyes_mesh, crest_mesh, wing_mesh, tail_mesh, work_dir: Path):
    albedo_path = work_dir / "phoenix_v2_albedo.png"
    S = 1024
    tex = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(albedo_path),
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgba",
            "-",
        ]
    )

    def render_shot(yaw, pitch, center, zoom, W=440, H=440, flap_angle=0.0):
        img = bytearray([7, 9, 18] * (W * H))
        zbuf = [-1e9] * (W * H)
        cyw, syw = math.cos(yaw), math.sin(yaw)
        cpt, spt = math.cos(pitch), math.sin(pitch)
        sc = W * zoom / 2.6

        def draw_part(mesh, mode):
            pos, norms, uvs, tris = mesh
            rot_p = []
            rot_n = []
            for p, n in zip(pos, norms):
                x, y, z = p
                # Optional wing flap test for Flight animation frame preview
                if abs(flap_angle) > 1e-4 and abs(x) > 0.24 and z > -0.8:
                    sign = 1.0 if x > 0 else -1.0
                    arm = abs(x) - 0.24
                    ang = flap_angle * min(1.0, arm / 1.4)
                    ca, sa = math.cos(ang), math.sin(ang)
                    dx = arm
                    dy = y - 0.78
                    x = sign * (0.24 + dx * ca - dy * sa)
                    y = 0.78 + dx * sa + dy * ca
                x -= center[0]
                y -= center[1]
                z -= center[2]
                x1 = x * cyw + z * syw
                z1 = -x * syw + z * cyw
                y2 = y * cpt - z1 * spt
                z2 = y * spt + z1 * cpt
                rot_p.append((x1, y2, z2))
                nx1 = n[0] * cyw + n[2] * syw
                nz1 = -n[0] * syw + n[2] * cyw
                ny2 = n[1] * cpt - nz1 * spt
                nz2 = n[1] * spt + nz1 * cpt
                rot_n.append((nx1, ny2, nz2))

            for a, b, c in tris:
                p0, p1, p2 = rot_p[a], rot_p[b], rot_p[c]
                n0, n1, n2 = rot_n[a], rot_n[b], rot_n[c]
                uv0, uv1, uv2 = uvs[a], uvs[b], uvs[c]
                sx0, sy0, sz0 = p0[0] * sc + W * 0.5, H * 0.5 - p0[1] * sc, p0[2]
                sx1, sy1, sz1 = p1[0] * sc + W * 0.5, H * 0.5 - p1[1] * sc, p1[2]
                sx2, sy2, sz2 = p2[0] * sc + W * 0.5, H * 0.5 - p2[1] * sc, p2[2]
                minx = max(0, int(min(sx0, sx1, sx2)))
                maxx = min(W - 1, int(math.ceil(max(sx0, sx1, sx2))))
                miny = max(0, int(min(sy0, sy1, sy2)))
                maxy = min(H - 1, int(math.ceil(max(sy0, sy1, sy2))))
                denom = (sy1 - sy2) * (sx0 - sx2) + (sx2 - sx1) * (sy0 - sy2)
                if abs(denom) < 1e-6:
                    continue
                invd = 1.0 / denom
                for py in range(miny, maxy + 1):
                    for px in range(minx, maxx + 1):
                        w0 = ((sy1 - sy2) * (px - sx2) + (sx2 - sx1) * (py - sy2)) * invd
                        w1 = ((sy2 - sy0) * (px - sx2) + (sx0 - sx2) * (py - sy2)) * invd
                        w2 = 1.0 - w0 - w1
                        if w0 >= -1e-4 and w1 >= -1e-4 and w2 >= -1e-4:
                            z = w0 * sz0 + w1 * sz1 + w2 * sz2
                            idx = py * W + px
                            if z <= zbuf[idx]:
                                continue
                            u = clamp(w0 * uv0[0] + w1 * uv1[0] + w2 * uv2[0], 0.0, 0.999)
                            v = clamp(w0 * uv0[1] + w1 * uv1[1] + w2 * uv2[1], 0.0, 0.999)
                            nx = w0 * n0[0] + w1 * n1[0] + w2 * n2[0]
                            ny = w0 * n0[1] + w1 * n1[1] + w2 * n2[1]
                            nz = w0 * n0[2] + w1 * n1[2] + w2 * n2[2]
                            nl = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
                            nx, ny, nz = nx / nl, ny / nl, nz / nl
                            ndotl = max(0.32, abs(nx * 0.32 + ny * 0.65 + nz * 0.68))
                            rim = (1.0 - min(1.0, abs(nz))) ** 2.2
                            if mode == "body":
                                tx = int(u * S)
                                ty = int(v * S)
                                toff = (ty * S + tx) * 4
                                if tex[toff + 3] < 115:
                                    continue
                                r, g, b = tex[toff], tex[toff + 1], tex[toff + 2]
                                r = min(255, int(r * (0.42 + 0.85 * ndotl) + rim * 95))
                                g = min(255, int(g * (0.38 + 0.85 * ndotl) + rim * 48))
                                b = min(255, int(b * (0.35 + 0.80 * ndotl) + rim * 14))
                            elif mode == "eye":
                                r, g, b = 255, 205, 72
                            else:
                                # Sculpted golden-crimson crest/wing/tail fire plumes
                                r = min(255, int((185 + 70 * v) * (0.55 + 0.65 * ndotl) + rim * 65))
                                g = min(255, int((58 + 142 * v) * (0.55 + 0.65 * ndotl) + rim * 45))
                                b = min(255, int((22 + 38 * v) * (0.55 + 0.65 * ndotl)))
                            zbuf[idx] = z
                            img[idx * 3] = r
                            img[idx * 3 + 1] = g
                            img[idx * 3 + 2] = b

        draw_part(body_mesh, "body")
        draw_part(eyes_mesh, "eye")
        draw_part(crest_mesh, "gold")
        draw_part(wing_mesh, "gold")
        draw_part(tail_mesh, "gold")
        return img

    W, H = 440, 440
    # 2x2 verification sheet:
    # TL: Full-body Hero 3/4 | TR: Face & Crown Close-Up
    # BL: Wing Feather Detail | BR: Mid-Downstroke Flight Pose
    shots = [
        render_shot(-0.55, 0.28, (0.0, 0.72, -0.55), 0.44, W, H, 0.0),
        render_shot(-0.42, 0.14, (0.0, 0.96, 0.74), 2.15, W, H, 0.0),
        render_shot(0.15, -0.78, (1.25, 0.65, 0.10), 0.85, W, H, 0.0),
        render_shot(-0.48, 0.22, (0.0, 0.72, -0.45), 0.44, W, H, 0.36),
    ]
    grid = bytearray(W * 2 * H * 2 * 3)
    for si, buf in enumerate(shots):
        ox = (si % 2) * W
        oy = (si // 2) * H
        for y in range(H):
            dst = ((oy + y) * (W * 2) + ox) * 3
            src = y * W * 3
            grid[dst : dst + W * 3] = buf[src : src + W * 3]

    ppm_path = work_dir / "phoenix_v2_sheet.ppm"
    ppm_path.write_bytes(f"P6\n{W * 2} {H * 2}\n255\n".encode() + grid)
    out_sheet = ARTIFACT_DIR / "phoenix_v2_verification.png"
    subprocess.check_call(
        ["ffmpeg", "-v", "error", "-y", "-i", str(ppm_path), str(out_sheet)]
    )
    print(f"Rendered 4-panel verification sheet -> {out_sheet}")


def main():
    if not MAX_PATH.exists() or not DDS_PATH.exists():
        print(f"ERROR: Missing extracted source files in {SRC_DIR}", file=sys.stderr)
        sys.exit(1)

    verts, faces, tverts, tfaces = load_max_mesh(MAX_PATH)
    cverts, cfaces, cuvs, ctfaces = align_mesh_canonical(verts, faces, tverts, tfaces)
    body_mesh = subdivide_curved_mesh(cverts, cfaces, cuvs, ctfaces)
    textures = build_pbr_textures(DDS_PATH, WORK_DIR)
    eyes_mesh, crest_mesh, wing_mesh, tail_mesh = build_anatomical_enhancements()
    bones = build_skeleton()
    animations = build_animations(bones)
    export_glb(
        OUT_GLB,
        body_mesh,
        eyes_mesh,
        crest_mesh,
        wing_mesh,
        tail_mesh,
        textures,
        bones,
        animations,
    )
    render_v2_previews(body_mesh, eyes_mesh, crest_mesh, wing_mesh, tail_mesh, WORK_DIR)


if __name__ == "__main__":
    main()
