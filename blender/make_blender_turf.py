import bpy
import bmesh
import math
import random
import os

ROOT = "/Users/jiayi/Documents/ZCODE/cottage-villa-backup-round2"
OUT_GLB = os.path.join(ROOT, "public/models/blender_turf_patch/blender_turf_patch.glb")
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)

# 清理默认场景，仅保留全新 Mesh
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

mesh = bpy.data.meshes.new("BlenderVelvetTurfMesh")
obj = bpy.data.objects.new("BlenderVelvetTurf", mesh)
bpy.context.collection.objects.link(obj)

bm = bmesh.new()
col_layer = bm.loops.layers.color.new("Col")

rng = random.Random(20261130)

# 对标 IMG_5570.PNG（Blender 毛发粒子绒毯草地）：
# 1.4m × 1.4m 连续密织草毯块，内含 136 根极细柔软微弯草丝（每根 3 三角面 = 仅 408 面/块）
# 无缝重叠铺设后形成浓密如地毯般的毛发粒子级绒面草坪！
STRAND_COUNT = 136
PATCH_RADIUS = 0.72

for i in range(STRAND_COUNT):
    # 黄金角斐波那契螺旋分布 + 随机微扰，确保草毯均匀浓密绝不结块留白
    frac = (i + 0.5) / STRAND_COUNT
    rad = math.sqrt(frac) * PATCH_RADIUS
    theta = i * 2.399963229728653 + (rng.random() - 0.5) * 0.25
    bx = math.cos(theta) * rad
    by = math.sin(theta) * rad

    yaw = rng.random() * math.tau
    h = 0.14 + rng.random() * 0.16         # 14–30cm 柔和毛发草丝高度
    w0 = 0.014 + rng.random() * 0.008      # 极细柔软草丝（彻底告别宽片塑料草）
    bend = 0.045 + rng.random() * 0.085    # 自然微弯垂弧
    lean = (rng.random() - 0.5) * 0.04

    # 还原 IMG_5570.PNG 中的自然深翡翠与局部暖橄榄色变
    olive_mix = 1.0 if rng.random() < 0.22 else 0.0
    shade = 0.86 + rng.random() * 0.28

    cy = math.cos(yaw)
    sy = math.sin(yaw)

    def pt(lx, lz, ly):
        # Blender Z-up: X, Y 水平，Z 垂直向上
        wx = bx + lx * cy - lz * sy
        wy = by + lx * sy + lz * cy
        return (wx, wy, ly)

    def strand_col(t):
        # 深绒阴影草根 -> 鲜翠中段 -> 阳光嫩绿草尖（线性空间 RGB，确保 Three.js 浓郁饱满）
        r_base = 0.018 + (0.045 if olive_mix else 0.0)
        g_base = 0.085
        b_base = 0.004

        r_tip = (0.28 if olive_mix else 0.14)
        g_tip = (0.42 if olive_mix else 0.46)
        b_tip = 0.022

        k = t ** 1.25
        r = min(1.0, (r_base + (r_tip - r_base) * k) * shade)
        g = min(1.0, (g_base + (g_tip - g_base) * k) * shade)
        b = min(1.0, (b_base + (b_tip - b_base) * k) * shade)
        return (r, g, b, 1.0)

    # 2 段 3 面极细柔弯草丝
    v0L = bm.verts.new(pt(-w0, 0.0, 0.0))
    v0R = bm.verts.new(pt(w0, 0.0, 0.0))
    v1L = bm.verts.new(pt(-w0 * 0.56, bend * 0.38, h * 0.55))
    v1R = bm.verts.new(pt(w0 * 0.56, bend * 0.38, h * 0.55))
    vTip = bm.verts.new(pt(lean, bend, h * 0.96))

    f1 = bm.faces.new((v0L, v0R, v1R, v1L))
    f1.smooth = True
    c0 = strand_col(0.0)
    c1 = strand_col(0.55)
    c2 = strand_col(1.0)
    for loop, c in zip(f1.loops, (c0, c0, c1, c1)):
        loop[col_layer] = c

    f2 = bm.faces.new((v1L, v1R, vTip))
    f2.smooth = True
    for loop, c in zip(f2.loops, (c1, c1, c2)):
        loop[col_layer] = c

bm.to_mesh(mesh)
bm.free()

# 绑定 Principled BSDF 顶点色材质（哑光毛发草绒质感，低高光防泛白）
mat = bpy.data.materials.new("BlenderVelvetTurfMat")
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes.get("Principled BSDF")
vcol = nt.nodes.new("ShaderNodeVertexColor")
vcol.layer_name = "Col"
nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = 0.88
if "Specular IOR Level" in bsdf.inputs:
    bsdf.inputs["Specular IOR Level"].default_value = 0.12
obj.data.materials.append(mat)

bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
bpy.context.view_layer.objects.active = obj

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    use_selection=True,
    export_materials='EXPORT',
    export_attributes=True,
)
print("BLENDER_EXPORT_OK:", OUT_GLB, os.path.getsize(OUT_GLB), "bytes")
