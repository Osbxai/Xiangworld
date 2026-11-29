"""厨房资产基准渲染（EEVEE），用于与游戏实机对照"""
import bpy, os, math
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(os.path.dirname(__file__), '..', 'public', 'models', 'kitchen_set', 'kitchen_set.glb'))
scn = bpy.context.scene
scn.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
scn.render.resolution_x, scn.render.resolution_y = 1280, 720
# 阳光
bpy.ops.object.light_add(type='SUN', location=(2, 1.6, 3))
sun = bpy.context.active_object
sun.data.energy = 4
sun.rotation_euler = (math.radians(68), 0, math.radians(-60))
sun.data.color = (1.0, 0.93, 0.82)
# 环境光
w = scn.world or bpy.data.worlds.new('W')
scn.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.78, 0.72, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 0.8
# 相机（模拟游戏内第一人称眼位）
bpy.ops.object.camera_add(location=(1.1, 1.35, 1.62))
cam = bpy.context.active_object
scn.camera = cam
from mathutils import Vector
d = Vector((-0.62, 0, 0.78)) - cam.location
cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
scn.render.filepath = '/tmp/kitchen_blender_reference.png'
bpy.ops.render.render(write_still=True)
print('RENDER DONE')
