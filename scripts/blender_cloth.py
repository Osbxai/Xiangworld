"""
《乡筑》布料资产：骨骼动画窗帘 + 布料模拟被褥（可重复执行）
产出:
  public/models/curtain_anim/curtain_anim.glb   骨骼风摆动画窗帘
  public/models/duvet/duvet.glb                 布料模拟烤制的被褥
"""
import bpy, math, os
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.unit_settings.system = 'METRIC'

def mat(name, color, rough=0.9):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    return m

M_FAB = mat('mat_fabric', (0.94, 0.91, 0.84), 0.95)
M_DUVET = mat('mat_duvet', (0.95, 0.93, 0.88), 0.97)

# ========== 1. 骨骼动画窗帘 ==========
W, H = 1.4, 2.4
bpy.ops.mesh.primitive_grid_add(x_subdivisions=20, y_subdivisions=48, size=1, location=(0, 0, 0))
cur = bpy.context.active_object
cur.name = 'Curtain'
cur.scale = (W, 0.05, H)
bpy.ops.object.transform_apply(scale=True)
me = cur.data
# 静态褶皱：竖向正弦，顶部固定
for v in me.vertices:
    t = (-v.co.z) / H
    v.co.y += math.sin(v.co.x * 16) * 0.05 * t + math.sin(v.co.x * 6 + 1.0) * 0.03 * t ** 1.5
me.update()
cur.data.materials.append(M_FAB)
bpy.ops.object.shade_smooth()
sol = cur.modifiers.new('Solidify', 'SOLIDIFY')
sol.thickness = 0.006

# 骨架：5 节骨骼沿高度
bpy.ops.object.armature_add(location=(0, 0, 0))
arm = bpy.context.active_object
arm.name = 'Curtain_Arm'
bpy.ops.object.mode_set(mode='EDIT')
for eb in list(arm.data.edit_bones):
    arm.data.edit_bones.remove(eb)
N = 5
seg = H / N
prev_tail = 0.0
for i in range(N):
    eb = arm.data.edit_bones.new(f'Bone_{i}')
    eb.head = (0, 0, -i * seg)
    eb.tail = (0, 0, -(i + 1) * seg)
# 蒙皮
mod = cur.modifiers.new('Arm', 'ARMATURE')
mod.object = arm
cur.parent = arm
# 顶点组：按高度分权重（顶部全归 Bone_0）
for i in range(N):
    vg = cur.vertex_groups.new(name=f'Bone_{i}')
    z_min, z_max = -(i + 1) * seg, -i * seg
    for v in me.vertices:
        t = (-v.co.z) / H * N  # 0 顶 → N 底
        w = max(0.0, 1 - abs(t - (i + 0.5)))
        if w > 0:
            vg.add([v.index], w, 'REPLACE')

# 关键帧：每节骨骼小幅摆动（相位递增、摆幅向下递增）
fps = 24
scn.frame_start, scn.frame_end = 1, 96
for i, bone in enumerate(arm.pose.bones):
    amp = math.radians(2.5) * (i + 1) / N
    for f in range(1, 97):
        ph = f / 24 * math.pi * 2
        bone.rotation_euler.x = math.sin(ph + i * 0.7) * amp
        bone.rotation_euler.y = math.cos(ph * 0.8 + i * 0.5) * amp * 0.6
        bone.keyframe_insert('rotation_euler', frame=f)
# 帘子立在 Z 轴（顶在上），挂到 2.78m 窗楣由引擎摆放
cur.location = (0, 0, H)

# ========== 2. 布料模拟被褥 ==========
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -6, 0))
dv = bpy.context.active_object
dv.name = 'Duvet'
dv.scale = (1.7, 1.3, 1)
bpy.ops.object.transform_apply(scale=True)
bpy.ops.object.modifier_add(type='SUBSURF')
dv.modifiers['Subdivision'].levels = 2
dv.modifiers['Subdivision'].render_levels = 2
dv.data.materials.append(M_DUVET)
cl = dv.modifiers.new('Cloth', 'CLOTH')
cl.settings.quality = 6
cl.settings.mass = 0.4
cl.collision_settings.collision_quality = 4
# 碰撞体：床垫
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -5.6, -0.18))
matt = bpy.context.active_object
matt.name = 'Mattress_Collider'
matt.scale = (1.5, 1.3, 0.3)
bpy.ops.object.transform_apply(scale=True)
matt.display_type = 'WIRE'
cm = matt.modifiers.new('Collision', 'COLLISION')
scn.frame_set(1)
for f in range(1, 41):
    scn.frame_set(f)
scn.frame_set(40)
bpy.context.view_layer.objects.active = dv
bpy.ops.object.modifier_apply(modifier='Cloth')
bpy.data.objects.remove(matt, do_unlink=True)
# 烤制后把被褥放平（顶点已带褶皱）
dv.location = (0, 0, 0)
bpy.ops.object.shade_smooth()

# ========== 导出 ==========
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'models')
os.makedirs(os.path.join(out, 'curtain_anim'), exist_ok=True)
os.makedirs(os.path.join(out, 'duvet'), exist_ok=True)

bpy.ops.object.select_all(action='DESELECT')
for n in ('Curtain', 'Curtain_Arm'):
    scn.objects[n].select_set(True)
bpy.context.view_layer.objects.active = scn.objects['Curtain_Arm']
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'curtain_anim', 'curtain_anim.glb'),
                          export_format='GLB', use_selection=True)

bpy.ops.object.select_all(action='DESELECT')
scn.objects['Duvet'].select_set(True)
bpy.context.view_layer.objects.active = scn.objects['Duvet']
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'duvet', 'duvet.glb'),
                          export_format='GLB', use_selection=True)
print('EXPORTED curtain_anim + duvet')
