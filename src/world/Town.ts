import * as THREE from 'three';
import type { Terrain } from './Terrain';
import type { MaterialSet } from './Materials';
import type { AssetManager } from '../core/AssetManager';
import type { Collider } from '../building/HouseBuilder';

interface HouseSpec {
  name: string;
  theme: 'florist' | 'bakery' | 'manor' | 'workshop' | 'tavern' | 'tailor' | 'furniture' | 'boutique';
  x: number;
  z: number;
  rotY: number;
  w: number;
  d: number;
  h: number;
  floors: 1 | 2;
  wallColor: number;
  roofColor: number;
  shutterColor: number;
  awningColor?: number;
  balcony?: boolean;
  timberFrame?: boolean;
}

/**
 * 立体山城海滨小镇（扩建至 14 栋风格迥异、可走入的精装建筑 + 重庆上下山路感阶梯步道与石砌挡土墙）：
 * - 下层滨海商业街（y=0m）：8 栋海滨商铺与邻居家 + 东西向 110m 商业石板大道
 * - 中层半山台地（y≈3.8~5.0m）：4 栋依山而建的半山洋房/茶社/画室 + 半山观海石板步栈道与挡土墙
 * - 上层山脊观海台（y≈8.2~9.8m）：2 栋山顶观海民宿/书院 + 山顶石砌观海平台 + 4 条带铁艺扶手与暖光灯柱的山城石阶
 * - 每栋建筑自带 3.4m 深石砌堡坎基础，依山就势零悬空；室内全套精装开启 28m 距离智能剔除，稳跑流畅高帧率
 */
export class Town {
  group = new THREE.Group();
  colliders: Collider[] = [];
  private lampMaterials: THREE.MeshStandardMaterial[] = [];
  private windowMaterials: THREE.MeshStandardMaterial[] = [];
  private houseInteriors: Array<{ group: THREE.Group; x: number; z: number }> = [];
  private fountainUniforms: { uT: { value: number } } | null = null;
  private fountainDrops: THREE.Mesh[] = [];

  constructor(private terrain: Terrain, private mats: MaterialSet, private assets?: AssetManager) {}

  build() {
    this.buildVillageRoadAndPlaza();
    this.buildFountain(0, 25);

    // 重庆山城式上下山路石阶、半山横街与山顶观海台
    this.buildHillsideTerracesAndStairs();
    // 欧式小镇灵魂美化：山顶石砌钟楼、半山花藤拱门、街巷爱迪生暖金串灯、临街鲜花市集与露天咖啡座
    this.buildTownLandmarksAndStreetLife();

    const benches: Array<[number, number, number]> = [
      [-4.4, 22.2, 0.72],
      [4.4, 22.2, -0.72],
      [-4.4, 27.8, Math.PI - 0.72],
      [4.4, 27.8, -Math.PI + 0.72],
    ];
    for (const [bx, bz, rot] of benches) this.buildBench(bx, bz, rot);

    const lamps: Array<[number, number]> = [
      [-6.5, 22.6], [6.5, 22.6],
      [-15, 22.4], [15, 22.4],
      [-26, 22.4], [26, 22.4],
      [-38, 22.4], [38, 22.4],
      [-50, 22.4], [50, 22.4],
      [-6.5, 27.4], [6.5, 27.4],
      [-31, 27.4],
      // 半山步栈道与山顶观海台暖光路灯
      [-28, -14.5], [-10, -15.5], [10, -15.5], [28, -14.5],
      [-8, -36.5], [8, -36.5],
    ];
    for (const [lx, lz] of lamps) this.buildStreetLamp(lx, lz);

    const houses: HouseSpec[] = [
      // === 下层滨海核心街区（y = 0） ===
      {
        name: '花艺小屋', theme: 'florist',
        x: -22, z: 14, rotY: 0.32,
        w: 8.6, d: 6.8, h: 3.4, floors: 1,
        wallColor: 0xf2e8d2, roofColor: 0xa65840, shutterColor: 0x557350,
        awningColor: 0xb8685c,
      },
      {
        name: '法式烘焙坊', theme: 'bakery',
        x: 23, z: 13.5, rotY: -0.35,
        w: 8.8, d: 6.8, h: 3.4, floors: 1,
        wallColor: 0xdce4e6, roofColor: 0x825042, shutterColor: 0x465e70,
        awningColor: 0x527084,
      },
      {
        name: '橡木乡间酒馆', theme: 'tavern',
        x: -21, z: 31.5, rotY: 2.92,
        w: 10.6, d: 7.6, h: 5.6, floors: 2,
        wallColor: 0xeadcc0, roofColor: 0x743c2e, shutterColor: 0x4a362a,
        awningColor: 0x7e382e, timberFrame: true,
      },
      {
        name: '法式高定裁缝店', theme: 'tailor',
        x: -36.5, z: 15.8, rotY: 0.16,
        w: 9.2, d: 7.2, h: 5.5, floors: 2,
        wallColor: 0xf0eadc, roofColor: 0x3b4859, shutterColor: 0x6a3238,
        awningColor: 0x743038, balcony: true,
      },
      {
        name: '胡桃木家居馆', theme: 'furniture',
        x: 36.5, z: 15.5, rotY: -0.18,
        w: 10.2, d: 7.4, h: 5.6, floors: 2,
        wallColor: 0xe9e1d2, roofColor: 0x664838, shutterColor: 0x523a2c,
        awningColor: 0x825c42, timberFrame: true,
      },
      {
        name: '巴黎精品服装店', theme: 'boutique',
        x: -35.5, z: 32.0, rotY: 2.98,
        w: 9.4, d: 7.2, h: 5.4, floors: 2,
        wallColor: 0xe3eae0, roofColor: 0x456860, shutterColor: 0x486258,
        awningColor: 0xb88e56, balcony: true,
      },
      {
        name: '海风独立书屋', theme: 'manor',
        x: 50.5, z: 15.2, rotY: -0.25,
        w: 9.0, d: 7.0, h: 5.4, floors: 2,
        wallColor: 0xece4d4, roofColor: 0x4e606e, shutterColor: 0x465b68,
        awningColor: 0x5c7c72, balcony: true,
      },
      {
        name: '海港焙煎咖啡馆', theme: 'bakery',
        x: -50.5, z: 15.6, rotY: 0.24,
        w: 9.0, d: 7.0, h: 5.2, floors: 2,
        wallColor: 0xf2e4d4, roofColor: 0x8c4c3c, shutterColor: 0x5a4434,
        awningColor: 0x9c5644, timberFrame: true,
      },

      // === 中层半山台地街区（y ≈ 3.8~5.0m，重庆山城错落层次） ===
      {
        name: '樱粉半山洋房', theme: 'manor',
        x: -20, z: -21, rotY: 0.22,
        w: 9.4, d: 7.4, h: 5.7, floors: 2,
        wallColor: 0xefded6, roofColor: 0x55626e, shutterColor: 0x5f7280,
        balcony: true,
      },
      {
        name: '原木石砌山居工坊', theme: 'workshop',
        x: 22, z: -20, rotY: -0.24,
        w: 9.2, d: 7.0, h: 5.4, floors: 2,
        wallColor: 0xebe3d2, roofColor: 0x98543a, shutterColor: 0x5c4a3a,
        timberFrame: true,
      },
      {
        name: '山城云端茶社', theme: 'florist',
        x: -36, z: -24, rotY: 0.34,
        w: 9.0, d: 7.0, h: 5.4, floors: 2,
        wallColor: 0xeee6d6, roofColor: 0x5c4a3e, shutterColor: 0x4e6b58,
        awningColor: 0x627c68, balcony: true,
      },
      {
        name: '悬崖观海画室', theme: 'boutique',
        x: 38, z: -23, rotY: -0.34,
        w: 9.2, d: 7.0, h: 5.5, floors: 2,
        wallColor: 0xe6eae4, roofColor: 0x465d68, shutterColor: 0x506874,
        awningColor: 0xa87c54, balcony: true,
      },

      // === 上层山脊观海台街区（y ≈ 8.2~9.8m，登高望海） ===
      {
        name: '山顶钟楼书院', theme: 'furniture',
        x: -15, z: -43, rotY: 0.14,
        w: 10.0, d: 7.4, h: 5.8, floors: 2,
        wallColor: 0xf0e6d2, roofColor: 0x7a4236, shutterColor: 0x4d3a2c,
        balcony: true, timberFrame: true,
      },
      {
        name: '半山观景海宿', theme: 'manor',
        x: 16, z: -42, rotY: -0.16,
        w: 9.8, d: 7.4, h: 5.7, floors: 2,
        wallColor: 0xe8e2d8, roofColor: 0x445a64, shutterColor: 0x526b6e,
        awningColor: 0x7e5446, balcony: true,
      },
    ];
    for (const spec of houses) this.buildWalkableTownHouse(spec);
  }

