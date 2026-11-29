import bpy
import bmesh
import math
import random
import os

ROOT = "/Users/jiayi/Documents/ZCODE/cottage-villa-backup-round2"
OUT_GLB = os.path.join(ROOT, "public/models/lush_grass_clump/lush_grass_clump.glb")
OUT_TEX_DIR = os.path.join(ROOT, "public/assets/tex")
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(OUT_TEX_DIR, exist_ok=True)

# 1. 生成对标用户图三 (3000x2000.jpg) 的 512x512 鲜活翠绿草坪无缝贴图 + 法线贴图
def generate_lush_lawn_textures():
    size = 512
    img_diff = bpy.data.images.new("lush_lawn_diff", width=size, height=size, alpha=False)
    img_nor = bpy.data.images.new("lush_lawn_nor", width=size, height=size, alpha=False)

    rng = random.Random(20261129)
    diff_px = [0.0] * (size * size * 4)
    nor_px = [0.0] * (size * size * 4)

    # 先铺鲜活深翡翠草底（对标 3000x2000.jpg 的浓郁鲜绿，杜绝枯黄/发灰）
    for y in range(size):
        for x in range(size):
            idx = (y * size + x) * 4
            # 周期性自然浅绿/深绿草坪柔和起伏（保证四边无缝平铺）
            nx = (x / size) * math.tau
            ny = (y / size) * math.tau
            patch = (
                math.sin(nx * 2.0 + ny * 1.0) * 0.25 +
                math.cos(nx * 1.0 - ny * 2.0 + 1.2) * 0.25 +
                math.sin(nx * 3.0 + ny * 3.0 + 0.5) * 0.15
            )
            jitter = (rng.random() - 0.5) * 0.08
            t = max(0.0, min(1.0, 0.5 + patch + jitter))
            # 深翡翠 #1d590a -> 鲜草绿 #439b14 -> 阳光嫩绿 #72be22
            r = 0.11 + t * 0.22
            g = 0.34 + t * 0.34
            b = 0.03 + t * 0.07
            diff_px[idx] = r
            diff_px[idx + 1] = g
            diff_px[idx + 2] = b
            diff_px[idx + 3] = 1.0

            nor_px[idx] = 0.5 + (rng.random() - 0.5) * 0.16
            nor_px[idx + 1] = 0.5 + (rng.random() - 0.5) * 0.16
            nor_px[idx + 2] = 0.96
            nor_px[idx + 3] = 1.0

    # 叠加 18,000 根细密实拍风格交叉青草丝（复刻 3000x2000.jpg 的密实草坪肌理）
    blade_cols = [
        (0.10, 0.33, 0.03),
        (0.16, 0.45, 0.05),
        (0.24, 0.56, 0.07),
        (0.35, 0.66, 0.09),
        (0.48, 0.72, 0.12),
    ]
    for _ in range(18000):
        x0 = rng.random() * size
        y0 = rng.random() * size
        ang = rng.random() * math.tau
        length = 5 + rng.random() * 11
        col = blade_cols[int(rng.random() * len(blade_cols))]
        steps = int(length)
        dx = math.cos(ang)
        dy = math.sin(ang)
        for s in range(steps):
            px = int(x0 + dx * s) % size
            py = int(y0 + dy * s) % size
            idx = (py * size + px) * 4
            k = 0.55 + 0.45 * (s / max(1, steps))
            diff_px[idx] = diff_px[idx] * 0.45 + col[0] * k * 0.55
            diff_px[idx + 1] = diff_px[idx + 1] * 0.45 + col[1] * k * 0.55
            diff_px[idx + 2] = diff_px[idx + 2] * 0.45 + col[2] * k * 0.55
            nor_px[idx] = 0.5 + dx * 0.28
            nor_px[idx + 1] = 0.5 + dy * 0.28
            nor_px[idx + 2] = 0.92

    img_diff.pixels[:] = diff_px
    img_diff.filepath_raw = os.path.join(OUT_TEX_DIR, "lush_lawn_diff.jpg")
    img_diff.file_format = 'JPEG'
    img_diff.save()

    img_nor.pixels[:] = nor_px
    img_nor.filepath_raw = os.path.join(OUT_TEX_DIR, "lush_lawn_nor.jpg")
    img_nor.file_format = 'JPEG'
    img_nor.save()
    print("Saved lush_lawn_diff.jpg & lush_lawn_nor.jpg")

