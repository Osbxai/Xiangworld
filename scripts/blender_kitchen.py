"""
《乡筑》厨房资产 Blender 建模脚本（可重复执行）
产出: public/models/kitchen_set/kitchen_set.glb
建模规范: 米制单位、真实尺寸、关键棱倒角、按名称命名便于引擎侧材质映射。
材质约定: mat_wood / mat_wood_dark / mat_ceramic / mat_brass / mat_fabric / mat_counter
引擎侧会用扫描 PBR 材质按名称覆盖这些材质。
"""
import bpy, math, os
from mathutils import Vector

# ---------- 清场 ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.unit_settings.system = 'METRIC'

def mat(name, color, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return m

M_WOOD   = mat('mat_wood',       (0.55, 0.38, 0.24), 0.55)
M_WOODD  = mat('mat_wood_dark',  (0.28, 0.19, 0.12), 0.6)
M_CERAM  = mat('mat_ceramic',    (0.93, 0.91, 0.86), 0.18)
M_BRASS  = mat('mat_brass',      (0.72, 0.55, 0.32), 0.32, 0.9)
M_FABRIC = mat('mat_fabric',     (0.95, 0.93, 0.88), 0.95)
M_COUNT  = mat('mat_counter',    (0.72, 0.55, 0.36), 0.5)

def bevel(obj, width=0.006, segments=2, angle=50):
    m = obj.modifiers.new('Bevel', 'BEVEL')
    m.width = width
    m.segments = segments
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(angle)
    m.harden_normals = False

def box(name, size, loc, material, bevel_w=0.005):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0], size[1], size[2])
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material)
    if bevel_w > 0:
        bevel(o, bevel_w)
    return o

# ---------- 1. 橱柜柜体（2.4m 台面宽） ----------
CX, CZ = 0, 0          # 柜体中心
body = box('Cabinet_Body', (2.4, 0.58, 0.72), (CX, 0, 0.42), M_WOOD, 0.004)
# 踢脚（内缩）
plinth = box('Cabinet_Plinth', (2.36, 0.46, 0.1), (CX, 0.04, 0.05), M_WOODD, 0.003)
# 台面（外沿 2cm，倒角明显）
top = box('Cabinet_Top', (2.5, 0.66, 0.045), (CX, 0.01, 0.815), M_COUNT, 0.01)

# ---------- 2. 柜门 ×3（门板 + 内嵌板 + 圆形把手） ----------
door_w, door_h = 0.74, 0.66
for i, dx in enumerate((-0.81, 0.0, 0.81)):
    door = box(f'Cabinet_Door_{i}', (door_w, 0.02, door_h), (dx, 0.305, 0.42), M_WOOD, 0.006)
    # 内嵌凹板（薄 box 内缩）
    panel = box(f'Cabinet_DoorPanel_{i}', (door_w - 0.14, 0.008, door_h - 0.14), (dx, 0.318, 0.42), M_WOOD, 0.004)
    # 把手（小圆头柱，微斜）
    bpy.ops.mesh.primitive_cylinder_add(radius=0.014, depth=0.05, location=(dx + door_w/2 - 0.09, 0.35, 0.62))
    knob = bpy.context.active_object
    knob.name = f'Cabinet_Knob_{i}'
    knob.rotation_euler = (math.radians(90), 0, 0)
    knob.data.materials.append(M_BRASS)
    bevel(knob, 0.003)

# ---------- 3. 陶瓷水槽（嵌入台面的方盆，内腔布尔） ----------
SX, SZ = -0.62, 0  # 水槽位于台面左段（靠窗）
# 台面开孔：布尔
cutter = box('Temp_Cutter', (0.56, 0.42, 0.2), (SX, 0.01, 0.82), None, 0)
cutter.data.materials.clear()
mod = top.modifiers.new('Bool', 'BOOLEAN')
mod.operation = 'DIFFERENCE'
mod.object = cutter
bpy.context.view_layer.objects.active = top
bpy.ops.object.modifier_apply(modifier='Bool')
bpy.data.objects.remove(cutter, do_unlink=True)
# 盆体：外壳 + 内腔
sink = box('Sink_Basin', (0.62, 0.48, 0.24), (SX, 0, 0.76), M_CERAM, 0.015)
inner = box('Sink_Cavity', (0.5, 0.36, 0.2), (SX, 0, 0.78), None, 0.01)
inner.data.materials.clear()
b1 = sink.modifiers.new('Bool', 'BOOLEAN')
b1.operation = 'DIFFERENCE'
b1.object = inner
bpy.context.view_layer.objects.active = sink
bpy.ops.object.modifier_apply(modifier='Bool')
bpy.data.objects.remove(inner, do_unlink=True)
# 排水口（小圆环）
bpy.ops.mesh.primitive_cylinder_add(radius=0.025, depth=0.01, location=(SX, 0, 0.88))
drain = bpy.context.active_object
drain.name = 'Sink_Drain'
drain.data.materials.append(M_BRASS)

# ---------- 4. 黄铜水龙头（立柱 + 弯管 + 出水嘴） ----------
FX, FZ = SX + 0.36, -0.18
bpy.ops.mesh.primitive_cylinder_add(radius=0.02, depth=0.3, location=(FX, FZ, 1.0))
pillar = bpy.context.active_object
pillar.name = 'Faucet_Pillar'
pillar.data.materials.append(M_BRASS)
bevel(pillar, 0.004)
# 弯管：圆弧曲线 + 圆管化
curve = bpy.data.curves.new('Faucet_Curve', 'CURVE')
curve.dimensions = '3D'
sp = curve.splines.new('BEZIER')
sp.bezier_points.add(2)
pts = [(FX, FZ, 1.15), (FX, FZ - 0.02, 1.27), (FX - 0.16, FZ - 0.02, 1.27), (FX - 0.22, FZ - 0.02, 1.2)]
for i, bp in enumerate(sp.bezier_points):
    bp.co = Vector(pts[i])
    bp.handle_left_type = bp.handle_right_type = 'AUTO'
