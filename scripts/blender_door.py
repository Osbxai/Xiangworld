"""《乡筑》门模块：0.98×2.08 门扇（凹槽门板×2 + 黄铜把手），原点在铰链边 → GLB
引擎侧按洞口缩放 (sz=宽/0.98, sy=高/2.1)，挂在 pivot 上做开合动画。"""
import bpy, math, os

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

def mat(name, color, rough=0.55, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m

M_WOOD = mat('mat_door_wood', (0.52, 0.36, 0.22), 0.5)
M_WOODD = mat('mat_door_trim', (0.34, 0.23, 0.14), 0.55)
M_BRASS = mat('mat_knob', (0.72, 0.55, 0.32), 0.3, 0.9)

def bevel(obj, w=0.004):
    m = obj.modifiers.new('Bevel', 'BEVEL')
    m.width = w
    m.segments = 2
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(50)

def box(name, size, loc, material, bw=0.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material)
    bevel(o, bw)
    return o

W, H, T = 0.98, 2.08, 0.045
root = bpy.data.objects.new('Door_Module', None)
scn.collection.objects.link(root)

# 门扇基板（原点在铰链：门体沿 +Z 展开，厚沿 X）
door = box('Door_Slab', (T, H, W), (T/2, H/2, W/2), M_WOOD, 0.006)
door.parent = root
# 上小下大两块凹槽门板
p1 = box('Door_Panel_Top', (0.012, 0.62, W - 0.2), (T + 0.004, H - 0.42, W/2), M_WOODD, 0.005)
p1.parent = root
p2 = box('Door_Panel_Bottom', (0.012, 0.86, W - 0.16), (T + 0.004, 0.55, W/2), M_WOODD, 0.005)
p2.parent = root
# 边框饰条（四周一圈，微凸）
for sz, zc in ((H - 0.3, H/2 + 0.02), (H - 0.3, H/2 - 0.02)):
    pass
trim_l = box('Door_Trim_L', (T + 0.006, H - 0.24, 0.06), (T/2 + 0.002, H/2, 0.045), M_WOODD, 0.004)
trim_l.parent = root
trim_r = box('Door_Trim_R', (T + 0.006, H - 0.24, 0.06), (T/2 + 0.002, H/2, W - 0.045), M_WOODD, 0.004)
trim_r.parent = root
# 黄铜把手（球形 + 颈柱），位于门中部靠开启边
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.032, location=(T + 0.045, 1.12, W - 0.16))
knob = bpy.context.active_object
knob.name = 'Door_Knob'
knob.data.materials.append(M_BRASS)
knob.parent = root
bpy.ops.mesh.primitive_cylinder_add(radius=0.012, depth=0.06, location=(T + 0.02, 1.12, W - 0.16))
neck = bpy.context.active_object
neck.name = 'Door_Knob_Neck'
neck.rotation_euler = (0, math.radians(90), 0)
neck.data.materials.append(M_BRASS)
neck.parent = root

out = os.path.join(os.path.dirname(__file__), '..', 'public', 'models', 'door_module')
os.makedirs(out, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'door_module.glb'), export_format='GLB')
print('EXPORTED door_module.glb')