# 2. 在 Blender 中精细建模低面数、高丰盈度 3D 写实青草丛并导出 GLB
def build_lush_grass_clump():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rng = random.Random(20261130)

    mesh = bpy.data.meshes.new("LushGrassClumpMesh")
    obj = bpy.data.objects.new("LushGrassClump", mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    color_layer = bm.loops.layers.color.new("Col")
    uv_layer = bm.loops.layers.uv.new("UVMap")

    # 30 根高低错落、自然微弯的立体草叶（~150 面/簇，远近皆丰盈且帧率极高）
    blade_count = 30
    segs = 3
    for i in range(blade_count):
        ang = (i / blade_count) * math.tau + (rng.random() - 0.5) * 0.35
        rad = math.sqrt(rng.random()) * 0.28
        bx = math.cos(ang) * rad
        bz = math.sin(ang) * rad
        yaw = rng.random() * math.tau
        h = 0.16 + rng.random() * 0.22
        w0 = 0.022 + rng.random() * 0.012
        arch = 0.06 + rng.random() * 0.11
        shade = 0.88 + rng.random() * 0.24

        cos_y = math.cos(yaw)
        sin_y = math.sin(yaw)

        def to_world(lx, ly, lz):
            wx = bx + lx * cos_y - lz * sin_y
            wz = bz + lx * sin_y + lz * cos_y
            # Blender Z-up -> glTF exporter converts Z-up to Y-up automatically
            return (wx, wz, ly)

        rings = []
        for s in range(segs):
            t = s / segs
            y = h * (t - 0.12 * t * t * t)
            z = arch * t * t
            hw = w0 * (1.0 - t * 0.78)
            vL = bm.verts.new(to_world(-hw, y, z))
            vR = bm.verts.new(to_world(hw, y, z))
            rings.append((vL, vR, t))
        vTip = bm.verts.new(to_world(0.0, h * 0.88, arch))

        def blade_col(t):
            # 对标 3000x2000.jpg 的浓郁鲜绿渐变（线性 RGB，确保导入 Three.js 饱满不发白）
            r = (0.045 + 0.18 * (t ** 1.3)) * shade
            g = (0.16 + 0.42 * (t ** 1.1)) * shade
            b = (0.012 + 0.035 * t) * shade
            return (min(1.0, r), min(1.0, g), min(1.0, b), 1.0)

        for s in range(segs - 1):
            vL0, vR0, t0 = rings[s]
            vL1, vR1, t1 = rings[s + 1]
            face = bm.faces.new((vL0, vR0, vR1, vL1))
            face.smooth = True
            cols = [blade_col(t0), blade_col(t0), blade_col(t1), blade_col(t1)]
            uvs = [(0.0, t0), (1.0, t0), (1.0, t1), (0.0, t1)]
            for loop, c, uv in zip(face.loops, cols, uvs):
                loop[color_layer] = c
                loop[uv_layer].uv = uv

        vL_last, vR_last, t_last = rings[-1]
        tip_face = bm.faces.new((vL_last, vR_last, vTip))
        tip_face.smooth = True
        for loop, c, uv in zip(
            tip_face.loops,
            [blade_col(t_last), blade_col(t_last), blade_col(1.0)],
            [(0.0, t_last), (1.0, t_last), (0.5, 1.0)],
        ):
            loop[color_layer] = c
            loop[uv_layer].uv = uv

    bm.to_mesh(mesh)
    bm.free()

    mat = bpy.data.materials.new("LushGrassMat")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.85
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.12
    obj.data.materials.append(mat)

    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format='GLB',
        export_materials='EXPORT',
        export_attributes=True,
    )
    print("Exported Blender GLB:", OUT_GLB)

generate_lush_lawn_textures()
build_lush_grass_clump()
