import * as THREE from 'three';
import {
  HouseModel, wallLen, wallDir, type Wall, type Opening, type HouseData,
} from './HouseModel';
import type { MaterialSet } from '../world/Materials';
import type { AssetManager } from '../core/AssetManager';

export interface Collider { cx: number; cz: number; hw: number; hd: number; rot: number }

function tiledMat(base: THREE.MeshStandardMaterial, wM: number, hM: number, tile = 2.2): THREE.MeshStandardMaterial {
  const m = base.clone();
  for (const key of ['map', 'normalMap', 'roughnessMap'] as const) {
    const t = m[key];
    if (t) {
      m[key] = t.clone();
      m[key]!.repeat.set(Math.max(0.25, wM / tile), Math.max(0.25, hM / tile));
      m[key]!.needsUpdate = true;
    }
  }
  return m;
}

/**
 * 由 HouseData 重建全部建筑网格与碰撞。
 * 对标参考图：奶油石灰墙 + 石砌基座 + 外开多格木窗 + 法式玻璃木门 + 屋顶老虎窗 + 外露深木梁 + 复古门廊壁灯。
 */
export class HouseBuilder {
  group = new THREE.Group();
  roofGroup = new THREE.Group();
  colliders: Collider[] = [];
  roofVisible = true;
  doorPivots = new Map<number, THREE.Group>();
  private doorTargets = new Map<number, number>();
  private doorColliders = new Map<number, Collider>();
  private windowSashes = new Map<number, Array<{ pivot: THREE.Group; openYaw: number }>>();
  private windowOpenState = new Map<number, boolean>();
  private readonly doorOpenAngle = -Math.PI * 0.46;
  private houseCenter = new THREE.Vector2(0, 0);
  private readonly secondFloorH = 2.9;

  constructor(private model: HouseModel, private mats: MaterialSet, private assets?: AssetManager) {}

  getClosedDoorColliders(): Collider[] {
    const out: Collider[] = [];
    for (const [id, pivot] of this.doorPivots) {
      if (Math.abs(pivot.rotation.y) < 0.35) {
        const col = this.doorColliders.get(id);
        if (col) out.push(col);
      }
    }
    return out;
  }

  toggleWindowById(id: number): boolean {
    if (!this.windowSashes.has(id)) return false;
    const cur = this.windowOpenState.get(id) ?? true;
    this.windowOpenState.set(id, !cur);
    return true;
  }