curve.bevel_depth = 0.017
curve.bevel_resolution = 6
faucet = bpy.data.objects.new('Faucet_Spout', curve)
scn.collection.objects.link(faucet)
faucet.data.materials.append(M_BRASS)
# 出水嘴
bpy.ops.mesh.primitive_cylinder_add(radius=0.014, depth=0.06, location=(FX - 0.22, FZ - 0.02, 1.17))
spout = bpy.context.active_object
spout.name = 'Faucet_Nozzle'
spout.rotation_euler = (0, math.radians(90), 0)
spout.data.materials.append(M_BRASS)
# 把手（十字双柄）
for ry in (0, math.radians(90)):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.008, depth=0.1, location=(FX, FZ, 1.18))
    h = bpy.context.active_object
    h.name = 'Faucet_Handle'
    h.rotation_euler = (math.radians(90), ry, 0)
    h.data.materials.append(M_BRASS)

# ---------- 5. 开放搁架 + 托架 ----------
for sy, w in ((1.45, 1.7), (1.85, 1.5)):
    sh = box(f'Shelf_{sy}', (w, 0.24, 0.032), (0.9, 0, sy), M_WOOD, 0.005)
    for bx in (0.9 - w/2 + 0.12, 0.9 + w/2 - 0.12):
        br = box(f'Shelf_Bracket_{sy}_{bx}', (0.03, 0.2, 0.1), (bx, 0.09, sy - 0.06), M_WOODD, 0.004)
        br.rotation_euler = (math.radians(-15), 0, 0)

# ---------- 6. 棉麻窗帘（细分平面 + 正弦褶皱位移，越往下摆幅越大） ----------
bpy.ops.mesh.primitive_grid_add(x_subdivisions=48, y_subdivisions=48, size=1, location=(0, 0, 0))
cur = bpy.context.active_object
cur.name = 'Curtain_Cloth'
cur.scale = (1.5, 0.9, 2.5)
bpy.ops.object.transform_apply(scale=True)
# 顶点位移：竖直褶皱（x 方向正弦），顶部固定底部摆幅大
me = cur.data
for v in me.vertices:
    t = (-v.co.z) / 2.5            # 0 顶 → 1 底
    fold = math.sin(v.co.x * 18) * 0.045 * t
    sway = math.sin(v.co.x * 7 + 1.2) * 0.05 * (t ** 1.6)
    v.co.y += fold + sway
    v.co.z -= fold * 0.12
    v.co.x += math.sin(v.co.z * 5) * 0.01 * t
me.update()
cur.data.materials.append(M_FABRIC)
bpy.ops.object.shade_smooth()
# 实体化给厚度
sol = cur.modifiers.new('Solidify', 'SOLIDIFY')
sol.thickness = 0.008
cur.location = (2.8, 3.82, 1.52)  # 引擎侧窗帘杆位置（顶点从顶端展开）

# ---------- 7. 小道具：玻璃调料瓶 ×2、茶杯、木砧板 ----------
bpy.ops.mesh.primitive_cylinder_add(radius=0.035, depth=0.16, location=(0.35, 0.05, 0.93))
b1o = bpy.context.active_object
b1o.name = 'Bottle_1'
b1o.data.materials.append(M_CERAM)
bevel(b1o, 0.008)
bpy.ops.mesh.primitive_cylinder_add(radius=0.03, depth=0.12, location=(0.5, 0.02, 0.9))
b2o = bpy.context.active_object
b2o.name = 'Bottle_2'
b2o.data.materials.append(M_CERAM)
bpy.ops.mesh.primitive_cylinder_add(radius=0.04, depth=0.07, location=(-0.15, 0.08, 0.9))
cup = bpy.context.active_object
cup.name = 'Cup_1'
cup.data.materials.append(M_CERAM)
board = box('Cutting_Board', (0.34, 0.02, 0.24), (-1.7, 0.12, 0.92), M_WOOD, 0.008)
board.rotation_euler = (math.radians(-70), 0, math.radians(8))

# ---------- 导出 GLB（分三件：柜体组 / 搁架 / 窗帘，便于引擎分别摆放） ----------
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'models', 'kitchen_set')
os.makedirs(out, exist_ok=True)

def export_subset(names, filepath):
    # 仅选中子集导出
    bpy.ops.object.select_all(action='DESELECT')
    for n in names:
        if n in scn.objects:
            scn.objects[n].select_set(True)
    bpy.context.view_layer.objects.active = scn.objects[names[0]]
    bpy.ops.export_scene.gltf(filepath=filepath, export_format='GLB', use_selection=True)
    print('EXPORTED', filepath, len(names), 'objects')

cab = [n for n in scn.objects.keys() if n.startswith(('Cabinet', 'Sink', 'Faucet', 'Bottle', 'Cup', 'Cutting', 'Cabinet_Top'))]
export_subset(cab, os.path.join(out, 'kitchen_set.glb'))
export_subset([n for n in scn.objects.keys() if n.startswith('Shelf')], os.path.join(out, 'shelf_set.glb'))
export_subset(['Curtain_Cloth'], os.path.join(out, 'curtain_fold.glb'))