  /** 重庆山城特色：多级石砌石阶步道、半山挡土墙步栈道与山顶观海石台 */
  private buildHillsideTerracesAndStairs() {
    // 1. 4 条精准贴合坡面起点的真实石砌台阶步道（带连续锻铁斜扶手）
    this.buildMountainStaircase(-14.5, -9.8, -14.5, -23.0, 2.5);
    this.buildMountainStaircase(14.5, -9.8, 14.5, -23.0, 2.5);
    this.buildMountainStaircase(-9.5, -26.0, -9.5, -42.0, 2.3);
    this.buildMountainStaircase(9.5, -26.0, 9.5, -42.0, 2.3);

    // 2. 中层半山石板横街（贯通东西半山洋房、茶社与画室，南缘砌筑重庆特色堡坎石挡土墙与铁艺栏杆）
    this.buildTerracePromenade(-40, -15.5, 42, -15.5, 3.0);

    // 3. 上层山顶观海石砌广场（俯瞰全镇、游乐园与蔚蓝海湾）
    this.buildMountainLookout(0, -37.5, 18.0, 5.6);
  }

  private buildMountainStaircase(x0: number, z0: number, x1: number, z1: number, width: number) {
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(16, Math.round(dist * 1.9));
    const dx = (x1 - x0) / steps;
    const dz = (z1 - z0) / steps;
    const rotY = Math.atan2(x1 - x0, z1 - z0);
    const treadDepth = dist / steps + 0.06;

    const stepMat = this.mats.cobble.clone();
    for (const k of ['map', 'normalMap', 'roughnessMap'] as const) {
      const t = stepMat[k];
      if (t) {
        stepMat[k] = t.clone();
        stepMat[k]!.repeat.set(0.85, 0.25);
        stepMat[k]!.needsUpdate = true;
      }
    }
    const curbMat = this.mats.stoneBase;
    const perpX = Math.cos(rotY) * (width / 2 + 0.14);
    const perpZ = -Math.sin(rotY) * (width / 2 + 0.14);

    let prevPostPos: [THREE.Vector3, THREE.Vector3] | null = null;

    for (let i = 0; i <= steps; i++) {
      const sx = x0 + dx * i;
      const sz = z0 + dz * i;
      const sy = this.terrain.groundAt(sx, sz);

      const step = new THREE.Mesh(new THREE.BoxGeometry(width, 0.34, treadDepth), stepMat);
      step.position.set(sx, sy - 0.04, sz);
      step.rotation.y = rotY;
      step.receiveShadow = true;
      this.group.add(step);

      if (i % 2 === 0) {
        for (const side of [-1, 1]) {
          const cx = sx + side * perpX;
          const cz = sz + side * perpZ;
          const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, treadDepth * 2.15), curbMat);
          curb.position.set(cx, sy + 0.08, cz);
          curb.rotation.y = rotY;
          this.group.add(curb);
        }
      }

      if (i % 6 === 0 || i === steps) {
        const curPair: [THREE.Vector3, THREE.Vector3] = [
          new THREE.Vector3(sx - perpX, sy + 0.94, sz - perpZ),
          new THREE.Vector3(sx + perpX, sy + 0.94, sz + perpZ),
        ];
        for (let sIdx = 0; sIdx < 2; sIdx++) {
          const pt = curPair[sIdx];
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.92, 6), this.mats.wroughtIron);
          post.position.set(pt.x, pt.y - 0.44, pt.z);
          this.group.add(post);

