import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AssetManager } from '../core/AssetManager';
import { shoreOffset, type Terrain } from './Terrain';

interface ScatterSpec {
  asset: string;
  count: number;
  rMin: number;
  rMax: number;
  scale: [number, number];
  clump?: number;
}

const SPECS: ScatterSpec[] = [
  { asset: 'shrub_01', count: 8, rMin: 13.5, rMax: 24, scale: [0.58, 0.88], clump: 0.7 },
  { asset: 'shrub_03', count: 8, rMin: 13.5, rMax: 24, scale: [0.55, 0.85], clump: 0.7 },
  { asset: 'jacaranda_tree', count: 10, rMin: 26, rMax: 92, scale: [0.85, 1.22] },
  { asset: 'island_tree_01', count: 16, rMin: 26, rMax: 100, scale: [0.82, 1.18] },
  { asset: 'island_tree_02', count: 20, rMin: 28, rMax: 120, scale: [0.85, 1.22] },
  { asset: 'tree_small_02', count: 16, rMin: 24, rMax: 92, scale: [0.8, 1.12] },
  { asset: 'shrub_02', count: 10, rMin: 24, rMax: 85, scale: [0.75, 1.15], clump: 0.5 },
];

/**
 * 写实繁茂森林树木 + 对标参考图的柔软细长风吹野草花海：
 * 1. 100% 真实高画质 GLB 植物树冠（绝无几何塑料球），增强自然翠绿透光层次，呈现欣欣向荣的森林质感。
 * 2. 5 段柔和垂弧细长草叶（每簇 5 根不同高度倾角，26,000 簇 = 13 万根丝滑野草单 DrawCall），
 *    呈现深橄榄根部 → 鼠尾草翠绿中段 → 阳光暖麦穗浅金叶尖的自然渐变与滚涌草浪。
 * 3. 同步摇曳的狗尾草穗（Foxtail Plumes）与点缀草间的野生小白雏菊花丛，还原电影级自然原野。
 * 4. 零穿墙草海剔除边距 + 下雪覆霜联动（uSnow）。
 */
export class Vegetation {
  private swaying: Array<{ obj: THREE.Object3D; phase: number; amp: number }> = [];
  private windMats: THREE.MeshStandardMaterial[] = [];
  windStrength = 0.42;
  snowAmount = 0;

  constructor(
    private scene: THREE.Scene,
    private terrain: Terrain,
    private assets: AssetManager,
  ) {}