  toggleNearestWindow(x: number, z: number): number | null {
    let best: { id: number; d: number } | null = null;
    for (const o of this.model.data.openings) {
      if (o.kind !== 'window') continue;
      const w = this.model.openingWall(o);
      if (!w) continue;
      const dir = wallDir(w);
      const c = { x: w.a.x + dir.x * o.offset, z: w.a.z + dir.z * o.offset };
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < 3.0 && (!best || d < best.d)) best = { id: o.id, d };
    }
    if (!best) return null;
    this.toggleWindowById(best.id);
    return best.id;
  }

  rebuild(data: HouseData = this.model.data) {
    this.group.clear();
    this.roofGroup.clear();
    this.colliders = [];
    this.doorPivots.clear();
    this.doorTargets.clear();
    this.doorColliders.clear();
    this.windowSashes.clear();
    this.windowOpenState.clear();

    // 计算房屋中心，用于判断外墙法线朝向（让平开窗向外开启）
    if (data.walls.length) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const w of data.walls) {
        for (const p of [w.a, w.b]) {
          minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
          minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
        }
      }
      this.houseCenter.set((minX + maxX) / 2, (minZ + maxZ) / 2);
    }

    for (const wall of data.walls) this.buildWall(wall, data.openings.filter((o) => o.wallId === wall.id));
    for (const floor of data.floors) this.buildFloor(floor);
    if (data.roof) this.buildRoof(data);
    if (data.walls.length) {
      this.buildSecondStoryAndStairs(data);
      this.buildPorchLantern(data);
      this.buildArchitecturalTrim(data);
    }

    this.group.add(this.roofGroup);
    this.roofGroup.visible = this.roofVisible;
  }

  /**
   * 真正的法式两层独栋别墅结构：
   * - 整层宽敞二楼楼板（y = 3.22m），仅在无门实墙段（x ∈ [-1.22, -0.04], z ∈ [-1.95, 1.80]）留出规整楼梯井；
   * - 楼梯位于卧室门(z=-2.8)与厨房门(z=2.6)正中的无门实墙段（z: 1.65 -> -1.95），彻底零挡门零碰撞！
   * - 二楼四周建造完整 2.9m 高奶油灰泥外墙 + 多扇外开法式绿百叶大窗 + 南向观景大阳台 + 整层奶油天花板；
   */
  private buildSecondStoryAndStairs(data: HouseData) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const w of data.walls) {
      for (const p of [w.a, w.b]) {
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
      }
    }
    const w = maxX - minX, d = maxZ - minZ;
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const wallH = data.walls[0]?.height ?? 3.1;
    const f2Y = wallH + 0.12;
    const f2Top = wallH + this.secondFloorH;

    const addSlab = (x0: number, x1: number, z0: number, z1: number) => {
      const sw = x1 - x0, sd = z1 - z0;
      if (sw <= 0.05 || sd <= 0.05) return;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(sw, 0.16, sd),
        tiledMat(this.mats.floorWood, sw, sd, 2.2),
      );
      slab.position.set((x0 + x1) / 2, f2Y - 0.08, (z0 + z1) / 2);
      slab.receiveShadow = slab.castShadow = true;
      this.group.add(slab);

      const ceil = new THREE.Mesh(
        new THREE.PlaneGeometry(sw, sd),
        tiledMat(this.mats.plasterInner, sw, sd, 2.4),
      );
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set((x0 + x1) / 2, wallH - 0.01, (z0 + z1) / 2);
      ceil.receiveShadow = true;
      this.group.add(ceil);
    };
    const holeX0 = -1.22, holeX1 = -0.04, holeZ0 = -1.95, holeZ1 = 1.8;
    addSlab(minX + 0.14, holeX0, minZ + 0.14, maxZ - 0.14);
    addSlab(holeX1, maxX - 0.14, minZ + 0.14, maxZ - 0.14);
    addSlab(holeX0, holeX1, minZ + 0.14, holeZ0);
    addSlab(holeX0, holeX1, holeZ1, maxZ - 0.14);

    const innerD = d - 0.36;
    const beamMat = tiledMat(this.mats.woodDark, innerD, 0.2, 1.5);
    for (const bx of [-5.2, -3.2, 2.0, 4.6]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, innerD), beamMat);
      beam.position.set(bx, wallH - 0.11, cz);
      beam.castShadow = beam.receiveShadow = true;
      this.group.add(beam);
    }

    const h2 = this.secondFloorH;
    const t = 0.2;
    const wallSeg = (wx: number, wy: number, wz: number, sx: number, sy: number, sz: number) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(sx, sy, sz),
        tiledMat(this.mats.plaster, Math.max(sx, sz), sy, 2.4),
      );
      m.position.set(wx, wy, wz);
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
    };

    const addUpperWallWithOpenings = (
      axis: 'x' | 'z',
      fixedCoord: number,
      start: number,
      end: number,
      outSign: -1 | 1,
      openings: Array<{ center: number; width: number; sill: number; height: number; isDoor?: boolean }>,
    ) => {
      const sorted = [...openings].sort((a, b) => a.center - b.center);
      let cur = start;
      for (const o of sorted) {
        const a0 = o.center - o.width / 2, a1 = o.center + o.width / 2;
        if (a0 > cur) {
          const len = a0 - cur, mid = (cur + a0) / 2;
          if (axis === 'x') wallSeg(mid, wallH + h2 / 2, fixedCoord, len, h2, t);
          else wallSeg(fixedCoord, wallH + h2 / 2, mid, t, h2, len);
        }
        if (o.sill > 0.05) {
          if (axis === 'x') wallSeg(o.center, wallH + o.sill / 2, fixedCoord, o.width, o.sill, t);
          else wallSeg(fixedCoord, wallH + o.sill / 2, o.center, t, o.sill, o.width);
        }
        const topH = h2 - (o.sill + o.height);
        if (topH > 0.05) {
          const ty = wallH + o.sill + o.height + topH / 2;
          if (axis === 'x') wallSeg(o.center, ty, fixedCoord, o.width, topH, t);
          else wallSeg(fixedCoord, ty, o.center, t, topH, o.width);
        }
        const wg = new THREE.Group();
        const fr = 0.06;
        const mkB = (sx: number, sy: number, sz: number, px: number, py: number, pz: number, mat = this.mats.woodDark) => {
          const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
          b.position.set(px, py, pz);
          b.castShadow = true;
          wg.add(b);
        };
        mkB(o.width, fr, t + 0.05, 0, o.height / 2 - fr / 2, 0);
        if (!o.isDoor) mkB(o.width, fr, t + 0.05, 0, -o.height / 2 + fr / 2, 0);
        mkB(fr, o.height, t + 0.05, -o.width / 2 + fr / 2, 0, 0);
        mkB(fr, o.height, t + 0.05, o.width / 2 - fr / 2, 0, 0);
        if (!o.isDoor) {
          mkB(0.03, o.height - fr * 2, 0.04, 0, 0, 0, this.mats.wood);
          mkB(o.width - fr * 2, 0.03, 0.04, 0, 0, 0, this.mats.wood);
          const glass = new THREE.Mesh(new THREE.PlaneGeometry(o.width - fr * 2, o.height - fr * 2), this.mats.glass);
          wg.add(glass);
          const shMat = new THREE.MeshStandardMaterial({ color: 0x62785b, roughness: 0.78 });
          for (const side of [-1, 1]) {
            const sh = new THREE.Mesh(new THREE.BoxGeometry(0.38, o.height - 0.04, 0.035), shMat);
            sh.position.set(side * (o.width / 2 + 0.21), 0, outSign * (t / 2 + 0.025));
            sh.castShadow = true;
            wg.add(sh);
          }
          // 二楼窗台石材挑檐 + 法式鲜花种植槽（大幅丰富外墙立面层次感！）
          const sill2 = new THREE.Mesh(new THREE.BoxGeometry(o.width + 0.22, 0.08, t + 0.24), this.mats.stoneBase);
          sill2.position.set(0, -o.height / 2 - 0.04, outSign * 0.04);
          const fbox = new THREE.Mesh(new THREE.BoxGeometry(o.width - 0.1, 0.18, 0.22), this.mats.woodDark);
          fbox.position.set(0, -o.height / 2 - 0.08, outSign * (t / 2 + 0.14));
          const greens = new THREE.Mesh(
            new THREE.BoxGeometry(o.width - 0.16, 0.16, 0.18),
            new THREE.MeshStandardMaterial({ color: 0x488234, roughness: 0.84 }),
          );
          greens.position.set(0, -o.height / 2 + 0.04, outSign * (t / 2 + 0.14));
          wg.add(sill2, fbox, greens);
        }
        if (axis === 'x') {
          wg.position.set(o.center, wallH + o.sill + o.height / 2, fixedCoord);
        } else {
          wg.position.set(fixedCoord, wallH + o.sill + o.height / 2, o.center);
          wg.rotation.y = Math.PI / 2;
        }
        this.group.add(wg);
        cur = a1;
      }
      if (cur < end) {
        const len = end - cur, mid = (cur + end) / 2;
        if (axis === 'x') wallSeg(mid, wallH + h2 / 2, fixedCoord, len, h2, t);
        else wallSeg(fixedCoord, wallH + h2 / 2, mid, t, h2, len);
      }
    };

    addUpperWallWithOpenings('x', maxZ, minX, maxX, 1, [
      { center: -4.4, width: 1.5, sill: 0.85, height: 1.45 },
      { center: 0.0, width: 1.8, sill: 0.0, height: 2.25, isDoor: true },
      { center: 4.4, width: 1.5, sill: 0.85, height: 1.45 },
    ]);
    addUpperWallWithOpenings('x', minZ, minX, maxX, -1, [
      { center: -3.5, width: 1.8, sill: 0.85, height: 1.45 },
      { center: 3.5, width: 1.8, sill: 0.85, height: 1.45 },
    ]);
    addUpperWallWithOpenings('z', minX, minZ, maxZ, -1, [
      { center: 0.0, width: 1.6, sill: 0.85, height: 1.45 },
    ]);
    addUpperWallWithOpenings('z', maxX, minZ, maxZ, 1, [
      { center: 0.0, width: 1.6, sill: 0.85, height: 1.45 },
    ]);

    const ceil2 = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.24, d - 0.24),
      tiledMat(this.mats.plasterInner, w, d, 2.4),
    );
    ceil2.rotation.x = Math.PI / 2;
    ceil2.position.set(cx, f2Top - 0.02, cz);
    this.roofGroup.add(ceil2);

    const beltMat = tiledMat(this.mats.stoneBase, w + 0.3, 0.16, 1.4);
    const beltF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.14, 0.1), beltMat);
    beltF.position.set(cx, wallH + 0.04, maxZ + 0.1);
    const beltB = beltF.clone(); beltB.position.z = minZ - 0.1;
    const beltL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, d + 0.28), beltMat);
    beltL.position.set(minX - 0.1, wallH + 0.04, cz);
    const beltR = beltL.clone(); beltR.position.x = maxX + 0.1;
    this.group.add(beltF, beltB, beltL, beltR);

    const balDeck = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.18, 1.3), tiledMat(this.mats.stoneBase, 5.0, 1.3, 1.5));
    balDeck.position.set(0, f2Y - 0.09, maxZ + 0.65);
    balDeck.castShadow = balDeck.receiveShadow = true;
    this.group.add(balDeck);
    for (const bx of [-2.1, -0.7, 0.7, 2.1]) {
      const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 1.05), this.mats.woodDark);
      corbel.position.set(bx, f2Y - 0.36, maxZ + 0.52);
      corbel.castShadow = true;
      this.group.add(corbel);
    }
    const iron = this.mats.wroughtIron;
    const mkIronRail = (x: number, z: number, lenX: number, lenZ: number) => {
      const top = new THREE.Mesh(new THREE.BoxGeometry(lenX, 0.05, lenZ), iron);
      top.position.set(x, f2Y + 0.96, z);
      const bot = new THREE.Mesh(new THREE.BoxGeometry(lenX, 0.04, lenZ), iron);
      bot.position.set(x, f2Y + 0.08, z);
      this.group.add(top, bot);
      const n = Math.max(4, Math.floor(Math.max(lenX, lenZ) / 0.22));
      for (let i = 0; i <= n; i++) {
        const frac = i / n - 0.5;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.88, 6), iron);
        p.position.set(x + (lenX > lenZ ? frac * lenX : 0), f2Y + 0.52, z + (lenZ > lenX ? frac * lenZ : 0));
        this.group.add(p);
      }
    };
    mkIronRail(0, maxZ + 1.24, 4.92, 0.04);
    mkIronRail(-2.46, maxZ + 0.62, 0.04, 1.24);
    mkIronRail(2.46, maxZ + 0.62, 0.04, 1.24);

    const steps = 15;
    const stairStartZ = 1.65;
    const stairEndZ = -1.95;
    const stairX = -0.63;
    const stairW = 1.04;
    const stepRise = (f2Y - 0.12) / steps;
    const stepDepth = (stairStartZ - stairEndZ) / steps;

    for (let i = 0; i < steps; i++) {
      const sy = 0.12 + (i + 0.5) * stepRise;
      const sz = stairStartZ - (i + 0.5) * stepDepth;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(stairW, 0.06, stepDepth + 0.03), this.mats.wood);
      tread.position.set(stairX, sy + stepRise * 0.35, sz);
      tread.castShadow = tread.receiveShadow = true;
      this.group.add(tread);

      const riser = new THREE.Mesh(new THREE.BoxGeometry(stairW - 0.04, stepRise, 0.035), this.mats.woodDark);
      riser.position.set(stairX, sy, sz - stepDepth * 0.45);
      this.group.add(riser);
    }

    const stairDiag = Math.hypot(stairStartZ - stairEndZ, f2Y - 0.12);
    const stairPitch = Math.atan2(f2Y - 0.12, stairStartZ - stairEndZ);
    const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, stairDiag), this.mats.woodDark);
    handrail.position.set(stairX - stairW / 2 + 0.02, (0.12 + f2Y) / 2 + 0.86, (stairStartZ + stairEndZ) / 2);
    handrail.rotation.x = stairPitch;
    handrail.castShadow = true;
    this.group.add(handrail);

    for (let i = 0; i <= 6; i++) {
      const f = i / 6;
      const py = 0.12 + f * (f2Y - 0.12);
      const pz = stairStartZ - f * (stairStartZ - stairEndZ);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.04), this.mats.woodDark);
      sp.position.set(stairX - stairW / 2 + 0.02, py + 0.45, pz);
      sp.castShadow = true;
      this.group.add(sp);
    }

    const mkWoodGuard = (x: number, z: number, sx: number, sz: number) => {
      const top = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.06, sz), this.mats.woodDark);
      top.position.set(x, f2Y + 0.92, z);
      const bot = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.05, sz), this.mats.woodDark);
      bot.position.set(x, f2Y + 0.05, z);
      this.group.add(top, bot);
      const n = Math.max(3, Math.floor(Math.max(sx, sz) / 0.26));
      for (let i = 0; i <= n; i++) {
        const frac = i / n - 0.5;
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.88, 0.032), this.mats.wood);
        p.position.set(x + (sx > sz ? frac * sx : 0), f2Y + 0.48, z + (sz > sx ? frac * sz : 0));
        this.group.add(p);
      }
    };
    mkWoodGuard(holeX0, (holeZ0 + holeZ1) / 2, 0.06, holeZ1 - holeZ0);
    mkWoodGuard(holeX1, (holeZ0 + holeZ1) / 2, 0.06, holeZ1 - holeZ0);
    mkWoodGuard((holeX0 + holeX1) / 2, holeZ1, holeX1 - holeX0, 0.06);
  }

  /** 南门旁复古锻铁壁灯（参考庭院图门左侧暖光灯笼） */
  private buildPorchLantern(data: HouseData) {
    const frontDoor = data.openings.find((o) => o.kind === 'door' && o.id === 101);
    if (!frontDoor) return;
    const wall = data.walls.find((w) => w.id === frontDoor.wallId);
    if (!wall) return;

    const dir = wallDir(wall);
    const c = { x: wall.a.x + dir.x * (frontDoor.offset - 0.92), z: wall.a.z + dir.z * (frontDoor.offset - 0.92) };
    const lantern = new THREE.Group();

    // 墙面背板 + 弯臂支架
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.03), this.mats.wroughtIron);
    lantern.add(plate);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.24), this.mats.wroughtIron);
    arm.position.set(0, 0.07, 0.12);
    lantern.add(arm);
    const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 8, 16, Math.PI), this.mats.wroughtIron);
    scroll.rotation.y = Math.PI / 2;
    scroll.position.set(0, 0.01, 0.09);
    lantern.add(scroll);

    // 六角灯顶 + 灯框 + 玻璃罩 + 暖光灯泡
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.1, 6), this.mats.wroughtIron);
    cap.position.set(0, 0.02, 0.23);
    lantern.add(cap);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff0cc,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.55,
      roughness: 0.15,
    });
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.2, 6), glassMat);
    glass.position.set(0, -0.11, 0.23);
    lantern.add(glass);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe4a8 }),
    );
    bulb.position.set(0, -0.1, 0.23);
    lantern.add(bulb);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.055, 0.03, 6), this.mats.wroughtIron);
    base.position.set(0, -0.22, 0.23);
    lantern.add(base);

    lantern.position.set(c.x, 2.08, c.z + 0.11);
    this.group.add(lantern);
  }

  /**
   * 建筑立面精装（打破模板方盒感）：
   * 1. 四角交错天然转角隅石（Corner Quoins）
   * 2. 南入户门上方复古斜撑橡木雨棚（Porch Canopy）
   */
  private buildArchitecturalTrim(data: HouseData) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const w of data.walls) {
      for (const p of [w.a, w.b]) {
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
      }
    }
    // 1. 四角交错毛石隅石
    const quoinMat = tiledMat(this.mats.stoneBase, 0.45, 0.3, 1.0);
    const corners: Array<[number, number, number, number]> = [
      [minX, minZ, -1, -1], [maxX, minZ, 1, -1],
      [minX, maxZ, -1, 1],  [maxX, maxZ, 1, 1],
    ];
    for (const [cx, cz, sx, sz] of corners) {
      for (let i = 0; i < 8; i++) {
        const longX = i % 2 === 0;
        const qw = longX ? 0.36 : 0.22;
        const qd = longX ? 0.22 : 0.36;
        const qh = 0.28;
        const blk = new THREE.Mesh(new THREE.BoxGeometry(qw, qh, qd), quoinMat);
        blk.position.set(
          cx + sx * (0.1 - qw / 2 + 0.04),
          0.56 + i * 0.29,
          cz + sz * (0.1 - qd / 2 + 0.04),
        );
        blk.castShadow = blk.receiveShadow = true;
        this.group.add(blk);
      }
    }

    // 2. 南门复古斜撑木雨棚（带陶瓦小坡顶与粗木托架）
    const frontDoor = data.openings.find((o) => o.kind === 'door' && o.id === 101);
    const wall = frontDoor ? data.walls.find((w) => w.id === frontDoor.wallId) : null;
    if (frontDoor && wall) {
      const dir = wallDir(wall);
      const dx = wall.a.x + dir.x * frontDoor.offset;
      const dz = wall.a.z + dir.z * frontDoor.offset;
      const canopy = new THREE.Group();
      const cw = 1.65, cd = 0.82;
      const roofMat = tiledMat(this.mats.roofTile, cw, cd, 0.9);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.07, cd), roofMat);
      roof.position.set(0, 2.48, 0.45);
      roof.rotation.x = 0.34;
      roof.castShadow = roof.receiveShadow = true;
      canopy.add(roof);

      const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.08, 0.09, 0.09), this.mats.woodDark);
      frontBeam.position.set(0, 2.34, 0.78);
      frontBeam.castShadow = true;
      canopy.add(frontBeam);

      // 左右两对斜撑木托架
      for (const side of [-1, 1]) {
        const sx = side * 0.68;
        const horiz = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.74), this.mats.woodDark);
        horiz.position.set(sx, 2.34, 0.42);
        const vert = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.08), this.mats.woodDark);
        vert.position.set(sx, 2.1, 0.12);
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.07), this.mats.woodDark);
        brace.position.set(sx, 2.12, 0.42);
        brace.rotation.x = -0.82;
        horiz.castShadow = vert.castShadow = brace.castShadow = true;
        canopy.add(horiz, vert, brace);
      }
      canopy.position.set(dx, 0, dz);
      this.group.add(canopy);
    }
  }

  setRoofVisible(v: boolean) {
    this.roofVisible = v;
    this.roofGroup.visible = v;
  }

  toggleDoorById(id: number): boolean {
    if (!this.doorPivots.has(id)) return false;
    const target = this.doorTargets.get(id) ?? 0;
    this.doorTargets.set(id, Math.abs(target) < 0.05 ? this.doorOpenAngle : 0);
    return true;
  }

  toggleNearestDoor(x: number, z: number): number | null {
    let best: { id: number; d: number } | null = null;
    for (const o of this.model.data.openings) {
      if (o.kind !== 'door') continue;
      const w = this.model.openingWall(o);
      if (!w) continue;
      const dir = wallDir(w);
      const c = { x: w.a.x + dir.x * o.offset, z: w.a.z + dir.z * o.offset };
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < 2.8 && (!best || d < best.d)) best = { id: o.id, d };
    }
    if (!best) return null;
    this.toggleDoorById(best.id);
    return best.id;
  }

  updateDoors(dt: number) {
    for (const [id, pivot] of this.doorPivots) {
      const target = this.doorTargets.get(id) ?? pivot.rotation.y;
      pivot.rotation.y += (target - pivot.rotation.y) * Math.min(dt * 5, 1);
    }
    for (const [id, list] of this.windowSashes) {
      const open = this.windowOpenState.get(id) ?? true;
      for (const s of list) {
        const target = open ? s.openYaw : 0;
        s.pivot.rotation.y += (target - s.pivot.rotation.y) * Math.min(dt * 5, 1);
      }
    }
  }

  // ---- 墙体 ----

  private buildWall(w: Wall, openings: Opening[]) {
    const len = wallLen(w);
    if (len < 0.05) return;
    const dir = wallDir(w);
    const angle = Math.atan2(dir.x, dir.z);
    const baseWallMat = this.mats[w.material];
    const t = w.thickness;

    // 洞口切段
    const sorted = [...openings].sort((p, q) => p.offset - q.offset);
    const segments: Array<{ from: number; to: number; open?: Opening }> = [];
    let cursor = 0;
    for (const o of sorted) {
      const oFrom = o.offset - o.width / 2, oTo = o.offset + o.width / 2;
      if (oFrom > cursor) segments.push({ from: cursor, to: oFrom });
      segments.push({ from: Math.max(cursor, oFrom), to: Math.min(oTo, len), open: o });
      cursor = Math.max(cursor, oTo);
    }
    if (cursor < len) segments.push({ from: cursor, to: len });

    const boxes: Array<{ len: number; y0: number; y1: number; center: number }> = [];
    for (const seg of segments) {
      const segLen = seg.to - seg.from;
      if (segLen <= 0.01) continue;
      if (!seg.open) {
        boxes.push({ len: segLen, y0: 0, y1: w.height, center: seg.from + segLen / 2 });
      } else {
        const o = seg.open;
        const bottom = o.sill, top = Math.min(o.sill + o.height, w.height);
        if (bottom > 0.02) boxes.push({ len: segLen, y0: 0, y1: bottom, center: seg.from + segLen / 2 });
        if (top < w.height - 0.02) boxes.push({ len: segLen, y0: top, y1: w.height, center: seg.from + segLen / 2 });
        this.buildOpeningFrame(w, o, seg.from, segLen, angle, dir);
      }
    }

    // 每段墙按实际宽高独立平铺灰泥纹理，消除拉伸
    for (const box of boxes) {
      const bh = box.y1 - box.y0;
      const geo = new THREE.BoxGeometry(t, bh, box.len);
      const segMat = tiledMat(baseWallMat, box.len, bh, 2.4);
      const mesh = new THREE.Mesh(geo, segMat);
      const c = { x: w.a.x + dir.x * box.center, z: w.a.z + dir.z * box.center };
      mesh.position.set(c.x, box.y0 + bh / 2, c.z);
      mesh.rotation.y = angle;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData = { houseKind: 'wall', wallId: w.id };
      this.group.add(mesh);
    }

    // 石砌基座：仅贴附在外墙「屋外一侧」（绝不穿入室内！），室内一侧配简洁温润深木踢脚线
    const isOuterWall =
      Math.abs((w.a.x + w.b.x) / 2 - this.houseCenter.x) > 3.5 ||
      Math.abs((w.a.z + w.b.z) / 2 - this.houseCenter.y) > 3.0;
    const localXWorld = new THREE.Vector2(Math.cos(angle), -Math.sin(angle));
    const wallMidToCenter = new THREE.Vector2(
      (w.a.x + w.b.x) / 2 - this.houseCenter.x,
      (w.a.z + w.b.z) / 2 - this.houseCenter.y,
    );
    const outSign = localXWorld.dot(wallMidToCenter) >= 0 ? 1 : -1;

    for (const box of boxes) {
      if (box.y0 > 0.02) continue;
      const cx = w.a.x + dir.x * box.center;
      const cz = w.a.z + dir.z * box.center;
      if (isOuterWall) {
        // 屋外侧粗石基座
        const plinthMat = tiledMat(this.mats.stoneBase, box.len, 0.48, 1.35);
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, box.len), plinthMat);
        plinth.position.set(
          cx + localXWorld.x * outSign * (t / 2 + 0.03),
          0.23,
          cz + localXWorld.y * outSign * (t / 2 + 0.03),
        );
        plinth.rotation.y = angle;
        plinth.castShadow = plinth.receiveShadow = true;
        plinth.userData = { houseKind: 'wall', wallId: w.id };
        this.group.add(plinth);

        // 屋内侧简洁深木踢脚线
        const skirtMat = tiledMat(this.mats.woodDark, box.len, 0.14, 1.4);
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.13, box.len), skirtMat);
        skirt.position.set(
          cx - localXWorld.x * outSign * (t / 2 + 0.01),
          0.185,
          cz - localXWorld.y * outSign * (t / 2 + 0.01),
        );
        skirt.rotation.y = angle;
        skirt.receiveShadow = true;
        this.group.add(skirt);
      } else {
        const skirtMat = tiledMat(this.mats.woodDark, box.len, 0.14, 1.4);
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(t + 0.025, 0.13, box.len), skirtMat);
        skirt.position.set(cx, 0.185, cz);
        skirt.rotation.y = angle;
        skirt.receiveShadow = true;
        this.group.add(skirt);
      }
    }

    // 碰撞盒
    for (const box of boxes) {
      if (box.y0 > 1.2) continue;
      this.colliders.push({
        cx: w.a.x + dir.x * box.center, cz: w.a.z + dir.z * box.center,
        hw: t / 2 + 0.001, hd: box.len / 2, rot: angle,
      });
    }
  }

  /**
   * 门窗精模：精确居中嵌入洞口，绝不偏移。
   * - 窗户：做旧橡木外框 + 粗木过梁 + 突出石窗台 + 双扇向外半开多格木窗扇（配黄铜插销）。
   * - 门：外门做法式六格玻璃木门，内门做乡村凹槽木门，铰链精准贴合门框。
   */
  private buildOpeningFrame(
    w: Wall,
    o: Opening,
    segFrom: number,
    segLen: number,
    angle: number,
    dir: { x: number; z: number },
  ) {
    const mid = segFrom + segLen / 2;
    const c = { x: w.a.x + dir.x * mid, z: w.a.z + dir.z * mid };
    const g = new THREE.Group();
    g.position.set(c.x, o.sill + o.height / 2, c.z);
    g.rotation.y = angle;
    g.userData = { houseKind: 'frame', openingId: o.id };

    // 计算当前墙体在组内 local +X 方向是否朝向屋外
    // rotation.y = angle 时，local (1, 0, 0) 在世界空间的方向是 (cos(angle), 0, -sin(angle))
    const localXWorld = new THREE.Vector2(Math.cos(angle), -Math.sin(angle));
    const toWall = new THREE.Vector2(c.x - this.houseCenter.x, c.z - this.houseCenter.y);
    const outSign = localXWorld.dot(toWall) >= 0 ? 1 : -1;

    const frameMat = this.mats.woodDark;
    const sashMat = this.mats.wood;
    const fr = 0.065;
    const depth = w.thickness + 0.05;

    const mkBar = (parent: THREE.Object3D, sx: number, sy: number, sz: number, x: number, y: number, z: number, mat = frameMat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // 四周外框
    mkBar(g, depth, o.height, fr, 0, 0, -(o.width - fr) / 2);
    mkBar(g, depth, o.height, fr, 0, 0, (o.width - fr) / 2);
    mkBar(g, depth, fr, o.width, 0, (o.height - fr) / 2, 0);
    if (o.kind === 'window') {
      mkBar(g, depth, fr, o.width, 0, -(o.height - fr) / 2, 0);
    }

    // 粗木过梁（门窗上方略宽于洞口的复古木梁，参考庭院图）
    mkBar(g, depth + 0.04, 0.085, o.width + 0.24, 0, o.height / 2 + 0.035, 0, frameMat);

    if (o.kind === 'window') {
      // 突出石窗台（内外皆有台面，可摆花盆）
      const sillMat = tiledMat(this.mats.stoneBase, o.width + 0.18, 0.07, 1.1);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(w.thickness + 0.22, 0.065, o.width + 0.18), sillMat);
      sill.position.set(outSign * 0.02, -o.height / 2 - 0.03, 0);
      sill.castShadow = true;
      sill.receiveShadow = true;
      g.add(sill);

      // 双扇外开多格木窗扇（参考三张图标志性的敞开木格窗）
      const innerW = o.width - fr * 2;
      const innerH = o.height - fr * 2;
      const sashW = innerW / 2 - 0.006;
      const sashT = 0.036;
      const rail = 0.038;

      const sashList: Array<{ pivot: THREE.Group; openYaw: number }> = [];
      const buildSash = (side: -1 | 1, openAngleDeg: number) => {
        const pivot = new THREE.Group();
        pivot.position.set(outSign * (w.thickness * 0.36), 0, side * (innerW / 2));
        const openYaw = -side * outSign * THREE.MathUtils.degToRad(openAngleDeg);
        pivot.rotation.y = openYaw;

        const zCenter = -side * (sashW / 2);
        mkBar(pivot, sashT, innerH, rail, 0, 0, -side * (rail / 2), sashMat);
        mkBar(pivot, sashT, innerH, rail, 0, 0, -side * (sashW - rail / 2), sashMat);
        mkBar(pivot, sashT, rail, sashW, 0, (innerH - rail) / 2, zCenter, sashMat);
        mkBar(pivot, sashT, rail, sashW, 0, -(innerH - rail) / 2, zCenter, sashMat);

        const muntin = 0.02;
        mkBar(pivot, sashT * 0.72, innerH - rail * 2, muntin, 0, 0, zCenter, sashMat);
        for (const frac of [-1 / 6, 1 / 6]) {
          mkBar(pivot, sashT * 0.72, muntin, sashW - rail * 2, 0, innerH * frac, zCenter, sashMat);
        }

        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.065, 0.018), this.mats.brass);
        latch.position.set(-outSign * 0.022, -0.04, -side * (sashW - rail * 0.7));
        pivot.add(latch);

        const glass = new THREE.Mesh(
          new THREE.PlaneGeometry(sashW - rail * 1.6, innerH - rail * 1.6),
          this.mats.glass,
        );
        glass.rotation.y = Math.PI / 2;
        glass.position.set(0, 0, zCenter);
        glass.castShadow = false;
        pivot.add(glass);

        pivot.traverse((ch) => { ch.userData.windowOpeningId = o.id; });
        sashList.push({ pivot, openYaw });
        g.add(pivot);
      };

      buildSash(-1, 56);
      buildSash(1, 44);
      this.windowSashes.set(o.id, sashList);
      this.windowOpenState.set(o.id, true);

      // 屋外侧鼠尾草绿法式木百叶窗（平贴外墙两侧，增强欧式乡间小屋层次感）
      const shutterMat = new THREE.MeshStandardMaterial({ color: 0x62785b, roughness: 0.78 });
      const shW = Math.min(0.42, o.width * 0.36);
      for (const side of [-1, 1] as const) {
        const sh = new THREE.Group();
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.032, o.height - 0.04, shW), shutterMat);
        panel.castShadow = panel.receiveShadow = true;
        sh.add(panel);
        // 百叶条纹凹槽装饰
        for (let k = -3; k <= 3; k++) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.025, shW - 0.07), this.mats.woodDark);
          slat.position.y = k * (o.height * 0.11);
          sh.add(slat);
        }
        sh.position.set(outSign * (w.thickness / 2 + 0.028), 0, side * (o.width / 2 + shW / 2 + 0.02));
        g.add(sh);
      }

      this.group.add(g);
      return;
    }

    // ---- 门扇 ----
    const doorW = o.width - fr * 1.6;
    const doorH = o.height - fr * 0.9;
    const doorT = 0.048;
    const pivot = new THREE.Group();
    pivot.position.set(0, -o.height / 2 + doorH / 2, -o.width / 2 + fr * 0.8);

    const isExteriorDoor = o.id === 101 || toWall.length() > 3.2;
    const doorGroup = new THREE.Group();

    if (isExteriorDoor) {
      // 法式乡村玻璃木门（参考庭院图与厨房图：上半部 6 格采光玻璃 + 下半部复古木凹板）
      const stile = 0.095;
      const midRailY = -doorH * 0.08;
      const lowerH = doorH / 2 + midRailY;
      const upperH = doorH - lowerH - stile;

      // 左右门梃 + 顶梃 + 中梃 + 底梃
      mkBar(doorGroup, doorT, doorH, stile, 0, 0, stile / 2, sashMat);
      mkBar(doorGroup, doorT, doorH, stile, 0, 0, doorW - stile / 2, sashMat);
      mkBar(doorGroup, doorT, stile, doorW, 0, doorH / 2 - stile / 2, doorW / 2, sashMat);
      mkBar(doorGroup, doorT, 0.11, doorW, 0, midRailY, doorW / 2, sashMat);
      mkBar(doorGroup, doorT, 0.14, doorW, 0, -doorH / 2 + 0.07, doorW / 2, sashMat);

      // 下部实木凹板
      const lowerPanelH = Math.max(0.2, lowerH - 0.14);
      mkBar(doorGroup, doorT * 0.55, lowerPanelH, doorW - stile * 1.8, 0, -doorH / 2 + 0.14 + lowerPanelH / 2, doorW / 2, frameMat);

      // 上部 2×3 窗格 + 透明玻璃
      const glassCenterY = midRailY + 0.055 + upperH / 2;
      mkBar(doorGroup, doorT * 0.65, upperH, 0.024, 0, glassCenterY, doorW / 2, sashMat);
      for (const f of [-1 / 6, 1 / 6]) {
        mkBar(doorGroup, doorT * 0.65, 0.024, doorW - stile * 1.8, 0, glassCenterY + upperH * f, doorW / 2, sashMat);
      }
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(doorW - stile * 1.7, upperH - 0.02), this.mats.glass);
      glass.rotation.y = Math.PI / 2;
      glass.position.set(0, glassCenterY, doorW / 2);
      glass.castShadow = false;
      doorGroup.add(glass);
    } else {
      // 室内乡村实木双凹槽门
      mkBar(doorGroup, doorT, doorH, doorW, 0, 0, doorW / 2, sashMat);
      mkBar(doorGroup, doorT + 0.012, doorH * 0.32, doorW - 0.22, 0, doorH * 0.22, doorW / 2, frameMat);
      mkBar(doorGroup, doorT + 0.012, doorH * 0.36, doorW - 0.22, 0, -doorH * 0.22, doorW / 2, frameMat);
    }

    // 复古黄铜执手（内外双面）
    for (const side of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), this.mats.brass);
      knob.position.set(side * (doorT / 2 + 0.036), -0.05, doorW - 0.11);
      doorGroup.add(knob);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.04, 8), this.mats.brass);
      neck.rotation.z = Math.PI / 2;
      neck.position.set(side * (doorT / 2 + 0.016), -0.05, doorW - 0.11);
      doorGroup.add(neck);
    }

    doorGroup.traverse((child) => {
      child.userData.doorOpeningId = o.id;
    });
    pivot.add(doorGroup);
    pivot.rotation.y = this.doorOpenAngle;
    this.doorPivots.set(o.id, pivot);
    this.doorTargets.set(o.id, this.doorOpenAngle);
    this.doorColliders.set(o.id, {
      cx: c.x,
      cz: c.z,
      hw: w.thickness / 2 + 0.04,
      hd: o.width / 2,
      rot: angle,
    });
    g.add(pivot);
    this.group.add(g);
  }

  // ---- 地板 ----

  private buildFloor(f: HouseData['floors'][number]) {
    const shape = new THREE.Shape(f.poly.map((p) => new THREE.Vector2(p.x, p.z)));
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    const mat = this.mats[f.material].clone();
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / 1.8, uv.getY(i) / 1.8);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = f.y;
    mesh.receiveShadow = true;
    mesh.userData = { houseKind: 'floor', floorId: f.id };
    this.group.add(mesh);
  }

  // ---- 屋顶：双坡陶瓦屋顶 + 檐下外露椽头 + 南坡乡村老虎窗 + 石烟囱 ----

  private buildRoof(data: HouseData) {
    const spec = data.roof!;
    if (data.walls.length === 0) return;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const w of data.walls) {
      for (const p of [w.a, w.b]) {
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
      }
    }
    const w = maxX - minX + spec.eave * 2;
    const d = maxZ - minZ + spec.eave * 2;
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const wallH = (data.walls[0]?.height ?? 3.1) + this.secondFloorH;
    const alongX = w >= d;
    const spanW = alongX ? d : w;
    const spanL = alongX ? w : d;
    const ridgeH = (spanW / 2) * Math.tan(THREE.MathUtils.degToRad(spec.pitchDeg));

    const slopeLen = Math.hypot(spanW / 2, ridgeH) + 0.14;
    const slopeGeo = new THREE.BoxGeometry(spanL + 0.24, 0.13, slopeLen);
    const mat = tiledMat(this.mats[spec.material], spanL, slopeLen, 1.25);
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(slopeGeo, mat);
      const half = spanW / 4;
      const midY = wallH + ridgeH / 2;
      if (alongX) {
        slope.position.set(cx, midY, cz + side * half);
        slope.rotation.x = side * Math.atan2(ridgeH, spanW / 2);
      } else {
        slope.position.set(cx + side * half, midY, cz);
        slope.rotation.x = side * Math.atan2(ridgeH, spanW / 2);
        slope.rotation.y = Math.PI / 2;
      }
      slope.castShadow = slope.receiveShadow = true;
      this.roofGroup.add(slope);
    }

    const gableMat = tiledMat(this.mats.plaster, spanW, ridgeH, 2.2);
    gableMat.side = THREE.DoubleSide;
    const gableShape = new THREE.Shape([
      new THREE.Vector2(-spanW / 2, 0),
      new THREE.Vector2(spanW / 2, 0),
      new THREE.Vector2(0, ridgeH),
    ]);
    const gableGeo = new THREE.ShapeGeometry(gableShape);
    for (const side of [-1, 1]) {
      const gable = new THREE.Mesh(gableGeo, gableMat);
      if (alongX) {
        gable.position.set(cx + side * (spanL / 2 - spec.eave), wallH, cz);
        gable.rotation.y = Math.PI / 2;
      } else {
        gable.position.set(cx, wallH, cz + side * (spanL / 2 - spec.eave));
        if (side === -1) gable.rotation.y = Math.PI;
      }
      gable.castShadow = true;
      gable.receiveShadow = true;
      this.roofGroup.add(gable);
    }

    const fasciaMat = this.mats.woodDark;
    const eaveY = wallH + 0.02;
    const mkFascia = (len: number, x: number, z: number, rotY: number) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 0.055), fasciaMat);
      f.position.set(x, eaveY, z);
      f.rotation.y = rotY;
      f.castShadow = true;
      this.roofGroup.add(f);
    };

    if (alongX) {
      mkFascia(spanL + 0.24, cx, cz - spanW / 2, 0);
      mkFascia(spanL + 0.24, cx, cz + spanW / 2, 0);
      const rafterGeo = new THREE.BoxGeometry(0.09, 0.12, 0.44);
      const rafterCount = Math.floor(spanL / 0.88);
      for (let i = 0; i <= rafterCount; i++) {
        const rx = cx - spanL / 2 + 0.25 + (i / rafterCount) * (spanL - 0.5);
        for (const side of [-1, 1]) {
          const r = new THREE.Mesh(rafterGeo, fasciaMat);
          r.position.set(rx, wallH - 0.06, cz + side * (spanW / 2 - 0.14));
          r.castShadow = true;
          this.roofGroup.add(r);
        }
      }
      const ridgeCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, spanL + 0.26, 12, 1, false, 0, Math.PI),
        tiledMat(this.mats.roofTile, spanL, 0.3, 1.0),
      );
      ridgeCap.rotation.z = Math.PI / 2;
      ridgeCap.position.set(cx, wallH + ridgeH + 0.04, cz);
      ridgeCap.castShadow = true;
      this.roofGroup.add(ridgeCap);

      // 大户型南坡对称双老虎窗，更具法式庄园气派
      this.buildDormer(cx - 2.6, wallH + ridgeH * 0.42, cz + spanW * 0.27);
      this.buildDormer(cx + 2.8, wallH + ridgeH * 0.42, cz + spanW * 0.27);
    } else {
      mkFascia(spanW + 0.24, cx, cz - spanL / 2, Math.PI / 2);
      mkFascia(spanW + 0.24, cx, cz + spanL / 2, Math.PI / 2);
      const ridgeCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, spanL + 0.26, 12, 1, false, 0, Math.PI),
        tiledMat(this.mats.roofTile, spanL, 0.3, 1.0),
      );
      ridgeCap.rotation.x = Math.PI / 2;
      ridgeCap.position.set(cx, wallH + ridgeH + 0.04, cz);
      ridgeCap.castShadow = true;
      this.roofGroup.add(ridgeCap);
    }

    // 石砌烟囱（位于西墙暖炉正上方穿出屋顶，建筑逻辑完全统一）
    const chimneyMat = tiledMat(this.mats.stoneBase, 0.8, 2.8, 1.2);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.8, 0.76), chimneyMat);
    chimney.position.set(minX + 0.48, wallH + ridgeH * 0.55, cz);
    chimney.castShadow = true;
    chimney.receiveShadow = true;
    this.roofGroup.add(chimney);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.92), chimneyMat);
    cap.position.set(chimney.position.x, chimney.position.y + 1.44, chimney.position.z);
    cap.castShadow = true;
    this.roofGroup.add(cap);

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.38, 12), this.mats.terracotta);
    pot.position.set(chimney.position.x, chimney.position.y + 1.68, chimney.position.z);
    pot.castShadow = true;
    this.roofGroup.add(pot);
  }

  /** 南坡阁楼老虎窗（奶油灰泥侧墙 + 双坡陶瓦小顶 + 半开多格木窗） */
  private buildDormer(x: number, y: number, z: number) {
    const dormer = new THREE.Group();
    const dw = 1.35, dh = 1.15, dd = 1.45;
    const wallMat = tiledMat(this.mats.plaster, 1.4, 1.2, 2.0);
    const tileMat = tiledMat(this.mats.roofTile, 1.5, 1.0, 1.1);

    // 主体箱体（伸入主屋顶）
    const body = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, dd), wallMat);
    body.position.set(0, dh / 2, -dd / 2 + 0.3);
    body.castShadow = true;
    body.receiveShadow = true;
    dormer.add(body);

    // 小双坡屋顶
    const dRidge = 0.48;
    const sLen = Math.hypot(dw / 2 + 0.14, dRidge);
    const ang = Math.atan2(dRidge, dw / 2 + 0.14);
    for (const side of [-1, 1]) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(sLen, 0.08, dd + 0.35), tileMat);
      sl.position.set(side * (dw / 4 + 0.05), dh + dRidge / 2, -dd / 2 + 0.38);
      sl.rotation.z = -side * ang;
      sl.castShadow = true;
      dormer.add(sl);
    }

    // 小山墙三角
    const tri = new THREE.Shape([
      new THREE.Vector2(-dw / 2, 0),
      new THREE.Vector2(dw / 2, 0),
      new THREE.Vector2(0, dRidge),
    ]);
    const triMesh = new THREE.Mesh(new THREE.ShapeGeometry(tri), wallMat);
    triMesh.position.set(0, dh, 0.31);
    dormer.add(triMesh);

    // 老虎窗深色木框 + 暗色玻璃内衬 + 敞开双扇格窗
    const winW = 0.88, winH = 0.78;
    const fz = 0.32;
    const frameBack = new THREE.Mesh(
      new THREE.PlaneGeometry(winW, winH),
      new THREE.MeshStandardMaterial({ color: 0x241e18, roughness: 0.9 }),
    );
    frameBack.position.set(0, dh * 0.52, fz);
    dormer.add(frameBack);

    const mkD = (sx: number, sy: number, sz: number, px: number, py: number, pz: number, mat = this.mats.woodDark) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      m.position.set(px, py, pz);
      m.castShadow = true;
      dormer.add(m);
    };
    mkD(winW + 0.1, 0.06, 0.08, 0, dh * 0.52 + winH / 2, fz + 0.02);
    mkD(winW + 0.16, 0.06, 0.12, 0, dh * 0.52 - winH / 2, fz + 0.04);
    mkD(0.06, winH, 0.08, -winW / 2, dh * 0.52, fz + 0.02);
    mkD(0.06, winH, 0.08, winW / 2, dh * 0.52, fz + 0.02);

    // 两扇微开小木格窗
    for (const [side, deg] of [[-1, -35], [1, 42]] as const) {
      const sp = new THREE.Group();
      sp.position.set(side * (winW / 2 - 0.03), dh * 0.52, fz + 0.03);
      sp.rotation.y = THREE.MathUtils.degToRad(deg);
      const sw = winW / 2 - 0.04;
      const sx = -side * (sw / 2);
      const bar = (bx: number, by: number, bz: number, px: number, py: number) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(bx, by, bz), this.mats.wood);
        b.position.set(px, py, 0);
        sp.add(b);
      };
      bar(sw, 0.03, 0.03, sx, winH / 2 - 0.03);
      bar(sw, 0.03, 0.03, sx, -winH / 2 + 0.03);
      bar(0.03, winH - 0.04, 0.03, -side * 0.015, 0);
      bar(0.03, winH - 0.04, 0.03, -side * (sw - 0.015), 0);
      bar(sw - 0.04, 0.018, 0.02, sx, 0);
      bar(0.018, winH - 0.06, 0.02, sx, 0);
      dormer.add(sp);
    }

    dormer.position.set(x, y, z);
    this.roofGroup.add(dormer);
  }
}
