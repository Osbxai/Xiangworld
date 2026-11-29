import * as THREE from 'three';
import type { AssetManager } from '../core/AssetManager';
import type { Terrain } from './Terrain';
import { getFabric, type MaterialSet } from './Materials';

/**
 * 庭院（适配 14m×10m 宽敞乡间别墅，南墙 z=5，主入户门 x=-1.5）：
 * 宽敞错落石板露台、对齐南门双层石阶、逐块毛石矮墙与墙头白绣球、树荫实木餐桌与配套手工木椅、
 * 落地弧形锻铁吊灯、6 盏发光暖地灯与缤纷野花境。
 */
export class Courtyard {
  group = new THREE.Group();
  colliders: Array<{ cx: number; cz: number; hw: number; hd: number; rot: number }> = [];

  constructor(
    private terrain: Terrain,
    private assets: AssetManager,
    private mats: MaterialSet,
  ) {}

  build() {
    const g = this.group;
    const rng = mulberry(19);

    // 1. 房前宽敞天然石灰岩石板露台（真实干净石板铺装纹理 + 整齐石砌路缘，彻底告别纯白圆饼！）
    const patioMat = this.mats.cobble.clone();
    for (const k of ['map', 'bumpMap', 'roughnessMap'] as const) {
      const t = patioMat[k];
      if (t) {
        patioMat[k] = t.clone();
        patioMat[k]!.repeat.set(3.2, 1.5);
        patioMat[k]!.needsUpdate = true;
      }
    }
    const pad = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.09, 5.0), patioMat);
    pad.position.set(0.0, 0.045, 7.6);
    pad.receiveShadow = true;
    g.add(pad);

    // 露台四周干净浅灰石砌镶边
    const borderMat = new THREE.MeshStandardMaterial({ color: 0xd0c9ba, roughness: 0.86 });
    const frontBorder = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.1, 0.22), borderMat);
    frontBorder.position.set(0, 0.05, 10.12);
    frontBorder.receiveShadow = true;
    g.add(frontBorder);

    // 自然流畅的天然石灰岩石板小径（每块石板自带真实石材纹理与柔和自然色差，无缝连通至小镇广场）
    const pathMat = this.mats.cobble.clone();
    for (const k of ['map', 'bumpMap', 'roughnessMap'] as const) {
      const t = pathMat[k];
      if (t) {
        pathMat[k] = t.clone();
        pathMat[k]!.repeat.set(0.65, 0.45);
        pathMat[k]!.needsUpdate = true;
      }
    }
    const pebbleMat = new THREE.MeshStandardMaterial({ color: 0xbcb5a6, roughness: 0.88 });
    for (let i = 0; i < 22; i++) {
      const t = i / 21;
      const z = 10.35 + t * 9.8;
      const x = -1.2 + Math.sin((z - 10.2) * 0.18) * 1.15;
      const sw = 1.65 + (i % 3) * 0.12;
      const sd = 0.62 + (i % 2) * 0.08;
      const sm = pathMat.clone();
      const shade = 0.96 + (rng() - 0.5) * 0.08;
      sm.color.setRGB(shade, shade * 0.99, shade * 0.97);
      const stone = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.06, sd), sm);
      stone.position.set(x, this.terrain.groundAt(x, z) + 0.032, z);
      stone.rotation.y = Math.cos((z - 10.2) * 0.18) * 0.16 + (rng() - 0.5) * 0.06;
      stone.receiveShadow = true;
      g.add(stone);

      // 路缘少量自然小卵石点缀
      for (const side of [-1, 1]) {
        if (rng() > 0.42) continue;
        const px = x + side * (sw / 2 + 0.14 + rng() * 0.1);
        const pz = z + (rng() - 0.5) * 0.25;
        const peb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065 + rng() * 0.04, 1), pebbleMat);
        peb.scale.set(1.25, 0.45, 0.9);
        peb.position.set(px, this.terrain.groundAt(px, pz) + 0.022, pz);
        peb.receiveShadow = true;
        g.add(peb);
      }
    }

    // 2. 入户双层石阶（精准对齐 14m 别墅南门 x=-1.5, z=5.0）
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 0.68), this.mats.stoneBase);
    step1.position.set(-1.5, 0.07, 5.34);
    step1.castShadow = step1.receiveShadow = true;
    g.add(step1);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 0.42), this.mats.stoneBase);
    step2.position.set(-1.5, 0.16, 5.18);
    step2.castShadow = step2.receiveShadow = true;
    g.add(step2);

    // 3. 低矮乡村干砌石矮墙（逐块独立平铺毛石纹理，位于庭院东南侧）
    const makeStoneBlockMat = (w: number, h: number) => {
      const m = this.mats.stoneBase.clone();
      for (const k of ['map', 'normalMap', 'roughnessMap'] as const) {
        const t = m[k];
        if (t) {
          m[k] = t.clone();
          m[k]!.repeat.set(Math.max(0.5, w / 0.9), Math.max(0.5, h / 0.9));
          m[k]!.needsUpdate = true;
        }
      }
      m.color.setRGB(0.94, 0.89, 0.81);
      return m;
    };
    const lowWallMat = makeStoneBlockMat(0.84, 0.76);
    const capSlabMat = makeStoneBlockMat(0.86, 0.45);
    for (let i = 0; i < 6; i++) {
      const wx = 5.9 + i * 0.78;
      const wz = 8.4 + i * 0.36;
      const gy = this.terrain.groundAt(wx, wz);
      const bh = 0.72 + (rng() - 0.5) * 0.06;
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.82, bh, 0.42), lowWallMat);
      block.position.set(wx, gy + bh / 2, wz);
      block.rotation.y = -0.43;
      block.castShadow = block.receiveShadow = true;
      g.add(block);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.065, 0.48), capSlabMat);
      cap.position.set(wx, gy + bh + 0.032, wz);
      cap.rotation.y = -0.43;
      cap.castShadow = cap.receiveShadow = true;
      g.add(cap);
    }
    this.makeHydrangeaPot(7.1, 0.8, 8.95, 1.05, [0xf5f2ea, 0xe4e8de, 0xfbf9f2]);
    this.makeHydrangeaPot(7.85, 0.8, 9.28, 0.92, [0xf2efe6, 0xdce4da, 0xf8f5ee]);

    // 4. 庭院树荫实木餐桌区（配 3 把统一风格手工实木乡村椅，彻底淘汰突兀黑皮椅！）
    this.buildCourtyardTable(2.3, 8.2);

    this.place('outdoor_table_chair_set_01', -4.8, 9.4, 0.85, 0.95, 0.4);
    this.place('wine_barrel_01', 6.8, 6.2, 0.4, 0.95, 0.45);
    this.place('wooden_crate_01', -7.2, 6.8, 0.35, 0.88, 0.4);
    this.place('wooden_bucket_01', 6.4, 7.0, 0, 0.88, 0.3);
    this.place('wooden_ladder', -8.2, 8.6, -0.45, 0.95, 0.4);
    this.place('tree_stump_01', 9.8, 10.8, 0, 1.1, 0.4);

    // 5. 门廊两侧陶土花盆群 + 粉/白/蓝绣球
    this.makeHydrangeaPot(-0.45, 0.08, 5.48, 1.12, [0xe4a0b8, 0xd888a8, 0xf2c8d8]);
    this.makeTerracottaCluster(-0.85, 0.08, 5.55);
    this.makeHydrangeaPot(-2.55, 0.08, 5.45, 0.98, [0xf7f5ef, 0xe6e8e0, 0xf2d0dc]);
    this.makeHydrangeaPot(4.85, 0.08, 5.48, 1.02, [0xa8bce0, 0x90a8d4, 0xd4dcf0]);
    this.place('potted_plant_01', -3.4, 5.75, 0.3, 0.95, 0.35);
    this.place('potted_plant_04', 5.5, 5.8, 0.6, 0.92, 0.35);

    // 6. 弧形锻铁落地灯柱吊灯 + 6 盏发光暖光庭院地灯
    this.buildGardenHookLantern(-5.4, 7.2);
    const groundLanterns: Array<[number, number]> = [
      [-3.0, 9.8], [0.4, 9.95], [4.4, 9.6], [5.5, 6.8], [-4.8, 5.9], [6.6, 8.6],
    ];
    for (const [lx, lz] of groundLanterns) {
      this.buildGroundLantern(lx, this.terrain.groundAt(lx, lz) + 0.06, lz);
    }

    // 7. 庭院野花境
    const flowerBeds: Array<[number, number, number]> = [
      [-5.1, 7.0, 1.1], [-5.5, 7.9, 1.2], [-4.4, 8.2, 1.0],
      [-3.1, 10.2, 1.15], [-2.4, 11.0, 1.05], [0.8, 10.5, 1.1],
      [4.8, 9.8, 1.0], [5.8, 7.5, 1.0], [0.8, 5.55, 0.95], [1.8, 5.5, 0.9],
    ];
    for (const [fx, fz, sc] of flowerBeds) {
      this.makeWildflowerPatch(fx, this.terrain.groundAt(fx, fz), fz, sc, rng);
    }

    // 8. 庭院外围灌木
    const shrubs: Array<[string, number, number, number]> = [
      ['shrub_02', -10.2, 3.5, 1.05], ['shrub_03', 10.4, 4.2, 0.9],
      ['shrub_01', 11.8, 7.4, 1.1], ['shrub_04', -11.4, 8.8, 0.95],
      ['shrub_02', -12.6, 2.4, 1.15], ['shrub_01', 10.6, 11.8, 0.95],
    ];
    for (const [name, x, z, s] of shrubs) {
      const inst = this.assets.instance(name);
      if (!inst) continue;
      inst.position.set(x, this.terrain.groundAt(x, z) - 0.04, z);
      inst.rotation.y = rng() * Math.PI * 2;
      inst.scale.setScalar(s);
      g.add(inst);
    }

    // 9. 窗台花盒（精准对齐 14m×10m 别墅各扇外窗下方）
    const boxMat = this.mats.woodDark;
    const boxes: Array<[number, number, number]> = [
      [-4.4, 5.18, 0], [3.5, 5.18, 0],             // 南窗
      [-3.5, -5.18, Math.PI],                      // 北大窗
      [-7.18, -2.7, -Math.PI / 2], [-7.18, 2.7, -Math.PI / 2], // 西窗
      [7.18, -2.5, Math.PI / 2], [7.18, 2.5, Math.PI / 2],     // 东窗
    ];
    for (const [x, z, ry] of boxes) {
      const fb = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.18, 0.2), boxMat);
      fb.position.set(x, 0.84, z);
      fb.rotation.y = ry;
      fb.castShadow = true;
      g.add(fb);
      const flColors = [0xf6d0dc, 0xfcfaf2, 0xe8b0c4, 0xd8c8f0];
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x456b34, roughness: 0.9 });
      for (let i = 0; i < 6; i++) {
        const off = (i - 2.5) * 0.2;
        const bx = x + Math.cos(ry) * off;
        const bz = z - Math.sin(ry) * off;
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 1), leafMat);
        bush.position.set(bx, 0.97, bz);
        bush.scale.set(1.1, 0.75, 0.9);
        g.add(bush);
        for (let k = 0; k < 3; k++) {
          const bl = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.04, 0),
            new THREE.MeshStandardMaterial({ color: flColors[(i + k) % flColors.length], roughness: 0.82 }),
          );
          bl.position.set(bx + (k - 1) * 0.045, 1.03 + (k % 2) * 0.025, bz + (k % 2 ? 0.03 : -0.02));
          g.add(bl);
        }
      }
    }

    // 10. 乡村木栅栏（东西两侧往南延伸）
    const fenceMat = this.mats.woodDark;
    const post = new THREE.BoxGeometry(0.09, 0.85, 0.09);
    const rail = new THREE.BoxGeometry(2.4, 0.06, 0.04);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const z = 10.6 + i * 2.4;
        const x = side * 12.6;
        const gy = this.terrain.groundAt(x, z);
        const p = new THREE.Mesh(post, fenceMat);
        p.position.set(x, gy + 0.42, z);
        p.castShadow = true;
        g.add(p);
        if (i < 4) {
          const z2 = z + 2.4;
          const gy2 = this.terrain.groundAt(x, z2);
          for (const dy of [0.28, -0.07]) {
            const r1 = new THREE.Mesh(rail, fenceMat);
            const y1 = gy + 0.42 + dy, y2 = gy2 + 0.42 + dy;
            r1.position.set(x, (y1 + y2) / 2, (z + z2) / 2);
            const qa = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
            const qb = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.atan2(y2 - y1, z2 - z));
            r1.quaternion.copy(qa.multiply(qb));
            r1.castShadow = true;
            g.add(r1);
          }
        }
      }
    }
  }

  /** 手工实木乡村温莎椅（统一做旧胡桃橡木色，与餐桌风格协调） */
  private makeWoodenChair(x: number, y: number, z: number, rotY: number) {
    const ch = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.44), this.mats.wood);
    seat.position.y = 0.45;
    seat.castShadow = seat.receiveShadow = true;
    ch.add(seat);
    for (const [lx, lz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.45, 8), this.mats.woodDark);
      leg.position.set(lx, 0.225, lz);
      leg.castShadow = true;
      ch.add(leg);
    }
    // 椅背立柱 + 顶横档 + 4 根细木竖条
    for (const sx of [-0.19, 0.19]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.48, 8), this.mats.woodDark);
      post.position.set(sx, 0.69, -0.19);
      ch.add(post);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, 0.032), this.mats.woodDark);
    topRail.position.set(0, 0.92, -0.19);
    ch.add(topRail);
    for (const sx of [-0.1, -0.033, 0.033, 0.1]) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.44, 6), this.mats.wood);
      sp.position.set(sx, 0.68, -0.19);
      ch.add(sp);
    }
    ch.position.set(x, y, z);
    ch.rotation.y = rotY;
    this.group.add(ch);
  }

  private buildCourtyardTable(x: number, z: number) {
    const tbl = new THREE.Group();
    const y = this.terrain.groundAt(x, z) + 0.06;

    const top = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 0.98), this.mats.wood);
    top.position.y = 0.76;
    top.castShadow = top.receiveShadow = true;
    tbl.add(top);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.09, 0.8), this.mats.woodDark);
    apron.position.y = 0.69;
    tbl.add(apron);

    for (const [lx, lz] of [[-0.68, -0.38], [0.68, -0.38], [-0.68, 0.38], [0.68, 0.38]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.73, 10), this.mats.woodDark);
      leg.position.set(lx, 0.365, lz);
      leg.castShadow = true;
      tbl.add(leg);
    }

    const runnerMat = getFabric('courtyard-runner', '#efe8d8', { stripes: '#8e8474', pattern: 'linen' });
    const runnerTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.008, 1.01), runnerMat);
    runnerTop.position.set(0.18, 0.795, 0);
    runnerTop.receiveShadow = true;
    tbl.add(runnerTop);
    for (const sz of [-1, 1]) {
      const drop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.008), runnerMat);
      drop.position.set(0.18, 0.675, sz * 0.505);
      drop.castShadow = true;
      tbl.add(drop);
    }

    const pitcher = new THREE.Mesh(
      new THREE.LatheGeometry([
        new THREE.Vector2(0.0, 0), new THREE.Vector2(0.065, 0),
        new THREE.Vector2(0.095, 0.09), new THREE.Vector2(0.06, 0.19),
        new THREE.Vector2(0.072, 0.24),
      ], 16),
      this.mats.ceramicFloral,
    );
    pitcher.position.set(0.16, 0.798, -0.1);
    pitcher.castShadow = true;
    tbl.add(pitcher);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4f723b, roughness: 0.9 });
    const whitePetal = new THREE.MeshStandardMaterial({ color: 0xfdfbf4, roughness: 0.75 });
    const yellowCore = new THREE.MeshStandardMaterial({ color: 0xeec44e, roughness: 0.7 });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const r = 0.04 + (i % 3) * 0.045;
      const h = 0.14 + (i % 4) * 0.035;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, h, 5), stemMat);
      stem.position.set(0.16 + Math.cos(a) * r * 0.5, 1.02 + h * 0.35, -0.1 + Math.sin(a) * r * 0.5);
      stem.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      tbl.add(stem);
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.028, 0), whitePetal);
      fl.position.set(0.16 + Math.cos(a) * r, 1.04 + h * 0.75, -0.1 + Math.sin(a) * r);
      tbl.add(fl);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), yellowCore);
      core.position.copy(fl.position).add(new THREE.Vector3(0, 0.014, 0));
      tbl.add(core);
    }

    const bowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
      this.mats.ceramicCream,
    );
    bowl.position.set(-0.28, 0.89, 0.06);
    bowl.castShadow = true;
    tbl.add(bowl);
    const lemonMat = new THREE.MeshStandardMaterial({ color: 0xebd14b, roughness: 0.48 });
    for (const [lx, ly, lz] of [[-0.31, 0.85, 0.03], [-0.24, 0.85, 0.08], [-0.28, 0.89, 0.06], [-0.31, 0.86, 0.1]]) {
      const lemon = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), lemonMat);
      lemon.scale.set(1.25, 0.9, 0.9);
      lemon.position.set(lx, ly, lz);
      tbl.add(lemon);
    }

    tbl.position.set(x, y, z);
    tbl.rotation.y = 0.12;
    this.group.add(tbl);
    this.colliders.push({ cx: x, cz: z, hw: 0.95, hd: 0.65, rot: 0.12 });

    // 四周配套实木温莎椅
    this.makeWoodenChair(x - 1.0, y, z + 0.12, Math.PI * 0.52);
    this.makeWoodenChair(x + 1.02, y, z - 0.06, -Math.PI * 0.46);
    this.makeWoodenChair(x + 0.12, y, z - 0.82, 0.1);
  }

  private makeHydrangeaPot(x: number, y: number, z: number, scale: number, bloomColors: number[]) {
    const p = new THREE.Group();
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * scale, 0.15 * scale, 0.34 * scale, 16),
      this.mats.terracotta,
    );
    pot.position.y = 0.17 * scale;
    pot.castShadow = pot.receiveShadow = true;
    p.add(pot);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22 * scale, 0.025 * scale, 8, 16), this.mats.terracotta);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.33 * scale;
    p.add(rim);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b6431, roughness: 0.85, side: THREE.DoubleSide });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = (0.14 + (i % 3) * 0.07) * scale;
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.11 * scale, 6), leafMat);
      leaf.position.set(Math.cos(a) * r, (0.36 + (i % 2) * 0.08) * scale, Math.sin(a) * r);
      leaf.rotation.set(-0.6 + (i % 3) * 0.25, a, 0.2);
      leaf.castShadow = true;
      p.add(leaf);
    }

    const clusterOffsets: Array<[number, number, number, number]> = [
      [0, 0.56, 0, 0.14], [-0.14, 0.49, 0.09, 0.12],
      [0.15, 0.51, 0.06, 0.125], [-0.08, 0.5, -0.13, 0.115], [0.11, 0.47, -0.11, 0.11],
    ];
    for (let ci = 0; ci < clusterOffsets.length; ci++) {
      const [ox, oy, oz, rad] = clusterOffsets[ci];
      const cMat = new THREE.MeshStandardMaterial({ color: bloomColors[ci % bloomColors.length], roughness: 0.78 });
      for (let f = 0; f < 6; f++) {
        const fa = (f / 6) * Math.PI * 2;
        const floret = new THREE.Mesh(new THREE.DodecahedronGeometry(rad * 0.56 * scale, 0), cMat);
        floret.position.set(
          (ox + Math.cos(fa) * rad * 0.45) * scale,
          (oy + (f % 2 ? 0.03 : -0.02)) * scale,
          (oz + Math.sin(fa) * rad * 0.45) * scale,
        );
        floret.castShadow = true;
        p.add(floret);
      }
    }

    p.position.set(x, y, z);
    this.group.add(p);
  }

  private makeTerracottaCluster(x: number, y: number, z: number) {
    const specs: Array<[number, number, number, number]> = [
      [0, 0, 0.13, 0.26], [-0.22, 0.08, 0.09, 0.18],
    ];
    for (const [dx, dz, r, h] of specs) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r * 0.7, h, 14), this.mats.terracotta);
      pot.position.set(x + dx, y + h / 2, z + dz);
      pot.castShadow = pot.receiveShadow = true;
      this.group.add(pot);
    }
  }

  private buildGardenHookLantern(x: number, z: number) {
    const y = this.terrain.groundAt(x, z) + 0.04;
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 2.25, 10), this.mats.wroughtIron);
    pole.position.y = 1.125;
    pole.castShadow = true;
    g.add(pole);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.016, 8, 18, Math.PI), this.mats.wroughtIron);
    arch.position.set(0.24, 2.24, 0);
    g.add(arch);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 6), this.mats.wroughtIron);
    chain.position.set(0.48, 2.13, 0);
    g.add(chain);

    const lx = 0.48, ly = 1.98;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.1, 6), this.mats.wroughtIron);
    roof.position.set(lx, ly + 0.05, 0);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.072, 0.2, 6),
      new THREE.MeshPhysicalMaterial({
        color: 0xfff0c8, emissive: new THREE.Color(0xffb44c), emissiveIntensity: 0.95,
        transparent: true, opacity: 0.65, roughness: 0.15,
      }),
    );
    glass.position.set(lx, ly - 0.09, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe8a8 }));
    bulb.position.set(lx, ly - 0.09, 0);
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.055, 0.028, 6), this.mats.wroughtIron);
    bottom.position.set(lx, ly - 0.2, 0);
    g.add(roof, glass, bulb, bottom);

    g.position.set(x, y, z);
    g.rotation.y = 0.35;
    this.group.add(g);
  }

  private buildGroundLantern(x: number, y: number, z: number) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.14), this.mats.wroughtIron);
    base.position.y = 0.03;
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.16, 0.1),
      new THREE.MeshStandardMaterial({
        color: 0xffebb8, emissive: new THREE.Color(0xffa638), emissiveIntensity: 2.1, roughness: 0.3,
      }),
    );
    core.position.y = 0.14;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.07, 4), this.mats.wroughtIron);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 0.25;
    g.add(base, core, cap);
    g.position.set(x, y, z);
    this.group.add(g);
  }

  private makeWildflowerPatch(x: number, y: number, z: number, scale: number, rng: () => number) {
    const patch = new THREE.Group();
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x456834, roughness: 0.92 });
    const lavMat = new THREE.MeshStandardMaterial({ color: 0x7a68a8, roughness: 0.88 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xe28ea6, roughness: 0.82 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfbf9f2, roughness: 0.8 });
    const centerMat = new THREE.MeshStandardMaterial({ color: 0xe6b640, roughness: 0.78 });

    for (let i = 0; i < 12; i++) {
      const a = rng() * Math.PI * 2;
      const r = rng() * 0.48 * scale;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      const h = (0.28 + rng() * 0.26) * scale;

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, h, 5), stemMat);
      stem.position.set(px, h / 2, pz);
      stem.rotation.set((rng() - 0.5) * 0.25, 0, (rng() - 0.5) * 0.25);
      patch.add(stem);

      const kind = i % 3;
      if (kind === 0) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.024 * scale, 0.14 * scale, 6), lavMat);
        spike.position.set(px, h + 0.05 * scale, pz);
        patch.add(spike);
      } else {
        const petal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055 * scale, 0.035 * scale, 0.015 * scale, 8),
          kind === 1 ? pinkMat : whiteMat,
        );
        petal.position.set(px, h, pz);
        petal.rotation.set((rng() - 0.5) * 0.3, rng() * 3, (rng() - 0.5) * 0.3);
        patch.add(petal);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.02 * scale, 6, 6), centerMat);
        core.position.set(px, h + 0.012 * scale, pz);
        patch.add(core);
      }
    }

    patch.position.set(x, y, z);
    this.group.add(patch);
  }

  private place(name: string, x: number, z: number, rotY: number, scale: number, collR?: number) {
    const inst = this.assets.instance(name);
    if (!inst) return;
    const y = this.terrain.groundAt(x, z);
    inst.position.set(x, y - 0.02, z);
    inst.rotation.y = rotY;
    inst.scale.setScalar(scale);
    this.group.add(inst);
    if (collR) {
      this.colliders.push({ cx: x, cz: z, hw: collR, hd: collR, rot: 0 });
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
