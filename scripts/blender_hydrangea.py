"""《乡筑》绣球花丛：三球紫阳花 + 叶丛 → hydrangea.glb（参考照片三的墙角绣球）"""
import bpy, math, os, random

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
random.seed(7)

def mat(name, color, rough=0.7):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    return m

M_LEAF = mat('mat_hleaf', (0.055, 0.14, 0.045), 0.75)
M_STEM = mat('mat_hstem', (0.30, 0.36, 0.18), 0.85)
# 花色：蓝紫×2 + 粉 ×1（参考照片的紫阳花色）
M_F1 = mat('mat_hblue1', (0.40, 0.50, 0.95), 0.55)
M_F2 = mat('mat_hblue2', (0.58, 0.62, 0.98), 0.55)
M_F3 = mat('mat_hpink', (0.95, 0.58, 0.72), 0.55)

root = bpy.data.objects.new('Hydrangea', None)
scn.collection.objects.link(root)

def sphere_clump(name, center, radius, flower_mat, n=26, petal=0.045):
    """一个绣球花球：n 个小花瓣球聚成团"""
    for i in range(n):
        a = random.uniform(0, math.pi * 2)
        b = random.uniform(-1, 1)
        r = radius * random.uniform(0.35, 0.95)
        x = center[0] + math.cos(a) * r * math.sqrt(1 - b * b)
        y = center[2] + math.sin(a) * r * math.sqrt(1 - b * b)
        z = center[1] + b * r
        bpy.ops.mesh.primitive_uv_sphere_add(radius=petal * random.uniform(0.7, 1.2), segments=10, ring_count=8, location=(x, y, z))
        o = bpy.context.active_object
        o.name = f'{name}_petal'
        o.data.materials.append(flower_mat)
        o.parent = root

# 茎 + 叶丛 + 三大花球（整体高约 0.9m，宽 0.7m）
cx, cz = 0, 0
# 底部叶丛（叶球若干）
for i in range(12):
    a = random.uniform(0, math.pi * 2)
    r = random.uniform(0.1, 0.3)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=random.uniform(0.05, 0.085), segments=10, ring_count=8,
        location=(cx + math.cos(a) * r, random.uniform(-0.1, 0.1), 0.14 + random.uniform(0, 0.16)))
    lf = bpy.context.active_object
    lf.name = 'LeafBall'
    lf.scale = (1, 1, 0.7)
    lf.data.materials.append(M_LEAF)
    lf.parent = root
# 三根花茎
for i, (dx, dz, fm) in enumerate([(-0.18, 0.05, M_F1), (0.16, -0.04, M_F2), (0.0, 0.1, M_F3)]):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.015, depth=0.72, location=(cx + dx * 0.5, 0, 0.58))
    st = bpy.context.active_object
    st.name = f'Stem_{i}'
    st.rotation_euler = (dz * 0.5, dx * 0.5, 0)
    st.data.materials.append(M_STEM)
    st.parent = root
    sphere_clump(f'Flower_{i}', (cx + dx * 1.15, 0, 1.0 + i * 0.06), 0.19, fm, 55, 0.05)

out = os.path.join(os.path.dirname(__file__), '..', 'public', 'models', 'hydrangea')
os.makedirs(out, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'hydrangea.glb'), export_format='GLB')
print('EXPORTED hydrangea.glb')
