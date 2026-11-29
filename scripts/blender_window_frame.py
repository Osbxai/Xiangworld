"""《乡筑》建筑模块：多格木框窗（单元 1.2m 宽 × 1.25m 高 × 0.2m 厚，含玻璃）→ GLB
引擎侧按洞口尺寸非均匀缩放 (sx=宽/1.2, sy=高/1.25)。"""
import bpy, math, os

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

def mat(name, color, rough=0.55):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    return m

M_WOOD = mat('mat_frame_wood', (0.45, 0.30, 0.18), 0.5)
M_GLASS = mat('mat_glass', (0.85, 0.92, 0.92), 0.08)
M_GLASS.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.25

def bevel(obj, w=0.005):
    m = obj.modifiers.new('Bevel', 'BEVEL')
    m.width = w
    m.segments = 2
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(50)

def bar(name, size, loc):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(M_WOOD)
    bevel(o, 0.004)
    return o

W, H, D = 1.2, 1.25, 0.2
fw = 0.07  # 框料宽

# 外框四条（沿墙平面：宽 X、高 Z→导出后 Y）
bar('Frame_Top', (W, D, fw), (0, 0, H/2 - fw/2))
bar('Frame_Bottom', (W, D, fw), (0, 0, -H/2 + fw/2))
bar('Frame_Left', (fw, D, H - fw*2), (-W/2 + fw/2, 0, 0))
bar('Frame_Right', (fw, D, H - fw*2), (W/2 - fw/2, 0, 0))
# 十字窗棂
bar('Mullion_V', (0.04, D*0.8, H - fw*2), (0, 0, 0))
bar('Mullion_H', (W - fw*2, D*0.8, 0.04), (0, 0, 0))
# 窗棂小方格（2×2 上半格再分）
bar('Mullion_V2', (0.03, D*0.7, (H - fw*2)/2), (-W/4, 0, H/4))
bar('Mullion_V3', (0.03, D*0.7, (H - fw*2)/2), (W/4, 0, H/4))

# 玻璃（整片，透明材质）
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
glass = bpy.context.active_object
glass.name = 'Glass_Pane'
glass.rotation_euler = (math.radians(90), 0, 0)
glass.scale = (W - fw*2, H - fw*2, 1)
bpy.ops.object.transform_apply(scale=True, rotation=True)
glass.data.materials.append(M_GLASS)

# 窗台（外凸石板）
sill = bar('Sill', (W + 0.16, D + 0.18, 0.05), (0, 0.06, -H/2 - 0.03))
sill.data.materials.clear()
sill.data.materials.append(mat('mat_sill_stone', (0.72, 0.70, 0.66), 0.7))

out = os.path.join(os.path.dirname(__file__), '..', 'public', 'models', 'window_frame')
os.makedirs(out, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'window_frame.glb'), export_format='GLB')
print('EXPORTED window_frame.glb')
