"""《乡筑》爬藤模块：藤蔓茎（贝塞尔）+ 常春藤叶串 + 白玫瑰 → ivy.glb
单元高 2.6m。引擎侧贴墙摆放（叶面朝外）。"""
import bpy, math, os, random
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
random.seed(11)

def mat(name, color, rough=0.8):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    return m

M_STEM = mat('mat_ivy_stem', (0.30, 0.24, 0.14), 0.8)
M_LEAF1 = mat('mat_ivy_leaf1', (0.16, 0.34, 0.10), 0.65)
M_LEAF2 = mat('mat_ivy_leaf2', (0.24, 0.42, 0.12), 0.65)
M_LEAF3 = mat('mat_ivy_leaf3', (0.40, 0.46, 0.16), 0.65)
M_ROSE = mat('mat_ivy_rose', (0.94, 0.90, 0.82), 0.6)
LEAF_MATS = [M_LEAF1, M_LEAF2, M_LEAF3]

root = bpy.data.objects.new('Ivy', None)
scn.collection.objects.link(root)

def make_leaf(name, loc, rot_z, tilt, size, mi):
    """常春藤叶：菱形轮廓 6 点 + 尖头，微弯，双面"""
    mesh = bpy.data.meshes.new(name)
    s = size
    pts = [(0, 0, 0), (s * 0.5, s * 0.28, 0), (s * 0.44, s * 0.6, 0),
           (0, s, 0), (-s * 0.44, s * 0.6, 0), (-s * 0.5, s * 0.28, 0)]
    vs = []
    for (px, py, pz) in pts:
        # 叶面绕自身 x 轴倾斜（贴墙后叶尖外翘）
        zz = py * math.sin(tilt)
        yy = py * math.cos(tilt)
        vs.append((loc[0] + px, loc[1] + yy, loc[2] + zz))
    me = bpy.data.meshes.new(name + '_m')
    me.from_pydata(vs, [], [(0, 1, 2, 3, 4, 5)])
    me.update()
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(LEAF_MATS[mi])
    scn.collection.objects.link(o)
    o.parent = root
    return o

def vine(name, x0, height, meander, leaves, seed_shift):
    """一条藤：沿墙（XZ 平面，法线 Y）蜿蜒向上的茎 + 交替叶"""
    rnd = random.Random(int(seed_shift * 1000))
    sp = bpy.data.curves.new(name + '_c', 'CURVE')
    sp.dimensions = '3D'
    spl = sp.splines.new('BEZIER')
    n_pt = 6
    spl.bezier_points.add(n_pt - 1)
    for i, bp in enumerate(spl.bezier_points):
        t = i / (n_pt - 1)
        bp.co = Vector((x0 + math.sin(t * 5 + seed_shift) * meander,
                        0, t * height))
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    sp.bevel_depth = 0.012
    sp.bevel_resolution = 4
    ob = bpy.data.objects.new(name + '_stem', sp)
    ob.data.materials.append(M_STEM)
    scn.collection.objects.link(ob)
    ob.parent = root
    # 叶子沿茎交替分布
    for i in range(leaves):
        t = (i + 0.5) / leaves
        z = t * height
        xx = x0 + math.sin(t * 5 + seed_shift) * meander + rnd.uniform(-0.07, 0.07)
        yy = rnd.uniform(-0.04, 0.03)  # 叶面贴墙微翘
        sz = rnd.uniform(0.05, 0.095)
        mi = rnd.randint(0, 2)
        tilt = rnd.uniform(0.35, 0.9)  # 更贴墙
        leaf_loc = (xx + rnd.uniform(-0.05, 0.05), yy, z + rnd.uniform(-0.07, 0.07))
        make_leaf(f'{name}_leaf_{i}', leaf_loc, 0, tilt, sz, mi)

# 两株主藤（靠得近可并排摆出茂密感）
vine('Ivy_A', x0=-0.18, height=2.55, meander=0.14, leaves=64, seed_shift=0.3)
vine('Ivy_B', x0=0.14, height=2.3, meander=0.12, leaves=56, seed_shift=1.1)
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'models', 'ivy')
os.makedirs(out, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'ivy.glb'), export_format='GLB')
print('EXPORTED ivy.glb')
