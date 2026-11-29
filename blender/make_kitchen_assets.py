"""
《乡筑》Blender 厨房资产生产脚本
真实尺寸（米）：橱柜组 3.4m 长、台面高 0.86、深 0.62。
产出 3 个 GLB：
  kitchen_counter.glb  橱柜组（柜体+柜门+把手+台面+陶瓷水槽+黄铜水龙头）
  kitchen_shelf.glb    开放搁架（木板+托架+餐盘+碗罐）
  kitchen_window.glb   木框多格窗 1.2×1.25（含窗台）
运行：blender --background --python make_kitchen_assets.py
"""
import bpy, bmesh, math, os
from mathutils import Vector

OUT = "/Users/jiayi/Documents/ZCODE/cottage-villa/public/models"
os.makedirs(f"{OUT}/kitchen_counter", exist_ok=True)
os.makedirs(f"{OUT}/kitchen_shelf", exist_ok=True)
os.makedirs(f"{OUT}/kitchen_window", exist_ok=True)

# ---------- 清场 ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------- 材质 ----------
def mat(name, color, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return m

M_WOOD_LIGHT = mat("wood_light", (0.55, 0.42, 0.28), 0.55)      # 褪色橡木台面
M_WOOD_MID   = mat("wood_mid",   (0.42, 0.31, 0.20), 0.6)       # 中色旧木
M_WOOD_DARK  = mat("wood_dark",  (0.25, 0.18, 0.12), 0.65)      # 深胡桃
M_CREAM      = mat("cream",      (0.85, 0.82, 0.74), 0.45)      # 奶油漆柜门
M_CERAMIC    = mat("ceramic",    (0.92, 0.91, 0.88), 0.12)       # 陶瓷釉面
M_BRASS      = mat("brass",      (0.72, 0.55, 0.30), 0.28, 1.0)  # 黄铜五金
M_IRON       = mat("iron",       (0.18, 0.17, 0.16), 0.4, 1.0)   # 铁件
M_GLASS      = mat("glass",      (0.85, 0.90, 0.88), 0.05)       # 玻璃
M_GLASS.blend_method = 'BLEND'
M_GLASS.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.18

def bevel(obj, width=0.004, segments=2):
    mod = obj.modifiers.new("bevel", 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier="bevel")

def box(name, sx, sy, sz, x, y, z, material, bevel_w=0.004):
    """中心位于 (x,y,z)、尺寸 (sx,sy,sz) 的倒角盒。"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material)
    if bevel_w > 0:
        bevel(o, bevel_w)
    return o

def cyl(name, r, depth, x, y, z, material, rot=(0, 0, 0), verts=24):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=verts, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.rotation_euler = rot
    o.data.materials.append(material)
    return o

# ============================================================
# A. 橱柜组 3.4m（局部原点：台面前沿中心，Y 向前为房间内侧）
# ============================================================
def build_counter():
    L, D, H = 3.4, 0.62, 0.86
    objs = []
    # 地脚盒（ recessed 踢脚）
    objs.append(box("plinth", L - 0.06, D - 0.09, 0.10, 0, -0.02, 0.05, M_WOOD_DARK, 0.003))
    # 柜体
    objs.append(box("carcase", L, D, H - 0.10 - 0.04, 0, 0, 0.10 + (H - 0.14) / 2, M_WOOD_MID, 0.004))
    # 台面（木板，微出檐）
    top = box("countertop", L + 0.03, D + 0.04, 0.04, 0, 0.01, H - 0.02, M_WOOD_LIGHT, 0.006)
    objs.append(top)
    # 三扇柜门（带框线与把手）
    door_w = (L - 0.08) / 3 - 0.02
    for i in range(3):
        dx = -L / 2 + 0.04 + door_w / 2 + i * (door_w + 0.02)
        # 门板
        d = box(f"door{i}", door_w, 0.02, H - 0.20, dx, D / 2 + 0.01, 0.10 + (H - 0.14) / 2, M_CREAM, 0.005)
        objs.append(d)
        # 门板内嵌线（浅凹框）
        inset = box(f"door_inset{i}", door_w - 0.10, 0.008, H - 0.30, dx, D / 2 + 0.025, 0.10 + (H - 0.14) / 2, M_CREAM, 0.003)
        objs.append(inset)
        # 黄铜圆把手（横置圆环）
        bpy.ops.mesh.primitive_torus_add(major_radius=0.035, minor_radius=0.008,
                                         location=(dx + door_w / 2 - 0.09, D / 2 + 0.045, 0.12 + H - 0.20))
        knob = bpy.context.active_object
        knob.name = f"knob{i}"
        knob.rotation_euler = (math.pi / 2, 0, 0)
        knob.data.materials.append(M_BRASS)
        bevel(knob, 0.002)
        objs.append(knob)
        # 铰链铁件
        for hy in (-1, 1):
            h = box(f"hinge{i}{hy}", 0.02, 0.012, 0.07, dx - door_w / 2 * hy + 0.02 * hy, D / 2 + 0.005, 0.35 + (hy > 0) * (H - 0.5), M_IRON, 0.002)
            objs.append(h)
    # ---- 陶瓷 farmhouse 水槽（居中，台面开洞）----
    sx, sy, sz = 0.56, 0.50, 0.20
    sink_x, sink_z = 0, H - 0.02
    # 外壳
    outer = box("sink_outer", sx, sy, sz, sink_x, 0.02, sink_z - sz / 2 + 0.01, M_CERAMIC, 0.01)
    objs.append(outer)
    # 内腔（boolean 挖空）
    bpy.ops.mesh.primitive_cube_add(size=1, location=(sink_x, 0.02, sink_z - 0.05))
    cavity = bpy.context.active_object
    cavity.name = "cavity"
    cavity.scale = (sx - 0.09, sy - 0.09, 0.30)
    bpy.ops.object.transform_apply(scale=True)
    mod = outer.modifiers.new("cut", 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.object = cavity
    bpy.context.view_layer.objects.active = outer
    bpy.ops.object.modifier_apply(modifier="cut")
    bpy.data.objects.remove(cavity)
    # 沿口（略高于台面）
    rim = box("sink_rim", sx + 0.06, sy + 0.06, 0.03, sink_x, 0.02, sink_z + 0.005, M_CERAMIC, 0.008)
    objs.append(rim)
    # ---- 黄铜水龙头（弯管 + 出水嘴 + 双把手）----
    fx, fz = sink_x, H + 0.30
    base = cyl("faucet_base", 0.028, 0.05, fx, -0.18, H - 0.02, M_BRASS, verts=20)
    objs.append(base)
    column = cyl("faucet_col", 0.02, 0.30, fx, -0.18, H + 0.13, M_BRASS, verts=20)
    objs.append(column)
    # 弯管：三段圆柱搭出弧形出水臂
    arm1 = cyl("faucet_arm", 0.016, 0.14, fx, -0.18, H + 0.28, M_BRASS, rot=(0, math.radians(90), 0), verts=18)
    objs.append(arm1)
    spout = cyl("faucet_spout", 0.014, 0.12, fx, -0.11, H + 0.33, M_BRASS, verts=18)
    objs.append(spout)
    tip = cyl("faucet_tip", 0.02, 0.05, fx, -0.06, H + 0.31, M_BRASS, verts=18)
    objs.append(tip)
    for sgn in (-1, 1):
        lever = cyl(f"lever{sgn}", 0.012, 0.09, fx + sgn * 0.06, -0.18, H + 0.16, M_BRASS, rot=(0, math.radians(90), 0), verts=14)
        objs.append(lever)
    # 台面小件：皂液瓶 + 木托盘
    objs.append(cyl("soap", 0.032, 0.16, sink_x - 0.42, 0.05, H + 0.08, mat("amber", (0.55, 0.32, 0.12), 0.25), verts=16))
    pump = cyl("soap_pump", 0.012, 0.05, sink_x - 0.42, 0.05, H + 0.18, M_BRASS, verts=12)
    objs.append(pump)
    tray = box("tray", 0.34, 0.16, 0.02, sink_x - 0.42, 0.05, H + 0.01, M_WOOD_LIGHT, 0.005)
    objs.append(tray)

    # 合并导出
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    return objs

# ============================================================
# B. 开放搁架 1.7m（托架木板 + 餐盘碗罐）
# ============================================================
def build_shelf():
    objs = []
    L = 1.7
    # 两层木板
    for li, y in enumerate((0, 0.42)):
        plank = box(f"plank{li}", L, 0.24, 0.035, 0, 0, y, M_WOOD_MID, 0.005)
        objs.append(plank)
        # 三角托架 ×3
        for bx in (-L / 2 + 0.1, 0, L / 2 - 0.1):
            b = box(f"bracket{li}{bx}", 0.03, 0.18, 0.14, bx, -0.10, y - 0.08, M_WOOD_DARK, 0.004)
            objs.append(b)
    # 上层：立盘 ×4、碗 ×1、罐 ×2
    for i in range(4):
        p = cyl(f"plate{i}", 0.10, 0.012, -0.62 + i * 0.09, 0.02, 0.14, M_CERAMIC, rot=(0, math.radians(82), 0), verts=28)
        objs.append(p)
    bowl = cyl("shelf_bowl", 0.09, 0.06, -0.2, 0, 0.06, M_CERAMIC, verts=28)
    objs.append(bowl)
    for i, (dx, h) in enumerate([(0.25, 0.22), (0.4, 0.16)]):
        jar = cyl(f"jar{i}", 0.055, h, dx, 0, y_shelf_mid(h), M_CERAMIC, verts=20)
        objs.append(jar)
        lid = cyl(f"jarlid{i}", 0.05, 0.02, dx, 0, y_shelf_mid(h) + h / 2 + 0.01, M_WOOD_DARK, verts=16)
        objs.append(lid)
    # 下层：藤篮（圆柱+环纹近似）与叠杯
    basket = cyl("basket", 0.14, 0.22, -0.45, 0, 0.11, mat("wicker", (0.62, 0.48, 0.30), 0.8), verts=20)
    objs.append(basket)
    for ring_y in (0.05, 0.11, 0.17):
        ring = cyl(f"bringe{ring_y}", 0.145, 0.02, -0.45, 0, ring_y, M_WOOD_DARK, verts=20)
        objs.append(ring)
    for i in range(3):
        cup = cyl(f"cup{i}", 0.038, 0.07, 0.15 + i * 0.09, 0, 0.035, M_CERAMIC, verts=16)
        objs.append(cup)
    return objs

def y_shelf_mid(h):
    return 0.02

# ============================================================
# C. 木框多格窗 1.2 宽 × 1.25 高（含窗台与玻璃）——演示单元
# ============================================================
def build_window():
    objs = []
    W, H, D = 1.2, 1.25, 0.10
    fr = 0.055
    # 外框四条（带倒角）
    objs.append(box("wf_top", W, D, fr, 0, 0, H / 2 - fr / 2, M_WOOD_MID, 0.005))
    objs.append(box("wf_bot", W, D, fr, 0, 0, -H / 2 + fr / 2, M_WOOD_MID, 0.005))
    objs.append(box("wf_l", fr, D, H - 2 * fr, -W / 2 + fr / 2, 0, 0, M_WOOD_MID, 0.005))
    objs.append(box("wf_r", fr, D, H - 2 * fr, W / 2 - fr / 2, 0, 0, M_WOOD_MID, 0.005))
    # 中竖梃
    objs.append(box("wf_mid_v", 0.05, D - 0.02, H - 2 * fr, 0, 0, 0, M_WOOD_MID, 0.004))
    # 中横棂
    objs.append(box("wf_mid_h", W - 2 * fr, D - 0.02, 0.05, 0, 0, 0, M_WOOD_MID, 0.004))
    # 四分格玻璃（略薄，透明材质）
    for gx in (-1, 1):
        for gy in (-1, 1):
            g = box(f"glass{gx}{gy}", W / 2 - fr - 0.02, 0.006, H / 2 - fr - 0.02,
                    gx * (W / 4), 0, gy * (H / 4), M_GLASS, 0)
            objs.append(g)
    # 窗台石
    objs.append(box("sill", W + 0.16, D + 0.16, 0.055, 0, 0.02, -H / 2 - 0.028, mat("sill_stone", (0.62, 0.60, 0.56), 0.7), 0.006))
    # 把手（右侧中竖梃上）
    h = cyl("handle", 0.012, 0.1, W / 2 - fr - 0.05, -0.06, 0, M_IRON, rot=(math.radians(90), 0, 0), verts=14)
    objs.append(h)
    return objs

# ---------- 执行导出 ----------
def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB',
                              use_selection=True, export_apply=True,
                              export_yup=True)
    print("exported", path, len(objs), "objects")

counter = build_counter()
export(counter, f"{OUT}/kitchen_counter/kitchen_counter.glb")

# 清场重建下一组
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
shelf = build_shelf()
export(shelf, f"{OUT}/kitchen_shelf/kitchen_shelf.glb")

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
window = build_window()
export(window, f"{OUT}/kitchen_window/kitchen_window.glb")

print("ALL DONE")