  /** 增强真实 GLB 植物叶片贴图的鲜活生机与阳光透光感 */
  private freshenRealTree(obj: THREE.Object3D, castShadow = false) {
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.material) return;
      m.castShadow = castShadow;
      m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const next = mats.map((mat) => {
        const std = mat as THREE.MeshStandardMaterial;
        const name = (std.name + ' ' + m.name).toLowerCase();
        const isBark = name.includes('bark') || name.includes('trunk') || name.includes('branch') || name.includes('wood');
        if (isBark || !std.color) {
          const b = std.clone();
          if (b.color) b.color.multiply(new THREE.Color(1.12, 1.08, 1.02));
          return b;
        }
        const c = std.clone();
        c.color.setRGB(
          Math.min(1, c.color.r * 1.02 + 0.08),
          Math.min(1, c.color.g * 1.5 + 0.17),
          Math.min(1, c.color.b * 0.82 + 0.04),
        );
        c.emissive = new THREE.Color(0x1b3b10);
        c.emissiveIntensity = 0.24;
        c.roughness = 0.66;
        c.alphaTest = Math.min(c.alphaTest || 0.35, 0.3);
        return c;
      });
      m.material = Array.isArray(m.material) ? next : next[0];
    });
  }

  private placeLushRealTree(asset: string, x: number, z: number, ry: number, sc: number, castShadow = false, doubleLush = false) {
    const inst = this.assets.instance(asset);
    if (!inst) return;
    this.freshenRealTree(inst, castShadow);
    const y = this.terrain.groundAt(x, z) - 0.06;
    inst.position.set(x, y, z);
    inst.rotation.y = ry;
    inst.scale.setScalar(sc);
    this.scene.add(inst);
    this.swaying.push({ obj: inst, phase: x * 0.17 + z * 0.23, amp: 0.0038 });

    if (doubleLush) {
      const twin = this.assets.instance(asset);
      if (twin) {
        this.freshenRealTree(twin, false);
        twin.position.set(x + 0.35, y + 0.18, z - 0.28);
        twin.rotation.y = ry + 1.85;
        twin.scale.setScalar(sc * 0.88);
        this.scene.add(twin);
        this.swaying.push({ obj: twin, phase: x * 0.17 + z * 0.23 + 0.4, amp: 0.0042 });
      }
    }
  }

  build() {
    const rng = mulberry(20241115);
    for (const spec of SPECS) {
      for (let i = 0; i < spec.count; i++) {
        const a = rng() * Math.PI * 2;
        const r = spec.rMin + rng() * (spec.rMax - spec.rMin);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const s = spec.scale[0] + rng() * (spec.scale[1] - spec.scale[0]);

        const inHouseOrPatio = Math.abs(x) < 10.5 && z > -8.5 && z < 12.2;
        const onPathOrPlaza =
          (Math.abs(x + 1.2) < 3.8 && z > 10.0 && z < 28) ||
          Math.hypot(x, z - 25) < 9.8 ||
          Math.abs(z - 25) < 4.8 ||
          z > 32.0;
        const nearTownOrPark =
          Math.hypot(x + 22, z - 14) < 9.0 ||
          Math.hypot(x - 23, z - 13) < 9.0 ||
          Math.hypot(x + 20, z + 18) < 9.5 ||
          Math.hypot(x - 22, z + 16) < 9.5 ||
          Math.hypot(x + 22, z - 31.5) < 9.5 ||
          (x > 10 && z > 20);
        if (inHouseOrPatio || onPathOrPlaza || nearTownOrPark) continue;

        if (spec.asset.includes('tree')) {
          this.placeLushRealTree(spec.asset, x, z, rng() * Math.PI * 2, s, false, false);
        } else {
          const inst = this.assets.instance(spec.asset);
          if (!inst) continue;
          this.freshenRealTree(inst, false);
          inst.position.set(x, this.terrain.groundAt(x, z) - 0.05, z);
          inst.rotation.y = rng() * Math.PI * 2;
          inst.scale.setScalar(s);
          this.scene.add(inst);
        }
      }
    }

    this.placeLushRealTree('jacaranda_tree', -12.0, 9.8, 0.85, 1.15, true, true);

    const backdropTrees: Array<[string, number, number, number, number, boolean]> = [
      ['island_tree_02', -7, -20, 0.6, 1.22, true],
      ['island_tree_01', 0, -21, 1.7, 1.18, true],
      ['jacaranda_tree', 8, -19, 0.9, 1.15, true],
      ['tree_small_02', -28, -4, 0.5, 1.08, false],
      ['island_tree_02', -30, 4, 1.2, 1.18, false],
      ['island_tree_01', 28, 2, 0.8, 1.15, false],
      ['tree_small_02', -15, -10, 0.4, 1.0, false],
      ['tree_small_02', 15, -9, 1.5, 1.0, false],
    ];
    for (const [name, x, z, ry, sc, dbl] of backdropTrees) {
      this.placeLushRealTree(name, x, z, ry, sc, false, dbl);
    }

    const gardenTrees: Array<[string, number, number, number, number, boolean]> = [
      ['jacaranda_tree', 13.0, 9.2, 0.4, 0.96, true],
      ['island_tree_01', 11.8, 4.8, 1.2, 0.94, true],
      ['island_tree_02', 13.8, 0.8, 1.4, 0.92, false],
      ['tree_small_02', 11.8, -3.2, 0.8, 0.94, false],
      ['jacaranda_tree', 14.2, -8.8, 1.0, 0.9, false],
      ['island_tree_01', -12.8, -9.5, 0.7, 0.95, true],
      ['island_tree_02', 1.5, -13.2, 0.2, 0.96, true],
    ];
    for (const [name, x, z, ry, sc, dbl] of gardenTrees) {
      this.placeLushRealTree(name, x, z, ry, sc, false, dbl);
    }

    const gardenShrubs: Array<[string, number, number, number, number]> = [
      ['shrub_02', 9.6, 2.4, 0.4, 0.94],
      ['shrub_01', 10.2, 0.6, 1.2, 0.92],
      ['shrub_03', 9.8, -3.0, 0.9, 0.92],
      ['fern_02', 9.4, 3.5, 0.7, 0.98],
      ['fern_02', 9.4, -1.8, 1.4, 0.95],
    ];
    for (const [name, x, z, ry, sc] of gardenShrubs) {
      const inst = this.assets.instance(name);
      if (!inst) continue;
      this.freshenRealTree(inst, false);
      inst.position.set(x, this.terrain.groundAt(x, z) - 0.05, z);
      inst.rotation.y = ry;
      inst.scale.setScalar(sc);
      this.scene.add(inst);
    }

    this.buildSoftWildMeadow(rng);
    this.buildWallVines(rng);
  }

  private isExcludedMeadowPoint(x: number, z: number): boolean {
    if (Math.abs(x) < 8.55 && z > -6.45 && z < 6.25) return true;
    if (Math.abs(x) < 6.85 && z >= 5.15 && z < 10.85) return true;
    if (Math.abs(x + 1.2 - Math.sin((z - 10.2) * 0.18) * 1.15) < 1.9 && z >= 10.2 && z < 21.5) return true;
    if (Math.hypot(x, z - 25) < 7.65 || Math.abs(z - 25) < 2.65) return true;
    if (z > 33.0 + shoreOffset(x)) return true;
    if (
      (Math.abs(x + 22) < 6.3 && Math.abs(z - 14) < 5.6) ||
      (Math.abs(x - 23) < 6.3 && Math.abs(z - 13) < 5.6) ||
      (Math.abs(x + 20) < 6.7 && Math.abs(z + 18) < 6.1) ||
      (Math.abs(x - 22) < 6.7 && Math.abs(z + 16) < 5.9) ||
      (Math.abs(x + 22) < 7.3 && Math.abs(z - 31.5) < 5.9) ||
      (Math.abs(x + 36.5) < 6.8 && Math.abs(z - 15.8) < 5.6) ||
      (Math.abs(x - 36.5) < 7.2 && Math.abs(z - 15.5) < 5.8) ||
      (Math.abs(x + 35.5) < 6.8 && Math.abs(z - 32.0) < 5.8) ||
      Math.hypot(x - 28.5, z - 31.5) < 5.9 ||
      Math.hypot(x - 17.5, z - 32.8) < 5.3
    ) return true;
    return false;
  }

  /** 对标后三张草地参考图：柔和垂弧 5 段细长野草 + 随风起伏狗尾草穗 + 野生小白雏菊花丛 */
  private buildSoftWildMeadow(rng: () => number) {
    // 5 段柔和弧线草叶（极细长、中上段自然垂弧，风吹过时如丝绸麦浪般伏倒）
    const archingBlade = (ox: number, oz: number, h: number, w: number, arch: number, yaw: number) => {
      const g = new THREE.BufferGeometry();
      const segs = 5;
      const positions: number[] = [];
      const normals: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const y = h * (t - 0.12 * t * t * t); // 顶部自然略微低垂
        const z = arch * t * t;               // 柔和抛物线弯弧
        const halfW = w * (1.0 - Math.pow(t, 1.35));
        if (i < segs) {
          positions.push(-halfW, y, z, halfW, y, z);
          normals.push(-0.12, 0.96, 0.22, 0.12, 0.96, 0.22);
          uvs.push(0, t, 1, t);
        } else {
          positions.push(0, y, z);
          normals.push(0, 0.98, 0.18);
          uvs.push(0.5, 1.0);
        }
      }
      for (let i = 0; i < segs - 1; i++) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
      const last = (segs - 1) * 2;
      indices.push(last, last + 1, last + 2);

      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.rotateY(yaw);
      g.translate(ox, 0, oz);
      return g;
    };

    // 每簇 5 根高低错落的柔软野草，形成自然交织的原野草毯
    const tuftGeo = mergeGeometries([
      archingBlade(0.0, 0.0, 0.56, 0.024, 0.24, 0.1),
      archingBlade(0.055, -0.04, 0.48, 0.022, 0.21, 1.35),
      archingBlade(-0.06, 0.035, 0.62, 0.021, 0.28, 2.55),
      archingBlade(0.03, 0.06, 0.44, 0.020, 0.18, 3.85),
      archingBlade(-0.045, -0.05, 0.52, 0.022, 0.24, 5.12),
    ])!;

    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.25,
      side: THREE.DoubleSide,
    });
    this.windMats.push(bladeMat);

    bladeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uWind = { value: 0.42 };
      shader.uniforms.uSnow = { value: 0.0 };
      bladeMat.userData.shader = shader;
      shader.vertexShader =
        `uniform float uTime;
         uniform float uWind;
         varying float vHeightT;
         varying float vWave;
         varying float vPatch;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vHeightT = uv.y;
           vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           vPatch = sin(wp.x * 0.14 + wp.z * 0.11) * 0.5 + 0.5;
           float speed = 1.2 + uWind * 2.3;
           float w1 = sin(uTime * speed - wp.x * 0.15 - wp.z * 0.11);
           float w2 = sin(uTime * (speed * 0.52) - wp.x * 0.06 + wp.z * 0.085);
           float w3 = cos(uTime * (speed * 1.9) + wp.x * 0.32 - wp.z * 0.28) * 0.18;
           float wave = w1 * 0.55 + w2 * 0.35 + w3;
           vWave = wave;

           float bend = uv.y * uv.y;
           float push = (0.09 + (0.26 + wave * 0.32) * uWind) * bend;
           vec3 worldOffset = vec3(push * 0.84, -abs(push) * 0.34, push * 0.54);
           mat3 invRot = transpose(mat3(instanceMatrix));
           transformed += invRot * worldOffset;`,
        );
      shader.fragmentShader =
        `uniform float uSnow;
         varying float vHeightT;
         varying float vWave;
         varying float vPatch;\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           // 真实摄影级野草色阶：彻底杜绝发白过曝，呈现深荫根部 -> 丰盈森林绿 -> 柔和橄榄叶尖
           vec3 rootCol = vec3(0.045, 0.105, 0.032);
           vec3 midCol  = mix(vec3(0.11, 0.23, 0.065), vec3(0.15, 0.28, 0.082), vPatch);
           vec3 upCol   = mix(vec3(0.20, 0.35, 0.105), vec3(0.26, 0.40, 0.125), vPatch);
           vec3 tipCol  = vec3(0.34, 0.46, 0.16);
           vec3 grad = vHeightT < 0.38
             ? mix(rootCol, midCol, vHeightT / 0.38)
             : (vHeightT < 0.78
               ? mix(midCol, upCol, (vHeightT - 0.38) / 0.40)
               : mix(upCol, tipCol, (vHeightT - 0.78) / 0.22));
           float sheen = smoothstep(0.0, 0.85, vWave) * smoothstep(0.35, 1.0, vHeightT);
           grad = mix(grad, vec3(0.42, 0.52, 0.19), sheen * 0.26);

           vec3 snowCol = mix(vec3(0.62, 0.70, 0.74), vec3(0.90, 0.93, 0.96), smoothstep(0.15, 0.85, vHeightT));
           grad = mix(grad, snowCol, uSnow * 0.88);
           diffuseColor.rgb *= grad;`,
        );
    };

    const tuftCount = 30000;
    const blades = new THREE.InstancedMesh(tuftGeo, bladeMat, tuftCount);
    blades.castShadow = false;
    blades.receiveShadow = true;

    // 野生狗尾草穗 / 麦穗（高出草面随风轻拂）
    const plumeGeo = (() => {
      const stem = new THREE.CylinderGeometry(0.0035, 0.0055, 0.68, 4, 3);
      stem.translate(0, 0.34, 0);
      const head = new THREE.ConeGeometry(0.022, 0.16, 6);
      head.translate(0.03, 0.70, 0.04);
      head.rotateZ(-0.24);
      return mergeGeometries([stem, head])!;
    })();
    const plumeMat = new THREE.MeshStandardMaterial({ color: 0xa69b6c, roughness: 0.92, envMapIntensity: 0.25 });
    this.windMats.push(plumeMat);
    plumeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uWind = { value: 0.42 };
      shader.uniforms.uSnow = { value: 0.0 };
      plumeMat.userData.shader = shader;
      shader.vertexShader =
        `uniform float uTime; uniform float uWind;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           float t = clamp(position.y / 0.82, 0.0, 1.0);
           float speed = 1.2 + uWind * 2.3;
           float wave = sin(uTime * speed - wp.x * 0.15 - wp.z * 0.11) * 0.65 + sin(uTime * speed * 0.5 - wp.x * 0.06 + wp.z * 0.08) * 0.35;
           float push = (0.10 + (0.28 + wave * 0.34) * uWind) * t * t;
           vec3 worldOffset = vec3(push * 0.84, -abs(push) * 0.30, push * 0.54);
           transformed += transpose(mat3(instanceMatrix)) * worldOffset;`,
        );
    };
    const plumeCount = 2400;
    const plumes = new THREE.InstancedMesh(plumeGeo, plumeMat, plumeCount);
    plumes.castShadow = false;
    plumes.receiveShadow = true;

    // 野生小白雏菊花丛（还原草地参考图中的清雅白花点缀）
    const daisyGeo = (() => {
      const parts: THREE.BufferGeometry[] = [];
      const offsets: Array<[number, number, number]> = [[0, 0.38, 0], [0.10, 0.33, 0.07], [-0.08, 0.36, -0.06]];
      for (const [ox, oy, oz] of offsets) {
        const fl = new THREE.CircleGeometry(0.032, 7);
        fl.rotateX(-Math.PI / 2 + (ox * 1.4));
        fl.translate(ox, oy, oz);
        parts.push(fl);
      }
      return mergeGeometries(parts)!;
    })();
    const daisyMat = new THREE.MeshStandardMaterial({
      color: 0xe6e2d4,
      roughness: 0.88,
      envMapIntensity: 0.25,
      side: THREE.DoubleSide,
    });
    this.windMats.push(daisyMat);
    daisyMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uWind = { value: 0.42 };
      shader.uniforms.uSnow = { value: 0.0 };
      daisyMat.userData.shader = shader;
      shader.vertexShader =
        `uniform float uTime; uniform float uWind;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           float speed = 1.25 + uWind * 2.4;
           float wave = sin(uTime * speed - wp.x * 0.15 - wp.z * 0.11);
           float push = (0.06 + (0.16 + wave * 0.22) * uWind);
           transformed += transpose(mat3(instanceMatrix)) * vec3(push * 0.84, -abs(push) * 0.18, push * 0.54);`,
        );
    };
    const daisyCount = 1500;
    const daisies = new THREE.InstancedMesh(daisyGeo, daisyMat, daisyCount);
    daisies.castShadow = false;
    daisies.receiveShadow = true;

    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const col = new THREE.Color();

    let bi = 0, pi = 0, di = 0;
    for (let i = 0; i < tuftCount * 2.2 && bi < tuftCount; i++) {
      const u = rng();
      const r = 8.2 + Math.pow(u, 1.05) * 33;
      const a = rng() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;

      if (this.isExcludedMeadowPoint(x, z)) continue;

      const y = this.terrain.groundAt(x, z);
      const edgeFade = 1.0 - THREE.MathUtils.smoothstep(r, 27, 41);
      if (edgeFade < 0.08) continue;

      e.set(0, rng() * Math.PI * 2, 0);
      q.setFromEuler(e);
      const sBase = (0.92 + rng() * 0.68) * (0.58 + 0.42 * edgeFade);
      pos.set(x, y - 0.02, z);
      scl.set(sBase, sBase * (0.78 + rng() * 0.52), sBase);
      m4.compose(pos, q, scl);
      blades.setMatrixAt(bi, m4);

      col.setHSL(0.26 + (rng() - 0.5) * 0.05, 0.10, 0.94 + (rng() - 0.5) * 0.12);
      blades.setColorAt(bi, col);
      bi++;

      // 约 10% 草丛点缀柔和摇曳的麦穗/狗尾草穗
      if (pi < plumeCount && rng() < 0.105) {
        const ps = (0.8 + rng() * 0.55) * (0.65 + 0.35 * edgeFade);
        scl.set(ps, ps, ps);
        m4.compose(pos, q, scl);
        plumes.setMatrixAt(pi, m4);
        pi++;
      }
      // 约 6% 草丛点缀小白雏菊
      if (di < daisyCount && rng() < 0.065) {
        const ds = (0.75 + rng() * 0.6) * (0.65 + 0.35 * edgeFade);
        scl.set(ds, ds, ds);
        m4.compose(pos, q, scl);
        daisies.setMatrixAt(di, m4);
        di++;
      }
    }

    blades.count = bi;
    blades.instanceMatrix.needsUpdate = true;
    if (blades.instanceColor) blades.instanceColor.needsUpdate = true;
    this.scene.add(blades);

    plumes.count = pi;
    plumes.instanceMatrix.needsUpdate = true;
    this.scene.add(plumes);

    daisies.count = di;
    daisies.instanceMatrix.needsUpdate = true;
    this.scene.add(daisies);
  }

  setSnow(amount: number) {
    this.snowAmount = amount;
    for (const m of this.windMats) {
      const sh = m.userData?.shader;
      if (sh && sh.uniforms.uSnow) sh.uniforms.uSnow.value = amount;
    }
  }

  private buildWallVines(rng: () => number) {
    const leafGeosDark: THREE.BufferGeometry[] = [];
    const leafGeosLight: THREE.BufferGeometry[] = [];
    const roseGeos: THREE.BufferGeometry[] = [];

    const addCluster = (x: number, y: number, z: number, count: number, spread: number, withRoses: boolean) => {
      for (let i = 0; i < count; i++) {
        const g = new THREE.CircleGeometry(0.04 + rng() * 0.028, 5);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion().setFromEuler(
          new THREE.Euler((rng() - 0.5) * 1.0, (rng() - 0.5) * 1.2, rng() * Math.PI * 2),
        );
        m.compose(
          new THREE.Vector3(x + (rng() - 0.5) * spread, y + (rng() - 0.5) * spread, z + (rng() - 0.5) * 0.05),
          q,
          new THREE.Vector3(1.15, 0.78 + rng() * 0.32, 1),
        );
        g.applyMatrix4(m);
        if (rng() > 0.45) leafGeosDark.push(g);
        else leafGeosLight.push(g);
      }
      if (withRoses && rng() < 0.72) {
        const rg = new THREE.DodecahedronGeometry(0.036 + rng() * 0.014, 0);
        rg.translate(x + (rng() - 0.5) * spread * 0.6, y + (rng() - 0.5) * spread * 0.6, z + 0.04);
        roseGeos.push(rg);
      }
    };

    const southPaths: Array<{ pts: Array<[number, number]>; roses: boolean }> = [
      { pts: [[-0.65, 0.5], [-0.62, 1.5], [-0.68, 2.55], [-1.5, 2.75], [-2.45, 2.6], [-2.55, 3.85], [-2.58, 5.2], [-3.6, 5.45]], roses: true },
      { pts: [[-2.42, 0.6], [-2.45, 1.6], [-3.2, 2.55], [-4.4, 2.62], [-5.4, 2.48]], roses: true },
      { pts: [[2.5, 2.5], [3.5, 2.64], [4.5, 2.52], [5.15, 2.0], [5.35, 1.25], [2.58, 3.9], [2.62, 5.2], [3.7, 5.42]], roses: true },
    ];
    for (const path of southPaths) {
      for (let i = 0; i < path.pts.length - 1; i++) {
        const [x0, y0] = path.pts[i];
        const [x1, y1] = path.pts[i + 1];
        const steps = 6;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          addCluster(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 5.13, 6, 0.25, path.roses && s % 2 === 0);
        }
      }
    }

    const addMerged = (geos: THREE.BufferGeometry[], mat: THREE.Material) => {
      if (!geos.length) return;
      const merged = mergeGeometries(geos);
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    addMerged(leafGeosDark, new THREE.MeshStandardMaterial({ color: 0x3b6e2e, roughness: 0.8, side: THREE.DoubleSide }));
    addMerged(leafGeosLight, new THREE.MeshStandardMaterial({ color: 0x5c9642, roughness: 0.76, side: THREE.DoubleSide }));
    addMerged(roseGeos, new THREE.MeshStandardMaterial({ color: 0xfbe2ec, roughness: 0.7 }));
  }

  update(elapsed: number) {
    for (const m of this.windMats) {
      const sh = m.userData?.shader;
      if (sh) {
        sh.uniforms.uTime.value = elapsed;
        sh.uniforms.uWind.value = this.windStrength;
        if (sh.uniforms.uSnow) sh.uniforms.uSnow.value = this.snowAmount;
      }
    }
    const w = this.windStrength;
    for (const s of this.swaying) {
      s.obj.rotation.z = Math.sin(elapsed * (1.1 + w * 1.4) + s.phase) * (s.amp * (0.6 + w * 2.5));
      s.obj.rotation.x = Math.cos(elapsed * (0.9 + w) + s.phase) * (s.amp * (0.6 + w * 1.8));
    }
  }
}

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
