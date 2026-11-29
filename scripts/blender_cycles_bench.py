"""厨房 Cycles 基准渲染：房间壳 + kitchen_set + 窗框 + 窗帘 + 阳光穿窗
对照 docs/acceptance/ 的游戏实机截图。输出 /tmp/kitchen_cycles_bench.png"""
import bpy, math, os

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.engine = 'CYCLES'
scn.cycles.samples = 96
scn.cycles.use_denoising = True
scn.render.resolution_x, scn.render.resolution_y = 1280, 720
scn.view_settings.view_transform = 'Filmic'

def mat(name, tex=None, color=(0.9, 0.9, 0.9), rough=0.7, normal=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(tex)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if normal:
            n = nt.nodes.new('ShaderNodeTexImage')
            n.image = bpy.data.images.load(normal)
            n.image.colorspace_settings.name = 'Non-Color'
            nm = nt.nodes.new('ShaderNodeNormalMap')
            nm.inputs['Strength'].default_value = 0.5
            nt.links.new(n.outputs['Color'], nm.inputs['Color'])
            nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    else:
        b.inputs["Base Color"].default_value = (*color, 1)
    return m

TEX = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'tex')
M_WALL = mat('wall', os.path.join(TEX, 'plaster007_Color.jpg'),
             normal=os.path.join(TEX, 'plaster007_NormalGL.jpg'), rough=0.85)
M_FLOOR = mat('floor', os.path.join(TEX, 'wood_floor_worn_Diffuse.jpg'),
              normal=os.path.join(TEX, 'wood_floor_worn_nor_gl.jpg'), rough=0.5)
M_CEIL = mat('ceil', color=(0.92, 0.90, 0.86), rough=0.9)

def plane(name, size, loc, rot, material):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0], size[1], 1)
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material)
    return o

# 房间壳：厨房 5m(X) × 4m(Z)，层高 2.8
plane('Floor', (5, 4), (0, 0, 0), (0, 0, 0), M_FLOOR)                       # 地板
plane('Ceil', (5, 4), (0, 0, 2.8), (math.pi, 0, 0), M_CEIL)                  # 天花
plane('Wall_N', (5, 2.8), (0, -2, 1.4), (math.pi / 2, 0, 0), M_WALL)         # 北墙
plane('Wall_W', (4, 2.8), (-2.5, 0, 1.4), (math.pi / 2, 0, math.radians(-90)), M_WALL)  # 西墙
# 东墙：带窗洞（1.2 宽 × 1.25 高，窗台 0.95）——用两块 + 上下补板拼
plane('Wall_E_S', (0.55, 2.8), (2.5, 0.6, 1.4), (math.pi / 2, 0, math.radians(-90)), M_WALL)
plane('Wall_E_N', (1.3, 2.8), (2.5, 1.55, 1.4), (math.pi / 2, 0, math.radians(-90)), M_WALL)
plane('Wall_E_Below', (1.2, 0.95), (2.5, 2.0, 0.475), (math.pi / 2, 0, math.radians(-90)), M_WALL)
plane('Wall_E_Above', (1.2, 0.6), (2.5, 2.0, 2.5), (math.pi / 2, 0, math.radians(-90)), M_WALL)

# 导入 Blender 资产
base = os.path.join(os.path.dirname(__file__), '..', 'public', 'models')
bpy.ops.import_scene.gltf(filepath=os.path.join(base, 'kitchen_set', 'kitchen_set.glb'))
ks = bpy.context.selected_objects[0]
# 沿东墙摆放：柜门朝西（室内），窗下对齐
ks.rotation_euler = (0, 0, math.radians(-90))
ks.location = (0, 0, 0)
bpy.context.view_layer.objects.active = ks
bpy.ops.object.transform_apply(location=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(base, 'window_frame', 'window_frame.glb'))
wf = bpy.context.selected_objects[0]
# 基准渲染删除玻璃片（Cycles 下 alpha 设置从简）
for o in list(bpy.data.objects):
    if 'Glass' in o.name or 'glass' in (o.data.materials[0].name if o.type == 'MESH' and o.data.materials else ''):
        bpy.data.objects.remove(o, do_unlink=True)
wf.rotation_euler = (math.radians(90), 0, math.radians(90))
wf.location = (2.5, 1.9, 1.575)
bpy.ops.import_scene.gltf(filepath=os.path.join(base, 'curtain_fold', 'curtain_fold.glb'))
cf = bpy.context.selected_objects[0]
cf.rotation_euler = (0, 0, math.radians(90))
cf.location = (2.5, 1.75, 2.78)
cf.scale = (1, 1, 1)

# 阳光：从东南上方穿过东窗
bpy.ops.object.light_add(type='SUN', location=(4, 1, 3))
sun = bpy.context.active_object
sun.data.energy = 4
sun.data.angle = math.radians(1.5)
d = Vector((-0.9, 0.35, -0.5)).normalized() if False else None
sun.rotation_euler = (math.radians(65), 0, math.radians(-115))
sun.data.color = (1.0, 0.93, 0.82)

# 天空环境
w = scn.world or bpy.data.worlds.new('W')
scn.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.62, 0.72, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 1.2

# 相机（第一人称 1.62m，看向窗）
bpy.ops.object.camera_add(location=(-1.35, 3.05, 1.62))
cam = bpy.context.active_object
scn.camera = cam
from mathutils import Vector
d = Vector((1.8, 0.2, 1.1)) - cam.location
cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
cam.data.lens = 22

scn.render.filepath = '/tmp/kitchen_cycles_bench.png'
bpy.ops.render.render(write_still=True)
print('CYCLES DONE')