          if (prevPostPos) {
            const p0 = prevPostPos[sIdx];
            const railLen = p0.distanceTo(pt);
            const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, railLen, 6), this.mats.wroughtIron);
            rail.position.copy(p0).add(pt).multiplyScalar(0.5);
            rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pt.clone().sub(p0).normalize());
            this.group.add(rail);
          }
        }
        prevPostPos = curPair;
      }
    }
  }

  private buildTerracePromenade(x0: number, z0: number, x1: number, z1: number, width: number) {
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const segs = Math.ceil(dist / 3.4);
    const dx = (x1 - x0) / segs;
    const dz = (z1 - z0) / segs;
    const deckMat = this.mats.cobble.clone();
    for (const k of ['map', 'normalMap', 'roughnessMap'] as const) {
      const t = deckMat[k];
      if (t) {
        deckMat[k] = t.clone();
        deckMat[k]!.repeat.set(1.2, 1.0);
        deckMat[k]!.needsUpdate = true;
      }
    }

    for (let i = 0; i < segs; i++) {
      const cx = x0 + dx * (i + 0.5);
      const cz = z0 + dz * (i + 0.5);
      const gy = this.terrain.groundAt(cx, cz);

      // 步栈道石板路面 + 南向石砌堡坎挡土墙
      const slab = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(dx) + 0.16, 0.22, width), deckMat);
      slab.position.set(cx, gy + 0.04, cz);
      slab.receiveShadow = true;
      this.group.add(slab);

      const wall = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(dx) + 0.16, 2.4, 0.42), this.mats.stoneBase);
      wall.position.set(cx, gy - 1.05, cz + width / 2 - 0.12);
      wall.castShadow = wall.receiveShadow = true;
      this.group.add(wall);

      // 观海侧铁艺护栏（在两条上山阶梯口留出通道）
      const atStair = Math.abs(cx + 14.5) < 2.2 || Math.abs(cx - 14.5) < 2.2;
      if (!atStair) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(dx) + 0.08, 0.05, 0.05), this.mats.wroughtIron);
        rail.position.set(cx, gy + 0.92, cz + width / 2 - 0.12);
        this.group.add(rail);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.92, 6), this.mats.wroughtIron);
        post.position.set(cx, gy + 0.46, cz + width / 2 - 0.12);
        this.group.add(post);
      }
    }
  }

  private buildMountainLookout(cx: number, cz: number, w: number, d: number) {
    const gy = this.terrain.groundAt(cx, cz);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), this.mats.cobble);
    deck.position.set(cx, gy + 0.06, cz);
    deck.receiveShadow = true;
    this.group.add(deck);

    // 深厚石砌挡土堡坎底座
    const retain = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 3.6, d + 0.2), this.mats.stoneBase);
    retain.position.set(cx, gy - 1.8, cz);
    retain.castShadow = retain.receiveShadow = true;
    this.group.add(retain);

    // 观海石栏杆 + 2 张观海实木长椅
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.12, 0.26), this.mats.stoneBase);
    rail.position.set(cx, gy + 0.96, cz + d / 2 - 0.16);
    this.group.add(rail);
    for (let x = -w / 2 + 1.0; x <= w / 2 - 1.0; x += 2.2) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.88, 0.18), this.mats.stoneBase);
      bal.position.set(cx + x, gy + 0.5, cz + d / 2 - 0.16);
      this.group.add(bal);
    }
    this.buildBench(cx - 3.6, cz + 0.6, 0);
    this.buildBench(cx + 3.6, cz + 0.6, 0);
  }

  /** 欧式小镇全面美化：山顶石砌钟楼地标 + 半山石砌花藤拱门 + 街巷暖金串灯 + 鲜花果蔬集市摊 + 露天咖啡座 */
  private buildTownLandmarksAndStreetLife() {
    this.buildClockTower(0, -47.0);
    this.buildStoneArchway(-14.5, -9.8);
    this.buildStoneArchway(14.5, -9.8);

    const stringPairs: Array<[[number, number], [number, number]]> = [
      [[-26, 22.4], [-15, 22.4]],
      [[-15, 22.4], [-6.5, 22.6]],
      [[-6.5, 22.6], [6.5, 22.6]],
      [[6.5, 22.6], [15, 22.4]],
      [[15, 22.4], [26, 22.4]],
      [[-28, -14.5], [-10, -15.5]],
      [[-10, -15.5], [10, -15.5]],
      [[10, -15.5], [28, -14.5]],
    ];
    for (const [a, b] of stringPairs) {
      this.buildFestoonLights(a[0], a[1], b[0], b[1]);
    }

    this.buildMarketStall(-11.8, 21.8, 0.14, 0xb66054, 'flowers');
    this.buildMarketStall(11.8, 21.8, -0.14, 0x4b7488, 'produce');

    const plazaPots: Array<[string, number, number, number, number]> = [
      ['planter_pot_clay', -6.3, 21.6, 0.2, 1.05],
      ['planter_pot_clay', 6.3, 21.6, -0.3, 1.05],
      ['planter_pot_clay', -6.3, 28.4, 0.5, 1.05],
      ['planter_pot_clay', 6.3, 28.4, -0.4, 1.05],
      ['potted_plant_02', -5.4, 21.2, 0.1, 1.0],
      ['potted_plant_04', 5.4, 21.2, 0.6, 1.0],
      ['outdoor_table_chair_set_01', -18.5, 20.5, 0.28, 0.96],
      ['outdoor_table_chair_set_01', 19.2, 20.4, -0.32, 0.96],
      ['outdoor_table_chair_set_01', -28.5, 27.6, 0.15, 0.96],
      ['outdoor_table_chair_set_01', -43.5, 21.2, 0.2, 0.96],
      ['outdoor_table_chair_set_01', 43.2, 21.0, -0.22, 0.96],
      ['wine_barrel_01', -15.2, 28.2, 0.4, 0.95],
      ['wooden_crate_01', 15.0, 21.4, 0.3, 0.92],
      ['potted_plant_01', -14.5, -14.8, 0.3, 1.0],
      ['potted_plant_02', 14.5, -14.8, -0.2, 1.0],
    ];
    for (const [asset, x, z, ry, sc] of plazaPots) {
      const gy = this.terrain.groundAt(x, z);
      this.putAsset(this.group, asset, x, z, ry, sc, gy + 0.04);
    }
  }

  private buildClockTower(x: number, z: number) {
    const gy = this.terrain.groundAt(x, z);
    const t = new THREE.Group();
    const plaster = this.mats.plaster.clone();
    plaster.color.setHex(0xf1eadb);
    const copper = new THREE.MeshStandardMaterial({ color: 0x457066, roughness: 0.46, metalness: 0.52 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(5.0, 6.2, 5.0), this.mats.stoneBase);
    base.position.y = 1.4;
    base.castShadow = base.receiveShadow = true;
    t.add(base);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.4, 4.2), plaster);
    shaft.position.y = 7.6;
    shaft.castShadow = shaft.receiveShadow = true;
    t.add(shaft);

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.32, 4.65), this.mats.stoneBase);
    cornice.position.y = 10.9;
    t.add(cornice);

    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6, emissive: new THREE.Color(0xffd284), emissiveIntensity: 0.65, roughness: 0.3,
    });
    this.lampMaterials.push(faceMat);
    const rimMat = this.mats.brass;
    const handMat = this.mats.wroughtIron;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const cg = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 24), rimMat);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.92, 24), faceMat);
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 0.03), handMat);
      h1.position.set(0, 0.22, 0.03);
      const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.03), handMat);
      h2.rotation.z = -1.1;
      h2.position.set(0.26, 0.12, 0.04);
      cg.add(rim, face, h1, h2);
      cg.position.set(Math.sin(a) * 2.14, 9.1, Math.cos(a) * 2.14);
      cg.rotation.y = a;
      t.add(cg);
    }

    const spire = new THREE.Mesh(new THREE.ConeGeometry(3.25, 4.6, 4), copper);
    spire.rotation.y = Math.PI / 4;
    spire.position.y = 13.35;
    spire.castShadow = true;
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 1.4, 8), this.mats.brass);
    finial.position.y = 16.1;
    t.add(spire, finial);

    t.position.set(x, gy, z);
    this.group.add(t);
    this.colliders.push({ cx: x, cz: z, hw: 2.6, hd: 2.6, rot: 0 });
  }

  private buildStoneArchway(x: number, z: number) {
    const gy = this.terrain.groundAt(x, z);
    const a = new THREE.Group();
    for (const sx of [-1.55, 1.55]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.0, 0.46), this.mats.stoneBase);
      pillar.position.set(sx, 1.5, 0);
      pillar.castShadow = pillar.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.58), this.mats.stoneBase);
      cap.position.set(sx, 3.06, 0);
      a.add(pillar, cap);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.22, 0.34), this.mats.woodDark);
    beam.position.set(0, 3.24, 0);
    beam.castShadow = true;
    a.add(beam);

    const ivy = this.assets?.instance('ivy');
    if (ivy) {
      ivy.position.set(0, 3.2, 0);
      ivy.scale.setScalar(1.35);
      a.add(ivy);
    }
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfff2cc, emissive: new THREE.Color(0xffb854), emissiveIntensity: 1.5, roughness: 0.2,
    });
    this.lampMaterials.push(lanternMat);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.22, 6), lanternMat);
    lamp.position.set(0, 2.86, 0);
    a.add(lamp);

    a.position.set(x, gy, z);
    this.group.add(a);
  }

  private buildFestoonLights(x0: number, z0: number, x1: number, z1: number) {
    const y0 = this.terrain.groundAt(x0, z0) + 3.55;
    const y1 = this.terrain.groundAt(x1, z1) + 3.55;
    const pts: THREE.Vector3[] = [];
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff4d4, emissive: new THREE.Color(0xffbe55), emissiveIntensity: 1.6, roughness: 0.2,
    });
    this.lampMaterials.push(bulbMat);

    const segs = 10;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const sag = Math.sin(t * Math.PI) * 0.58;
      const p = new THREE.Vector3(
        THREE.MathUtils.lerp(x0, x1, t),
        THREE.MathUtils.lerp(y0, y1, t) - sag,
        THREE.MathUtils.lerp(z0, z1, t),
      );
      pts.push(p);
      if (i > 0 && i < segs && i % 2 === 1) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), bulbMat);
        bulb.position.copy(p).add(new THREE.Vector3(0, -0.07, 0));
        this.group.add(bulb);
      }
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.012, 4, false), this.mats.wroughtIron);
    this.group.add(wire);
  }

  private buildMarketStall(x: number, z: number, rotY: number, awningHex: number, kind: 'flowers' | 'produce') {
    const gy = this.terrain.groundAt(x, z);
    const m = new THREE.Group();

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.88, 1.05), this.mats.wood);
    counter.position.y = 0.44;
    counter.castShadow = counter.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.08, 1.18), this.mats.woodDark);
    top.position.y = 0.91;
    m.add(counter, top);

    for (const [px, pz] of [[-1.22, -0.46], [1.22, -0.46], [-1.22, 0.46], [1.22, 0.46]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 2.35, 8), this.mats.woodDark);
      post.position.set(px, 1.18, pz);
      post.castShadow = true;
      m.add(post);
    }

    const stripes = 7;
    const awW = 2.95;
    const sw = awW / stripes;
    const c1 = new THREE.MeshStandardMaterial({ color: awningHex, roughness: 0.84 });
    const c2 = new THREE.MeshStandardMaterial({ color: 0xf6efe0, roughness: 0.86 });
    const awG = new THREE.Group();
    for (let i = 0; i < stripes; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.05, 1.55), i % 2 === 0 ? c1 : c2);
      st.position.set(-awW / 2 + sw * (i + 0.5), 0, 0);
      st.castShadow = true;
      awG.add(st);
    }
    awG.position.set(0, 2.38, 0.06);
    awG.rotation.x = 0.22;
    m.add(awG);

    const colors = kind === 'flowers'
      ? [0xdf8aa4, 0x9b80cc, 0xf8f2dc, 0xe8a864, 0x7aa466]
      : [0xe69438, 0xc84836, 0x74a442, 0xe8c448, 0x86549c];
    for (let i = 0; i < 5; i++) {
      const bx = -0.96 + i * 0.48;
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.55), this.mats.woodDark);
      crate.position.set(bx, 1.02, 0.04);
      const goods = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.18, 1),
        new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.78 }),
      );
      goods.scale.set(1.0, 0.65, 1.2);
      goods.position.set(bx, 1.14, 0.04);
      m.add(crate, goods);
    }

    m.position.set(x, gy, z);
    m.rotation.y = rotY;
    this.group.add(m);
    this.colliders.push({ cx: x, cz: z, hw: 1.4, hd: 0.65, rot: rotY });
  }

  private putAsset(g: THREE.Group, name: string, lx: number, lz: number, ry = 0, sc = 1, ly = 0.12) {
    const inst = this.assets?.instance(name);
    if (!inst) return null;
    inst.position.set(lx, ly, lz);
    inst.rotation.y = ry;
    inst.scale.multiplyScalar(sc);
    inst.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; }
    });
    g.add(inst);
    return inst;
  }

  private buildVillageRoadAndPlaza() {
    const g = this.group;
    const roadMat = this.mats.cobble.clone();
    for (const k of ['map', 'normalMap', 'roughnessMap'] as const) {
      const t = roadMat[k];
      if (t) {
        roadMat[k] = t.clone();
        roadMat[k]!.repeat.set(3.5, 3.5);
        roadMat[k]!.needsUpdate = true;
      }
    }

    const py = this.terrain.groundAt(0, 25);
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.8, 0.12, 36), roadMat);
    plaza.position.set(0, py + 0.04, 25);
    plaza.receiveShadow = true;
    g.add(plaza);

    const curb = new THREE.Mesh(
      new THREE.TorusGeometry(6.55, 0.12, 8, 40),
      new THREE.MeshStandardMaterial({ color: 0xd4ccbc, roughness: 0.86 }),
    );
    curb.rotation.x = Math.PI / 2;
    curb.position.set(0, py + 0.09, 25);
    curb.receiveShadow = true;
    g.add(curb);

    const streetMat = this.mats.cobble.clone();
    for (const k of ['map', 'normalMap', 'roughnessMap'] as const) {
      const t = streetMat[k];
      if (t) {
        streetMat[k] = t.clone();
        streetMat[k]!.repeat.set(11.0, 1.0);
        streetMat[k]!.needsUpdate = true;
      }
    }
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(56, 0.08, 3.8), streetMat);
      strip.position.set(side * 34.2, py + 0.035, 25);
      strip.receiveShadow = true;
      g.add(strip);
    }
  }

  private buildFountain(x: number, z: number) {
    const gy = this.terrain.groundAt(x, z) + 0.08;
    const f = new THREE.Group();
    const stone = this.mats.stoneBase.clone();
    stone.color.setHex(0xdfd7c6);
    stone.roughness = 0.84;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.22, 10, 28), stone);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.36;
    rim.castShadow = rim.receiveShadow = true;
    f.add(rim);

    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 1.9, 0.42, 28), stone);
    wall.position.y = 0.21;
    wall.receiveShadow = true;
    f.add(wall);

    const poolFloor = new THREE.Mesh(
      new THREE.CircleGeometry(1.68, 28),
      new THREE.MeshStandardMaterial({ color: 0x355c66, roughness: 0.9 }),
    );
    poolFloor.rotation.x = -Math.PI / 2;
    poolFloor.position.y = 0.22;
    f.add(poolFloor);

    this.fountainUniforms = { uT: { value: 0 } };
    const waterMat = new THREE.ShaderMaterial({
      uniforms: this.fountainUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vUv = uv * 2.0 - 1.0;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float uT;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          float r = length(vUv);
          float w1 = sin(r * 24.0 - uT * 4.2) * 0.5 + 0.5;
          float w2 = sin((vUv.x * 14.0 + vUv.y * 11.0) + uT * 2.8) * 0.5 + 0.5;
          vec3 N = normalize(vec3(
            cos(r * 24.0 - uT * 4.2) * vUv.x * 0.16,
            1.0,
            cos(r * 24.0 - uT * 4.2) * vUv.y * 0.16
          ));
          vec3 V = normalize(cameraPosition - vW);
          float fres = 0.08 + 0.92 * pow(1.0 - max(dot(N, V), 0.0), 3.6);
          vec3 baseCol = mix(vec3(0.24, 0.62, 0.68), vec3(0.42, 0.78, 0.80), w1 * 0.4 + w2 * 0.2);
          vec3 skyRefl = vec3(0.82, 0.92, 0.98);
          vec3 col = mix(baseCol, skyRefl, clamp(fres * 0.75, 0.08, 0.82));
          float ringFoam = smoothstep(0.75, 0.98, w1) * smoothstep(0.15, 0.75, r) * 0.32;
          col = mix(col, vec3(0.96, 0.99, 1.0), ringFoam);
          gl_FragColor = vec4(col, 0.86);
        }`,
    });
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.68, 32), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.43;
    f.add(water);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.45, 16), stone);
    col.position.y = 0.85;
    col.castShadow = true;
    f.add(col);

    const bowl1 = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.28, 0.22, 18), stone);
    bowl1.position.y = 1.12;
    f.add(bowl1);

    const bowl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.16, 0.18, 16), stone);
    bowl2.position.y = 1.62;
    f.add(bowl2);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), stone);
    finial.position.y = 1.84;
    f.add(finial);

    const dropMat = new THREE.MeshBasicMaterial({ color: 0xebfaff, transparent: true, opacity: 0.76 });
    for (let i = 0; i < 16; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), dropMat);
      d.userData.phase = (i / 16) * Math.PI * 2;
      f.add(d);
      this.fountainDrops.push(d);
    }

    f.position.set(x, gy, z);
    this.group.add(f);
    this.colliders.push({ cx: x, cz: z, hw: 1.95, hd: 1.95, rot: 0 });
  }

  private buildBench(x: number, z: number, rotY: number) {
    const gy = this.terrain.groundAt(x, z) + 0.08;
    const b = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.44), this.mats.wood);
    seat.position.y = 0.44;
    seat.castShadow = seat.receiveShadow = true;
    b.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.36, 0.05), this.mats.wood);
    back.position.set(0, 0.72, -0.2);
    back.rotation.x = -0.15;
    b.add(back);

    for (const sx of [-0.66, 0.66]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.42), this.mats.wroughtIron);
      leg.position.set(sx, 0.22, 0);
      b.add(leg);
    }

    b.position.set(x, gy, z);
    b.rotation.y = rotY;
    this.group.add(b);
    this.colliders.push({ cx: x, cz: z, hw: 0.85, hd: 0.32, rot: rotY });
  }

  private buildStreetLamp(x: number, z: number) {
    const gy = this.terrain.groundAt(x, z);
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.45, 10), this.mats.wroughtIron);
    base.position.y = 0.225;
    g.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 3.1, 10), this.mats.wroughtIron);
    pole.position.y = 1.9;
    pole.castShadow = true;
    g.add(pole);

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff2cc,
      emissive: new THREE.Color(0xffb854),
      emissiveIntensity: 1.4,
      roughness: 0.22,
    });
    this.lampMaterials.push(lampMat);

    const globe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.34, 6), lampMat);
    globe.position.y = 3.58;
    g.add(globe);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 6), this.mats.wroughtIron);
    cap.position.y = 3.84;
    g.add(cap);

    g.position.set(x, gy, z);
    this.group.add(g);
    this.colliders.push({ cx: x, cz: z, hw: 0.24, hd: 0.24, rot: 0 });
  }

  private addLocalCollider(s: HouseSpec, lx: number, lz: number, hw: number, hd: number) {
    const cos = Math.cos(s.rotY);
    const sin = Math.sin(s.rotY);
    const wx = s.x + lx * cos + lz * sin;
    const wz = s.z - lx * sin + lz * cos;
    this.colliders.push({ cx: wx, cz: wz, hw, hd, rot: s.rotY });
  }

  private buildWalkableTownHouse(s: HouseSpec) {
    const gy = this.terrain.groundAt(s.x, s.z);
    const g = new THREE.Group();
    const wallT = 0.22;
    const doorW = 1.38;
    const doorH = 2.34;

    const wallMat = this.mats.plaster.clone();
    wallMat.color.setHex(s.wallColor);
    const innerMat = this.mats.plasterInner;
    const roofMat = this.mats.roofTile.clone();
    roofMat.color.setHex(s.roofColor);
    const shutterMat = new THREE.MeshStandardMaterial({ color: s.shutterColor, roughness: 0.78 });

    const winGlassMat = new THREE.MeshStandardMaterial({
      color: 0x26323c,
      emissive: new THREE.Color(0xffc068),
      emissiveIntensity: 0.12,
      roughness: 0.14,
      metalness: 0.42,
    });
    this.windowMaterials.push(winGlassMat);

    // 依山就势 3.4m 深石砌堡坎基础（半山与山顶房屋稳坐坡面，绝不悬空！）
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.36, 3.4, s.d + 0.36), this.mats.stoneBase);
    foundation.position.y = -1.7;
    foundation.castShadow = foundation.receiveShadow = true;
    g.add(foundation);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(s.w - 0.1, 0.12, s.d - 0.1), this.mats.floorWood);
    floor.position.y = 0.06;
    floor.receiveShadow = true;
    g.add(floor);

    const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.26, 1.05), this.mats.stoneBase);
    step.position.set(0, 0.0, s.d / 2 + 0.48);
    step.receiveShadow = true;
    g.add(step);

    const plinthBack = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.08, 0.48, 0.08), this.mats.stoneBase);
    plinthBack.position.set(0, 0.24, -s.d / 2 - 0.02);
    g.add(plinthBack);
    for (const side of [-1, 1]) {
      const pSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, s.d + 0.08), this.mats.stoneBase);
      pSide.position.set(side * (s.w / 2 + 0.02), 0.24, 0);
      g.add(pSide);
      for (const sz of [-1, 1]) {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.28, s.h, 0.28), this.mats.stoneBase);
        corner.position.set(side * (s.w / 2 - 0.06), s.h / 2, sz * (s.d / 2 - 0.06));
        g.add(corner);
      }
    }

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, wallT), wallMat);
    backWall.position.set(0, s.h / 2, -s.d / 2 + wallT / 2);
    backWall.castShadow = backWall.receiveShadow = true;
    g.add(backWall);
    this.addLocalCollider(s, 0, -s.d / 2 + wallT / 2, s.w / 2, wallT / 2);

    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, s.h, s.d), wallMat);
      sideWall.position.set(side * (s.w / 2 - wallT / 2), s.h / 2, 0);
      sideWall.castShadow = sideWall.receiveShadow = true;
      g.add(sideWall);
      this.addLocalCollider(s, side * (s.w / 2 - wallT / 2), 0, wallT / 2, s.d / 2);
    }

    const sideSegW = (s.w - doorW) / 2;
    for (const side of [-1, 1]) {
      const segX = side * (doorW / 2 + sideSegW / 2);
      const frontSeg = new THREE.Mesh(new THREE.BoxGeometry(sideSegW, s.h, wallT), wallMat);
      frontSeg.position.set(segX, s.h / 2, s.d / 2 - wallT / 2);
      frontSeg.castShadow = frontSeg.receiveShadow = true;
      g.add(frontSeg);
      this.addLocalCollider(s, segX, s.d / 2 - wallT / 2, sideSegW / 2, wallT / 2);
      const pFront = new THREE.Mesh(new THREE.BoxGeometry(sideSegW, 0.48, 0.08), this.mats.stoneBase);
      pFront.position.set(segX, 0.24, s.d / 2 + 0.02);
      g.add(pFront);
    }
    const headerH = s.h - doorH;
    const header = new THREE.Mesh(new THREE.BoxGeometry(doorW, headerH, wallT), wallMat);
    header.position.set(0, doorH + headerH / 2, s.d / 2 - wallT / 2);
    g.add(header);

    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.09, doorH, wallT + 0.05), this.mats.woodDark);
    jambL.position.set(-doorW / 2 + 0.04, doorH / 2, s.d / 2 - wallT / 2);
    const jambR = jambL.clone(); jambR.position.x = doorW / 2 - 0.04;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.28, 0.12, wallT + 0.08), this.mats.woodDark);
    lintel.position.set(0, doorH + 0.06, s.d / 2 - wallT / 2);
    g.add(jambL, jambR, lintel);

    const openDoor = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.12, doorH - 0.06, 0.05), this.mats.wood);
    openDoor.position.set(-doorW / 2 + 0.14, doorH / 2, s.d / 2 - 0.62);
    openDoor.rotation.y = Math.PI * 0.42;
    g.add(openDoor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(s.w - 0.2, s.d - 0.2), innerMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = Math.min(3.18, s.h - 0.05);
    g.add(ceil);

    for (const bx of [-s.w * 0.25, s.w * 0.25]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, s.d - 0.3), this.mats.woodDark);
      beam.position.set(bx, Math.min(3.1, s.h - 0.12), 0);
      g.add(beam);
    }

    const interiorGroup = new THREE.Group();
    const chand = this.putAsset(interiorGroup, 'lantern_chandelier_01', 0, 0, 0, 0.85, Math.min(2.2, s.h - 0.95));
    if (!chand) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: new THREE.Color(0xffb854), emissiveIntensity: 1.2 }),
      );
      bulb.position.set(0, Math.min(2.6, s.h - 0.56), 0);
      interiorGroup.add(bulb);
    }
    this.buildHighDetailInterior(interiorGroup, s);
    g.add(interiorGroup);
    this.houseInteriors.push({ group: interiorGroup, x: s.x, z: s.z });

    if (s.timberFrame) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.14, 0.16, s.d + 0.14), this.mats.woodDark);
      band.position.y = s.h * 0.52;
      g.add(band);
    }

    const ridgeH = s.d * 0.38;
    const slopeLen = Math.hypot(s.d / 2 + 0.55, ridgeH);
    const angle = Math.atan2(ridgeH, s.d / 2 + 0.55);
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.95, 0.15, slopeLen), roofMat);
      slope.position.set(0, s.h + ridgeH / 2, side * (s.d / 4 + 0.12));
      slope.rotation.x = side * angle;
      slope.castShadow = slope.receiveShadow = true;
      g.add(slope);
    }

    const gableShape = new THREE.Shape([
      new THREE.Vector2(-s.d / 2, 0), new THREE.Vector2(s.d / 2, 0), new THREE.Vector2(0, ridgeH),
    ]);
    const gableGeo = new THREE.ShapeGeometry(gableShape);
    for (const side of [-1, 1]) {
      const gable = new THREE.Mesh(gableGeo, wallMat);
      gable.material.side = THREE.DoubleSide;
      gable.position.set(side * (s.w / 2), s.h, 0);
      gable.rotation.y = Math.PI / 2;
      g.add(gable);
    }

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.3, 0.76), this.mats.stoneBase);
    chimney.position.set(s.w * 0.28, s.h + ridgeH * 0.62, -s.d * 0.15);
    chimney.castShadow = true;
    g.add(chimney);

    if (s.awningColor) {
      const awW = s.w * 0.58;
      const stripes = 7;
      const sw = awW / stripes;
      const accentMat = new THREE.MeshStandardMaterial({ color: s.awningColor, roughness: 0.84 });
      const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.86 });
      const awGroup = new THREE.Group();
      for (let i = 0; i < stripes; i++) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.06, 1.12), i % 2 === 0 ? accentMat : creamMat);
        st.position.set(-awW / 2 + sw * (i + 0.5), 0, 0);
        st.castShadow = true;
        awGroup.add(st);
      }
      awGroup.position.set(0, 2.68, s.d / 2 + 0.52);
      awGroup.rotation.x = 0.32;
      g.add(awGroup);
    }

    const addDetailedWin = (wx: number, wy: number, wz: number, rotY = 0, withFlowerBox = false) => {
      const wg = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.32, 0.12), this.mats.woodDark);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.12), winGlassMat);
      pane.position.z = 0.062;
      const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.12, 0.03), this.mats.wood);
      mullV.position.z = 0.072;
      const mullH = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.035, 0.03), this.mats.wood);
      mullH.position.z = 0.072;
      wg.add(frame, pane, mullV, mullH);
      for (const side of [-1, 1]) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.28, 0.045), shutterMat);
        sh.position.set(side * 0.78, 0, 0.04);
        wg.add(sh);
      }
      if (withFlowerBox) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.18, 0.24), this.mats.woodDark);
        box.position.set(0, -0.74, 0.14);
        const foliage = new THREE.Mesh(
          new THREE.BoxGeometry(1.04, 0.16, 0.2),
          new THREE.MeshStandardMaterial({ color: 0x3b7428, roughness: 0.85 }),
        );
        foliage.position.set(0, -0.6, 0.14);
        wg.add(box, foliage);
        // 窗台花盒点缀浅粉、奶白与淡紫小花簇
        const bloomCols = [0xf2bfd0, 0xfcf8ec, 0xc0a8e6];
        for (let bi = 0; bi < 4; bi++) {
          const bl = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 6, 6),
            new THREE.MeshStandardMaterial({ color: bloomCols[bi % 3], roughness: 0.78 }),
          );
          bl.position.set(-0.36 + bi * 0.24, -0.50, 0.16);
          wg.add(bl);
        }
      }
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;
      g.add(wg);
    };

    // 每栋邻居家门廊一侧配复古锻铁壁灯与外挑木招牌
    const porchLampMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c8, emissive: new THREE.Color(0xffb852), emissiveIntensity: 1.4, roughness: 0.22,
    });
    this.lampMaterials.push(porchLampMat);
    const porchArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.24), this.mats.wroughtIron);
    porchArm.position.set(doorW / 2 + 0.34, 2.24, s.d / 2 + 0.12);
    const porchBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.18, 6), porchLampMat);
    porchBulb.position.set(doorW / 2 + 0.34, 2.12, s.d / 2 + 0.22);
    g.add(porchArm, porchBulb);

    const signArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.72), this.mats.wroughtIron);
    signArm.position.set(-doorW / 2 - 0.36, 2.58, s.d / 2 + 0.36);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.56), this.mats.woodDark);
    signBoard.position.set(-doorW / 2 - 0.36, 2.32, s.d / 2 + 0.42);
    g.add(signArm, signBoard);

    addDetailedWin(-s.w * 0.31, 1.72, s.d / 2 + 0.02, 0, true);
    addDetailedWin(s.w * 0.31, 1.72, s.d / 2 + 0.02, 0, true);
    addDetailedWin(-s.w / 2 - 0.02, 1.72, 0, -Math.PI / 2, false);
    addDetailedWin(s.w / 2 + 0.02, 1.72, 0, Math.PI / 2, false);

    if (s.floors === 2) {
      addDetailedWin(-s.w * 0.31, 4.15, s.d / 2 + 0.02, 0, true);
      addDetailedWin(0, 4.15, s.d / 2 + 0.02, 0, false);
      addDetailedWin(s.w * 0.31, 4.15, s.d / 2 + 0.02, 0, true);
      if (s.balcony) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.9), this.mats.stoneBase);
        deck.position.set(0, 3.28, s.d / 2 + 0.45);
        g.add(deck);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.8, 0.05), this.mats.wroughtIron);
        rail.position.set(0, 3.72, s.d / 2 + 0.86);
        g.add(rail);
      }
    }

    g.position.set(s.x, gy, s.z);
    g.rotation.y = s.rotY;
    this.group.add(g);
  }

  private buildHighDetailInterior(g: THREE.Group, s: HouseSpec) {
    const y0 = 0.12;
    const rugCol =
      s.theme === 'tavern' ? 0x7c3e32 :
      s.theme === 'bakery' ? 0x9b7a5a :
      s.theme === 'florist' ? 0x6f8464 :
      s.theme === 'manor' ? 0x8f6b64 :
      s.theme === 'tailor' ? 0x7b4c52 :
      s.theme === 'boutique' ? 0x6c8278 : 0x7d6c58;
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(s.w * 0.56, s.d * 0.50),
      new THREE.MeshStandardMaterial({ color: rugCol, roughness: 0.94 }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, y0 + 0.012, 0.25);
    rug.receiveShadow = true;
    g.add(rug);

    const wainscotH = 0.94;
    const wbBack = new THREE.Mesh(new THREE.BoxGeometry(s.w - 0.48, wainscotH, 0.04), this.mats.wood);
    wbBack.position.set(0, y0 + wainscotH / 2, -s.d / 2 + 0.25);
    const railBack = new THREE.Mesh(new THREE.BoxGeometry(s.w - 0.44, 0.05, 0.07), this.mats.woodDark);
    railBack.position.set(0, y0 + wainscotH + 0.02, -s.d / 2 + 0.26);
    g.add(wbBack, railBack);
    for (const side of [-1, 1]) {
      const wbSide = new THREE.Mesh(new THREE.BoxGeometry(0.04, wainscotH, s.d - 0.48), this.mats.wood);
      wbSide.position.set(side * (s.w / 2 - 0.25), y0 + wainscotH / 2, 0);
      g.add(wbSide);
    }

    const curtainMat = new THREE.MeshStandardMaterial({ color: 0xf0e7d8, roughness: 0.9 });
    for (const side of [-1, 1]) {
      for (const dz of [-0.62, 0.62]) {
        const cur = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.95, 0.28), curtainMat);
        cur.position.set(side * (s.w / 2 - 0.30), y0 + 1.65, dz);
        g.add(cur);
      }
    }

    const artCols = [0x6e855c, 0xa87c5a, 0x5c728a];
    for (let i = -1; i <= 1; i++) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.04), this.mats.woodDark);
      frame.position.set(i * 1.45, y0 + 2.02, -s.d / 2 + 0.26);
      const canvas = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.70),
        new THREE.MeshStandardMaterial({ color: artCols[(i + 1) % 3], roughness: 0.82 }),
      );
      canvas.position.set(i * 1.45, y0 + 2.02, -s.d / 2 + 0.285);
      g.add(frame, canvas);
    }

    const fLamp = new THREE.Group();
    const flPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 1.56, 8), this.mats.brass);
    flPole.position.y = 0.78;
    const flShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 0.26, 14, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xfbf0d8, emissive: new THREE.Color(0xffb454), emissiveIntensity: 0.85, side: THREE.DoubleSide,
      }),
    );
    flShade.position.y = 1.54;
    fLamp.add(flPole, flShade);
    fLamp.position.set(-s.w / 2 + 1.05, y0, -s.d / 2 + 1.05);
    g.add(fLamp);

    const teaBar = new THREE.Group();
    const teaBase = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.84, 0.56), this.mats.wood);
    teaBase.position.y = 0.42;
    const teaTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 0.05, 0.62),
      new THREE.MeshStandardMaterial({ color: 0xebe4d6, roughness: 0.45 }),
    );
    teaTop.position.y = 0.865;
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.088, 0.16, 12), this.mats.brass);
    kettle.position.set(-0.35, 0.97, 0.02);
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.35 });
    for (const cx of [0.08, 0.26]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.085, 10), cupMat);
      cup.position.set(cx, 0.93, 0.06);
      teaBar.add(cup);
    }
    const wallShelf = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.04, 0.22), this.mats.woodDark);
    wallShelf.position.set(0, 1.58, -0.18);
    const jarCols = [0xc97b5c, 0x6f8b68, 0xd4b26a, 0x5c748a, 0xe8dfd0];
    for (let j = 0; j < 5; j++) {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.052, 0.13 + (j % 2) * 0.03, 10),
        new THREE.MeshStandardMaterial({ color: jarCols[j], roughness: 0.42 }),
      );
      jar.position.set(-0.48 + j * 0.24, 1.67, -0.18);
      teaBar.add(jar);
    }
    teaBar.add(teaBase, teaTop, kettle, wallShelf);
    teaBar.position.set(s.w / 2 - 1.15, y0, -s.d / 2 + 0.62);
    g.add(teaBar);

    const vanity = new THREE.Group();
    const vConsole = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 1.24), this.mats.woodDark);
    vConsole.position.y = 0.39;
    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 1.18),
      new THREE.MeshStandardMaterial({ color: 0xdce6ee, metalness: 0.85, roughness: 0.12 }),
    );
    mirrorGlass.rotation.y = -Math.PI / 2;
    mirrorGlass.position.set(0.21, 1.52, 0);
    const vLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 1.08, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xfff3d8, emissive: new THREE.Color(0xffcc78), emissiveIntensity: 1.4 }),
    );
    vLight.position.set(0.19, 1.52, 0.54);
    const vLight2 = vLight.clone();
    vLight2.position.z = -0.54;
    vanity.add(vConsole, mirrorGlass, vLight, vLight2);
    vanity.position.set(s.w / 2 - 0.50, y0, 1.25);
    g.add(vanity);

    const hearth = new THREE.Group();
    const hBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.28, 1.22), this.mats.stoneBase);
    hBody.position.y = 0.64;
    const hMantel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 1.36), this.mats.woodDark);
    hMantel.position.y = 1.32;
    const hCavity = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.62, 0.68),
      new THREE.MeshStandardMaterial({ color: 0x1e1815, roughness: 0.95 }),
    );
    hCavity.position.set(0.14, 0.36, 0);
    const hGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff8a2c }),
    );
    hGlow.scale.set(0.7, 0.9, 1.3);
    hGlow.position.set(0.15, 0.24, 0);
    hearth.add(hBody, hMantel, hCavity, hGlow);
    hearth.position.set(-s.w / 2 + 0.46, y0, 1.55);
    g.add(hearth);

    const addReadingCorner = (rx: number, rz: number, ry: number, velvetHex: number) => {
      const rc = new THREE.Group();
      const roundRug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.78, 0.78, 0.014, 24),
        new THREE.MeshStandardMaterial({ color: 0xd9cdb6, roughness: 0.95 }),
      );
      roundRug.position.y = 0.008;
      const vel = new THREE.MeshStandardMaterial({ color: velvetHex, roughness: 0.86 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.74), vel);
      seat.position.y = 0.34;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.18), vel);
      back.position.set(0, 0.68, -0.28);
      for (const ax of [-0.34, 0.34]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.72), vel);
        arm.position.set(ax, 0.48, 0);
        rc.add(arm);
      }
      for (const [lx, lz] of [[-0.3, -0.28], [0.3, -0.28], [-0.3, 0.28], [0.3, 0.28]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.22, 6), this.mats.woodDark);
        leg.position.set(lx, 0.11, lz);
        rc.add(leg);
      }
      rc.add(roundRug, seat, back);
      rc.position.set(rx, y0, rz);
      rc.rotation.y = ry;
      g.add(rc);
    };

    const addWalnutBed = (bx: number, bz: number, ry: number, duvetHex: number) => {
      const bed = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.28, 2.02), this.mats.woodDark);
      frame.position.y = 0.20;
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.02, 0.1), this.mats.woodDark);
      head.position.set(0, 0.56, -0.96);
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(1.52, 0.22, 1.92),
        new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.9 }),
      );
      mattress.position.y = 0.44;
      const duvet = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 0.14, 1.38),
        new THREE.MeshStandardMaterial({ color: duvetHex, roughness: 0.92 }),
      );
      duvet.position.set(0, 0.54, 0.24);
      const pilMat = new THREE.MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.88 });
      for (const px of [-0.38, 0.38]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.36), pilMat);
        pil.position.set(px, 0.60, -0.68);
        bed.add(pil);
      }
      bed.add(frame, head, mattress, duvet);
      bed.position.set(bx, y0, bz);
      bed.rotation.y = ry;
      g.add(bed);
    };

    this.putAsset(g, 'wooden_bookshelf_worn', -s.w / 2 + 0.55, -0.8, Math.PI / 2, 0.92, y0);
    const bookCols = [0x8c4a3e, 0x4b684e, 0x3f5470, 0xb88f54, 0x6c4c62, 0x5c7056];
    for (let row = 0; row < 4; row++) {
      for (let b = 0; b < 6; b++) {
        const bk = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.22 + (b % 3) * 0.02, 0.045),
          new THREE.MeshStandardMaterial({ color: bookCols[(row * 3 + b) % bookCols.length], roughness: 0.85 }),
        );
        bk.position.set(-s.w / 2 + 0.58, y0 + 0.34 + row * 0.37, -1.16 + b * 0.13);
        g.add(bk);
      }
    }

    this.putAsset(g, 'painted_wooden_cabinet_02', s.w / 2 - 0.62, -0.9, -Math.PI / 2, 0.9, y0);
    this.putAsset(g, 'painted_wooden_nightstand', -s.w / 2 + 0.58, 0.45, Math.PI / 2, 0.88, y0);
    this.putAsset(g, 'wooden_lantern_01', -s.w / 2 + 0.58, 0.45, 0.2, 0.82, y0 + 0.56);
    this.putAsset(g, 'potted_plant_04', -s.w / 2 + 0.78, s.d / 2 - 0.85, 0.3, 0.85, y0);
    this.putAsset(g, 'potted_plant_01', s.w / 2 - 0.78, s.d / 2 - 0.85, -0.4, 0.85, y0);
    this.putAsset(g, 'planter_pot_clay', -1.2, s.d / 2 + 0.52, 0, 0.82, 0.04);
    this.putAsset(g, 'planter_pot_clay', 1.2, s.d / 2 + 0.52, 0.4, 0.82, 0.04);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.88, 0.74), this.mats.wood);
    counter.position.set(-0.4, y0 + 0.44, -s.d / 2 + 0.82);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.07, 0.84), this.mats.woodDark);
    counterTop.position.set(-0.4, y0 + 0.91, -s.d / 2 + 0.82);
    g.add(counter, counterTop);
    this.addLocalCollider(s, -0.4, -s.d / 2 + 0.82, 1.78, 0.44);

    const addCozySofa = (sx: number, sz: number, ry: number, fabHex: number) => {
      const sf = new THREE.Group();
      const fab = new THREE.MeshStandardMaterial({ color: fabHex, roughness: 0.9 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.34, 0.78), fab);
      base.position.y = 0.24;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.52, 0.2), fab);
      back.position.set(0, 0.62, -0.28);
      for (const ax of [-0.82, 0.82]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.78), fab);
        arm.position.set(ax, 0.42, 0);
        sf.add(arm);
      }
      for (const px of [-0.45, 0.45]) {
        const pil = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.32, 0.14),
          new THREE.MeshStandardMaterial({ color: 0xe6dac4, roughness: 0.92 }),
        );
        pil.position.set(px, 0.56, -0.1);
        pil.rotation.z = px > 0 ? -0.12 : 0.12;
        sf.add(pil);
      }
      sf.add(base, back);
      sf.position.set(sx, y0, sz);
      sf.rotation.y = ry;
      g.add(sf);
      this.addLocalCollider(s, sx, sz, 0.92, 0.44);
    };

    if (s.theme === 'tavern') {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.58, 0.08), this.mats.woodDark);
      sign.position.set(0, 3.2, s.d / 2 + 0.48);
      g.add(sign);
      const bottleCols = [0x2b5e34, 0x8a481e, 0x5c241e, 0x3b6e44];
      for (let i = 0; i < 9; i++) {
        const b = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.042, 0.26, 8),
          new THREE.MeshPhysicalMaterial({ color: bottleCols[i % 4], roughness: 0.15, transparent: true, opacity: 0.86 }),
        );
        b.position.set(-1.9 + i * 0.38, y0 + 1.07, -s.d / 2 + 0.72);
        g.add(b);
      }
      this.putAsset(g, 'wine_barrel_01', -3.7, -s.d / 2 + 1.05, 0.2, 0.95, y0);
      this.putAsset(g, 'barrel_03', -3.7, -s.d / 2 + 2.05, 0.5, 0.9, y0);
      for (let i = 0; i < 4; i++) {
        const sx = -1.65 + i * 0.85;
        this.putAsset(g, 'wooden_stool_01', sx, -s.d / 2 + 1.72, 0, 1.05, y0);
        this.putAsset(g, i % 2 === 0 ? 'antique_ceramic_vase_01' : 'wooden_bowl_01', sx, -s.d / 2 + 0.92, 0, 0.72, y0 + 0.94);
      }
      this.putAsset(g, 'dining_table', -2.2, 1.15, 0, 0.82, y0);
      this.putAsset(g, 'dining_chair_02', -2.2, 0.32, 0, 0.9, y0);
      this.putAsset(g, 'dining_chair_02', -2.2, 1.98, Math.PI, 0.9, y0);
      this.putAsset(g, 'round_wooden_table_01', 2.0, 1.15, 0, 0.86, y0);
      this.putAsset(g, 'painted_wooden_chair_01', 1.18, 1.15, Math.PI / 2, 0.9, y0);
      addReadingCorner(2.9, 0.1, -Math.PI * 0.65, 0x8b4a3e);
      this.addLocalCollider(s, -2.2, 1.15, 0.85, 0.55);
      this.addLocalCollider(s, 2.0, 1.15, 0.65, 0.65);
    } else if (s.theme === 'florist') {
      this.putAsset(g, 'wooden_display_shelves_01', -0.4, -s.d / 2 + 0.75, 0, 0.92, y0 + 0.95);
      this.putAsset(g, 'potted_plant_02', -1.5, -s.d / 2 + 0.84, 0.2, 0.88, y0 + 0.95);
      this.putAsset(g, 'potted_plant_01', 0.8, -s.d / 2 + 0.84, -0.3, 0.88, y0 + 0.95);
      this.putAsset(g, 'potted_plant_02', -2.3, 0.35, 0.5, 0.95, y0);
      this.putAsset(g, 'potted_plant_04', 2.2, 0.15, -0.4, 0.95, y0);
      addCozySofa(-1.75, 1.35, Math.PI * 0.2, 0x8b9c7e);
      addReadingCorner(1.65, 0.25, -Math.PI * 0.75, 0x6f8464);
      this.putAsset(g, 'round_wooden_table_01', 1.15, 1.35, 0, 0.82, y0);
      this.putAsset(g, 'antique_ceramic_vase_01', 1.15, 1.35, 0, 0.75, y0 + 0.58);
      this.addLocalCollider(s, 1.15, 1.35, 0.62, 0.62);
    } else if (s.theme === 'bakery') {
      const glassCase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.54, 0.64), this.mats.glass);
      glassCase.position.set(-0.4, y0 + 1.2, -s.d / 2 + 0.84);
      g.add(glassCase);
      for (let i = -2; i <= 2; i++) {
        const pastry = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.12, 0.09, 12),
          new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xd9a25f : 0xf5e2c6, roughness: 0.7 }),
        );
        pastry.position.set(-0.4 + i * 0.38, y0 + 1.0, -s.d / 2 + 0.84);
        g.add(pastry);
      }
      this.putAsset(g, 'pot_enamel_01', -1.8, -s.d / 2 + 0.84, 0, 0.88, y0 + 0.95);
      this.putAsset(g, 'wooden_bowl_01', 1.0, -s.d / 2 + 0.84, 0, 0.92, y0 + 0.95);
      for (const tx of [-1.9, 1.75]) {
        this.putAsset(g, 'round_wooden_table_01', tx, 0.95, 0, 0.82, y0);
        this.putAsset(g, 'wooden_bowl_01', tx, 0.95, 0, 0.72, y0 + 0.58);
        this.putAsset(g, 'dining_chair_02', tx - 0.74, 0.95, Math.PI / 2, 0.88, y0);
        this.putAsset(g, 'dining_chair_02', tx + 0.74, 0.95, -Math.PI / 2, 0.88, y0);
        this.addLocalCollider(s, tx, 0.95, 0.58, 0.58);
      }
      addReadingCorner(0.1, 0.1, 0, 0xb88b68);
    } else if (s.theme === 'manor') {
      addWalnutBed(2.15, 0.15, -Math.PI / 2, 0xc7a39b);
      addReadingCorner(-2.2, 0.2, Math.PI * 0.35, 0x7c8e78);
      this.putAsset(g, 'dining_table', -1.45, 1.45, 0, 0.8, y0);
      this.putAsset(g, 'antique_ceramic_vase_01', -1.45, 1.45, 0, 0.78, y0 + 0.74);
      this.putAsset(g, 'dining_chair_02', -1.45, 0.65, 0, 0.88, y0);
      this.putAsset(g, 'Rockingchair_01', 1.45, 1.75, -0.75, 0.94, y0);
      this.putAsset(g, 'side_table_01', 0.85, 0.25, 0.2, 0.9, y0);
      this.putAsset(g, 'wooden_lantern_01', 0.85, 0.25, 0, 0.78, y0 + 0.54);
      this.addLocalCollider(s, -1.45, 1.45, 0.82, 0.55);
    } else if (s.theme === 'tailor') {
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.86, 1.1), this.mats.wood);
      table.position.set(-0.2, y0 + 0.43, 0.9);
      const cloth = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.04, 0.82),
        new THREE.MeshStandardMaterial({ color: 0x8f343c, roughness: 0.85 }),
      );
      cloth.position.set(-0.3, y0 + 0.88, 0.9);
      g.add(table, cloth);
      this.addLocalCollider(s, -0.2, 0.9, 1.25, 0.58);
      addReadingCorner(2.3, 0.1, -Math.PI * 0.65, 0x8c4248);
      const dressCols = [0x8c2f3b, 0x2c425a, 0xd8c6a4];
      for (let i = 0; i < 3; i++) {
        const mx = -2.4 + i * 2.2;
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.16, 1.42, 8), this.mats.brass);
        stand.position.set(mx, y0 + 0.71, -1.0);
        const torso = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.14, 0.62, 12),
          new THREE.MeshStandardMaterial({ color: dressCols[i], roughness: 0.78 }),
        );
        torso.position.set(mx, y0 + 1.18, -1.0);
        const skirt = new THREE.Mesh(
          new THREE.ConeGeometry(0.32, 0.68, 14),
          new THREE.MeshStandardMaterial({ color: dressCols[i], roughness: 0.8 }),
        );
        skirt.position.set(mx, y0 + 0.62, -1.0);
        g.add(stand, torso, skirt);
      }
      const boltCols = [0x7e3038, 0x3b584c, 0x3c4d6e, 0xc9a870, 0xd6c8b2];
      for (let i = 0; i < 5; i++) {
        const bolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.085, 0.52, 12),
          new THREE.MeshStandardMaterial({ color: boltCols[i], roughness: 0.82 }),
        );
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(-1.6 + i * 0.62, y0 + 1.04, -s.d / 2 + 0.82);
        g.add(bolt);
      }
    } else if (s.theme === 'furniture') {
      addCozySofa(-2.2, 0.8, Math.PI * 0.35, 0xd8cdb8);
      addWalnutBed(2.3, 0.1, -Math.PI / 2, 0x7c8a72);
      const showroomTbl = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.36, 0.86), this.mats.wood);
      showroomTbl.position.set(-0.2, y0 + 0.18, 1.15);
      const topTray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.28), this.mats.woodDark);
      topTray.position.set(-0.2, y0 + 0.38, 1.15);
      g.add(showroomTbl, topTray);
      this.addLocalCollider(s, -0.2, 1.15, 0.84, 0.46);
      this.putAsset(g, 'Rockingchair_01', -0.2, -0.35, 0, 0.96, y0);
      this.putAsset(g, 'antique_ceramic_vase_01', -1.4, -s.d / 2 + 0.82, 0, 0.92, y0 + 0.95);
      this.putAsset(g, 'wooden_lantern_01', 0.8, -s.d / 2 + 0.82, 0, 0.95, y0 + 0.95);
    } else if (s.theme === 'boutique') {
      for (const rx of [-2.3, 2.2]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 2.1, 8), this.mats.brass);
        bar.rotation.x = Math.PI / 2;
        bar.position.set(rx, y0 + 1.58, 0.85);
        for (const dz of [-1.0, 1.0]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 1.58, 8), this.mats.brass);
          leg.position.set(rx, y0 + 0.79, 0.85 + dz);
          g.add(leg);
        }
        const coatCols = [0xc9a67c, 0x384a62, 0x8e3f44, 0x5c7260, 0xe8dfd0];
        for (let c = 0; c < 5; c++) {
          const garment = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.88, 0.14),
            new THREE.MeshStandardMaterial({ color: coatCols[c], roughness: 0.82 }),
          );
          garment.position.set(rx, y0 + 1.08, 0.02 + c * 0.41);
          g.add(garment);
        }
        g.add(bar);
        this.addLocalCollider(s, rx, 0.85, 0.35, 1.1);
      }
      const ottoman = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.64, 0.44, 20),
        new THREE.MeshStandardMaterial({ color: 0xb88f86, roughness: 0.86 }),
      );
      ottoman.position.set(-0.1, y0 + 0.22, 0.85);
      g.add(ottoman);
      addReadingCorner(0.0, -0.55, 0, 0x5b766c);
      this.addLocalCollider(s, -0.1, 0.85, 0.65, 0.65);
    } else {
      addWalnutBed(2.1, -0.1, -Math.PI / 2, 0x8d7b64);
      addReadingCorner(-2.1, 1.35, Math.PI * 0.25, 0x7e6c56);
      this.putAsset(g, 'wooden_picnic_table', -0.6, 0.65, 0, 0.76, y0);
      this.putAsset(g, 'wine_barrel_01', 2.6, 1.45, 0.3, 0.92, y0);
      this.putAsset(g, 'wooden_crate_01', 1.65, 1.65, 0.2, 0.88, y0);
      this.putAsset(g, 'painted_wooden_chair_01', -0.6, 1.75, Math.PI, 0.9, y0);
      this.addLocalCollider(s, -0.6, 0.65, 0.9, 0.6);
    }
  }

  update(elapsed: number, lampGlow = 1.0, camPos?: THREE.Vector3) {
    if (this.fountainUniforms) this.fountainUniforms.uT.value = elapsed;
    for (const d of this.fountainDrops) {
      const t = ((elapsed * 1.45 + (d.userData.phase as number)) % (Math.PI * 2)) / (Math.PI * 2);
      const ang = d.userData.phase as number;
      const rad = 0.08 + t * 0.98;
      const y = 1.82 + Math.sin(t * Math.PI) * 0.46 - t * t * 1.38;
      d.position.set(Math.cos(ang) * rad, Math.max(0.45, y), Math.sin(ang) * rad);
    }
    for (const m of this.lampMaterials) {
      m.emissiveIntensity = 0.42 + lampGlow * 1.45;
    }
    for (const w of this.windowMaterials) {
      w.emissiveIntensity = 0.08 + lampGlow * 0.85;
    }
    if (camPos) {
      for (const h of this.houseInteriors) {
        const dx = camPos.x - h.x;
        const dz = camPos.z - h.z;
        h.group.visible = dx * dx + dz * dz < 784;
      }
    }
  }
}
