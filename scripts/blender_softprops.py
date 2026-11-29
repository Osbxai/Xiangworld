"""《乡筑》布料小件：枕头 ×2 形态 + 沙发搭毯（Cloth Sim 烤制）→ GLB"""
import bpy, math, os

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

def mat(name, color, rough=0.95):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    return m

M_WHITE = mat('mat_pillow', (0.93, 0.90, 0.84), 0.97)
M_TERRA = mat('mat_blanket', (0.62, 0.38, 0.28), 0.97)

def cloth_drop(name, cloth_size, cloth_loc, collider_size, collider_loc, frames, material):
    bpy.ops.mesh.primitive_plane_add(size=1, location=cloth_loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = (cloth_size[0], cloth_size[1], 1)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.modifier_add(type='SUBSURF')
    o.modifiers['Subdivision'].levels = 2
    o.data.materials.append(material)
    cl = o.modifiers.new('Cloth', 'CLOTH')
    cl.settings.quality = 6
    bpy.ops.mesh.primitive_cube_add(size=1, location=collider_loc)
    col = bpy.context.active_object
    col.name = name + '_Col'
    col.scale = collider_size
    bpy.ops.object.transform_apply(scale=True)
    col.display_type = 'WIRE'
    col.modifiers.new('Collision', 'COLLISION')
    scn.frame_set(1)
    for f in range(1, frames + 1):
        scn.frame_set(f)
    scn.frame_set(frames)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='Cloth')
    bpy.data.objects.remove(col, do_unlink=True)
    bpy.ops.object.shade_smooth()
    return o

# 枕头 1：白布落在软枕芯上（圆角盒近似）
p1 = cloth_drop('Pillow_1', (0.75, 0.55), (0, -5, 0.35), (0.55, 0.36, 0.14), (0, -5, 0.12), 40, M_WHITE)
p1.scale = (0.9, 0.9, 0.8)

# 枕头 2：色布
p2 = cloth_drop('Pillow_2', (0.6, 0.5), (2.0, -5, 0.32), (0.42, 0.32, 0.12), (2.0, -5, 0.11), 40, mat('mat_pillow2', (0.58, 0.66, 0.52), 0.97))
p2.scale = (0.85, 0.85, 0.75)

# 沙发搭毯：布落在扶手盒上
bl = cloth_drop('Blanket', (0.5, 0.9), (4.0, -5, 0.55), (0.2, 0.8, 0.3), (4.0, -5, 0.32), 50, M_TERRA)

# 导出
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'models')
for target in ('pillow', 'blanket'):
    os.makedirs(os.path.join(out, target), exist_ok=True)
bpy.ops.object.select_all(action='DESELECT')
scn.objects['Pillow_1'].select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'pillow', 'pillow.glb'), export_format='GLB', use_selection=True)
bpy.ops.object.select_all(action='DESELECT')
for n in ('Pillow_2', 'Blanket'):
    scn.objects[n].select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'blanket', 'blanket.glb'), export_format='GLB', use_selection=True)
print('EXPORTED pillow + blanket')
