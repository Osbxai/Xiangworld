import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { AssetManager } from '../core/AssetManager';
import type { Collider } from '../building/HouseBuilder';
import { getBotanicalArt, getFabric, type MaterialSet } from './Materials';

const soft = (w: number, h: number, d: number, r = 0.05) =>
  new RoundedBoxGeometry(w, h, d, 3, Math.min(r, h / 2.2, w / 2.2, d / 2.2));

const FLOOR_Y = 0.12;
const LOFT_Y = 3.22;

/**
 * 室内精细装修层（14m×10m 复式乡间别墅 + 东侧二楼阳光画室阁楼 + 全家具精准实体碰撞）
 */
export class Interior {
  group = new THREE.Group();
  colliders: Collider[] = [];
  loftColliders: Collider[] = [];
  fireplaceLit = true;
  private fireGroup: THREE.Group | null = null;
  private fireFlames: THREE.Mesh[] = [];
  private fireLight: THREE.PointLight | null = null;
  private curtains: Array<{ mesh: THREE.Mesh; base: Float32Array; phase: number; amp: number }> = [];
  private mixers: THREE.AnimationMixer[] = [];

  constructor(
    private assets: AssetManager,
    private mats: MaterialSet,
  ) {}

  private addCol(cx: number, cz: number, hw: number, hd: number, rot = 0, floor: 1 | 2 = 1) {
    const list = floor === 2 ? this.loftColliders : this.colliders;
    list.push({ cx, cz, hw, hd, rot });
  }

  build() {
    this.colliders = [];
    this.loftColliders = [];
    this.buildBedroom();
    this.buildKitchen();
    this.buildLiving();
    this.buildLoft();
    this.buildLightShafts();
  }

  /** 窗内柔光柱（适配 14m×10m 窗户新坐标） */
  private buildLightShafts() {
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xffe4ad,
      transparent: true,
      opacity: 0.024,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const mkShaft = (x: number, z: number, yaw: number, width: number) => {
      const len = 3.8;
      const geo = new THREE.PlaneGeometry(width, len, 1, 2);
      geo.translate(0, -len / 2, 0);
      const mesh = new THREE.Mesh(geo, shaftMat);
      mesh.position.set(x, 2.28, z);
      mesh.rotation.y = yaw;
      mesh.rotation.x = 0.45;
      mesh.renderOrder = 5;
      this.group.add(mesh);
    };
    mkShaft(-4.4, 4.85, 2.25, 1.3);
    mkShaft(3.5, 4.85, 2.25, 1.35);
    mkShaft(6.85, 2.5, -1.25, 1.35);
    mkShaft(6.85, -2.5, -1.25, 1.4);
  }

  /** 手工复古实木温莎椅（统一做旧橡木色，替换全部不协调的黑皮椅） */
  private makeCottageChair(x: number, z: number, rotY: number) {
    const ch = new THREE.Group();
    const seat = new THREE.Mesh(soft(0.46, 0.042, 0.44, 0.015), this.mats.wood);
    seat.position.y = 0.45;
    seat.castShadow = seat.receiveShadow = true;
    ch.add(seat);

    for (const [lx, lz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.45, 8), this.mats.woodDark);
      leg.position.set(lx, 0.225, lz);
      leg.castShadow = true;
      ch.add(leg);
    }
    // 扶手拉档
    const stretcher = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.36, 6), this.mats.woodDark);
    stretcher.rotation.z = Math.PI / 2;
    stretcher.position.set(0, 0.16, 0);
    ch.add(stretcher);

    // 椅背立柱 + 弧顶横档 + 4 根细木竖条
    for (const sx of [-0.19, 0.19]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.49, 8), this.mats.woodDark);
      post.position.set(sx, 0.695, -0.19);
      ch.add(post);
    }
    const topRail = new THREE.Mesh(soft(0.45, 0.06, 0.034, 0.012), this.mats.woodDark);
    topRail.position.set(0, 0.93, -0.19);
    ch.add(topRail);
    for (const sx of [-0.1, -0.033, 0.033, 0.1]) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.44, 6), this.mats.wood);
      sp.position.set(sx, 0.685, -0.19);
      ch.add(sp);
    }

    ch.position.set(x, FLOOR_Y, z);
    ch.rotation.y = rotY;
    this.group.add(ch);
  }

  /**
   * 严丝合缝的手工实木满书架（每层隔板高度精确计算，书籍/编织篮/陶罐/绿植100%贴合层板，零浮空零穿模！）
   */
  private makeFilledBookcase(x: number, z: number, rotY: number, width = 1.16, height = 1.72) {
    const bc = new THREE.Group();
    const depth = 0.32;
    const t = 0.032;

    // 左右侧板 + 背板 + 顶底板
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(t, height, depth), this.mats.wood);
    sideL.position.set(-width / 2 + t / 2, height / 2, 0);
    const sideR = sideL.clone();
    sideR.position.x = width / 2 - t / 2;
    const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.018), this.mats.woodDark);
    back.position.set(0, height / 2, -depth / 2 + 0.009);
    const topB = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.04, depth + 0.04), this.mats.woodDark);
    topB.position.set(0, height + 0.015, 0.01);
    bc.add(sideL, sideR, back, topB);

    // 4 层隔板（精确记录每层顶面 Y）
    const shelfYs = [0.08, 0.48, 0.88, 1.28];
    const bookColors = [0x825444, 0x4f684e, 0x455874, 0xb08b5e, 0x7a5c6e, 0x5c7258, 0x9c6e4b];
    const basketMat = getFabric('shelf-basket', '#bc9a6c', { pattern: 'jute', repeat: [3, 2] });

    for (let si = 0; si < shelfYs.length; si++) {
      const sy = shelfYs[si];
      const plank = new THREE.Mesh(new THREE.BoxGeometry(width - t * 2, 0.028, depth - 0.02), this.mats.wood);
      plank.position.set(0, sy, 0);
      bc.add(plank);
      const topY = sy + 0.014;

      if (si === 0) {
        // 最底层：两只贴合尺寸的编织收纳篮
        for (const bx of [-width * 0.24, width * 0.24]) {
          const bsk = new THREE.Mesh(soft(width * 0.4, 0.26, 0.24, 0.02), basketMat);
          bsk.position.set(bx, topY + 0.13, 0.01);
          bc.add(bsk);
        }
      } else {
        // 中上层：紧密排列的立放精装书列 + 精致陶瓷罐/小绿植
        let cursor = -width / 2 + 0.08;
        const bookCount = si === 2 ? 7 : 6;
        for (let bi = 0; bi < bookCount; bi++) {
          const bw = 0.032 + ((bi + si) % 3) * 0.008;
          const bh = 0.21 + ((bi * 3 + si) % 4) * 0.022;
          const bd = 0.17 + (bi % 2) * 0.025;
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(bw, bh, bd),
            new THREE.MeshStandardMaterial({ color: bookColors[(bi + si * 2) % bookColors.length], roughness: 0.86 }),
          );
          book.position.set(cursor + bw / 2, topY + bh / 2, 0.01);
          bc.add(book);
          cursor += bw + 0.006;
        }
        // 右侧装饰：蓝花陶罐或小陶盆绿植（精准落在 topY）
        const dx = width / 2 - 0.2;
        if (si === 1 || si === 3) {
          const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.16, 14), this.mats.ceramicFloral);
          jar.position.set(dx, topY + 0.08, 0.01);
          bc.add(jar);
        } else {
          const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.1, 12), this.mats.terracotta);
          pot.position.set(dx, topY + 0.05, 0.02);
          bc.add(pot);
          const leafM = new THREE.MeshStandardMaterial({ color: 0x487236, roughness: 0.85, side: THREE.DoubleSide });
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2;
            const lf = new THREE.Mesh(new THREE.CircleGeometry(0.036, 5), leafM);
            lf.position.set(dx + Math.cos(a) * 0.035, topY + 0.13 + (k % 2) * 0.03, 0.02 + Math.sin(a) * 0.035);
            lf.rotation.set(-0.5, a, 0.2);
            bc.add(lf);
          }
        }
      }
    }

    // 顶板装饰：叠放旧书 + 小陶罐（精准贴合 height + 0.035）
    const topSurf = height + 0.035;
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.24 - i * 0.02, 0.034, 0.16),
        new THREE.MeshStandardMaterial({ color: bookColors[i], roughness: 0.88 }),
      );
      b.position.set(-0.26, topSurf + 0.017 + i * 0.034, 0.0);
      b.rotation.y = i * 0.12;
      bc.add(b);
    }
    const topVase = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.19, 14), this.mats.ceramicCream);
    topVase.position.set(0.24, topSurf + 0.095, 0.0);
    bc.add(topVase);

    bc.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    bc.position.set(x, FLOOR_Y, z);
    bc.rotation.y = rotY;
    this.group.add(bc);
  }

  /** 蓝花陶瓷水壶插花 */
  private makePitcherBouquet(
    x: number,
    y: number,
    z: number,
    scale = 1,
    petalColors = [0xfefcf5, 0xf2c6d4, 0xe8a8bc, 0xf8f0d8],
  ) {
    const g = new THREE.Group();
    const vase = new THREE.Mesh(
      new THREE.LatheGeometry([
        new THREE.Vector2(0.0, 0), new THREE.Vector2(0.055 * scale, 0),
        new THREE.Vector2(0.082 * scale, 0.075 * scale), new THREE.Vector2(0.052 * scale, 0.165 * scale),
        new THREE.Vector2(0.064 * scale, 0.21 * scale),
      ], 16),
      this.mats.ceramicFloral,
    );
    vase.castShadow = true;
    g.add(vase);

    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.045 * scale, 0.008 * scale, 8, 14, Math.PI * 1.2),
      this.mats.ceramicCream,
    );
    handle.position.set(0.068 * scale, 0.13 * scale, 0);
    handle.rotation.z = -Math.PI * 0.6;
    g.add(handle);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4c6e38, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x54783e, roughness: 0.85, side: THREE.DoubleSide });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0xeac048, roughness: 0.72 });

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + (i % 2) * 0.25;
      const spread = (0.045 + (i % 3) * 0.038) * scale;
      const h = (0.14 + (i % 4) * 0.036) * scale;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0035 * scale, 0.004 * scale, h, 5), stemMat);
      stem.position.set(Math.cos(a) * spread * 0.45, 0.2 * scale + h * 0.35, Math.sin(a) * spread * 0.45);
      stem.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32);
      g.add(stem);

      if (i % 2 === 0) {
        const lf = new THREE.Mesh(new THREE.CircleGeometry(0.022 * scale, 5), leafMat);
        lf.position.set(Math.cos(a) * spread * 0.65, 0.22 * scale + h * 0.3, Math.sin(a) * spread * 0.65);
        lf.rotation.set(-0.5, a, 0.3);
        g.add(lf);
      }

      const petalMat = new THREE.MeshStandardMaterial({ color: petalColors[i % petalColors.length], roughness: 0.78 });
      const bx = Math.cos(a) * spread;
      const by = 0.21 * scale + h * 0.78;
      const bz = Math.sin(a) * spread;
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.026 * scale, 0.015 * scale, 0.01 * scale, 7), petalMat);
      fl.position.set(bx, by, bz);
      fl.rotation.set(Math.sin(a) * 0.35, a, -Math.cos(a) * 0.35);
      g.add(fl);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.009 * scale, 6, 6), coreMat);
      core.position.set(bx, by + 0.007 * scale, bz);
      g.add(core);
    }

    g.position.set(x, y, z);
    this.group.add(g);
  }

  private makeHerbPot(x: number, y: number, z: number, scale = 1, withBloom?: number) {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062 * scale, 0.044 * scale, 0.11 * scale, 14),
      this.mats.terracotta,
    );
    pot.position.y = 0.055 * scale;
    pot.castShadow = true;
    g.add(pot);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.062 * scale, 0.008 * scale, 6, 14), this.mats.terracotta);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.106 * scale;
    g.add(rim);

    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x487236, roughness: 0.85, side: THREE.DoubleSide });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x628c46, roughness: 0.82, side: THREE.DoubleSide });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const r = (0.025 + (i % 3) * 0.022) * scale;
      const ly = (0.13 + (i % 3) * 0.032) * scale;
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.036 * scale, 5), i % 2 ? leafMat1 : leafMat2);
      leaf.position.set(Math.cos(a) * r, ly, Math.sin(a) * r);
      leaf.rotation.set(-0.55 + (i % 2) * 0.3, a, 0.25);
      leaf.scale.set(1.2, 0.75, 1);
      g.add(leaf);
    }

    if (withBloom !== undefined) {
      const bMat = new THREE.MeshStandardMaterial({ color: withBloom, roughness: 0.78 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const bl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.028 * scale, 0), bMat);
        bl.position.set(Math.cos(a) * 0.035 * scale, (0.19 + (i % 2) * 0.022) * scale, Math.sin(a) * 0.035 * scale);
        g.add(bl);
      }
    }

    g.position.set(x, y, z);
    this.group.add(g);
  }

  private makeTrailingVine(x: number, y: number, z: number, length = 0.65, spread = 0.14) {
    const g = new THREE.Group();
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3b582a, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4c7834, roughness: 0.84, side: THREE.DoubleSide });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x628e42, roughness: 0.82, side: THREE.DoubleSide });

    for (let strand = 0; strand < 3; strand++) {
      const ox = (strand - 1) * spread * 0.5;
      const oz = strand % 2 ? 0.03 : -0.02;
      const len = length * (0.75 + strand * 0.18);
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const px = ox + Math.sin(t * 5.2 + strand * 2) * 0.045;
        const py = -t * len;
        const pz = oz + Math.cos(t * 4.4 + strand) * 0.035;
        const lv = new THREE.Mesh(new THREE.CircleGeometry(0.032 * (1 - t * 0.25), 5), i % 2 ? leafMat : leafMat2);
        lv.position.set(px, py, pz);
        lv.rotation.set(0.35 + (i % 3) * 0.25, strand + i * 0.9, (i % 2) * 0.5);
        g.add(lv);
      }
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.002, len, 4), stemMat);
      vine.position.set(ox, -len / 2, oz);
      g.add(vine);
    }

    g.position.set(x, y, z);
    this.group.add(g);
  }

  private makeDriedLavender(x: number, y: number, z: number, rotY = 0) {
    const g = new THREE.Group();
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x7c7d5c, roughness: 0.95 });
    const budMat = new THREE.MeshStandardMaterial({ color: 0x7e6d9e, roughness: 0.9 });
    const twineMat = new THREE.MeshStandardMaterial({ color: 0xb89c72, roughness: 0.95 });

    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12), twineMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.y = -0.04;
    g.add(tie);

    for (let i = 0; i < 7; i++) {
      const ang = ((i - 3) / 3) * 0.22;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0025, 0.28, 4), stemMat);
      st.position.set((i - 3) * 0.012, -0.14, (i % 2) * 0.008);
      st.rotation.z = ang;
      g.add(st);
      const bud = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.08, 5), budMat);
      bud.rotation.x = Math.PI;
      bud.position.set((i - 3) * 0.022, -0.28 - (i % 2) * 0.018, (i % 2) * 0.012);
      g.add(bud);
    }

    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.group.add(g);
  }

  private makeBookStack(x: number, y: number, z: number, rotY: number, n = 3) {
    const bookColors = [0x825746, 0x586b52, 0x4b5c76, 0xa88b64];
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xf0e7d4, roughness: 0.95 });
    let h = 0;
    for (let i = 0; i < n; i++) {
      const bw = 0.23 - i * 0.018, bd = 0.16 - i * 0.01, bh = 0.034;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        new THREE.MeshStandardMaterial({ color: bookColors[i % bookColors.length], roughness: 0.88 }),
      );
      book.position.set(x + (i % 2) * 0.01, y + bh / 2 + h, z + (i % 3) * 0.01);
      book.rotation.y = rotY + (i - 1) * 0.14;
      book.castShadow = true;
      const pages = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.03, bh - 0.008, bd - 0.018), pageMat);
      pages.position.x = 0.012;
      book.add(pages);
      this.group.add(book);
      h += bh;
    }
  }

  private makeFramedArt(x: number, y: number, z: number, rotY: number, w: number, h: number, key: string, style: 'herb' | 'flower' | 'landscape') {
    const frame = new THREE.Group();
    const border = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.026), this.mats.woodDark);
    border.castShadow = true;
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.055, h - 0.055), getBotanicalArt(key, style));
    canvas.position.z = 0.015;
    frame.add(border, canvas);
    frame.position.set(x, y, z);
    frame.rotation.y = rotY;
    this.group.add(frame);
  }

  private put(name: string, x: number, z: number, rotY: number, scale = 1): THREE.Group | null {
    const inst = this.assets.instance(name);
    if (!inst) return null;
    inst.position.set(x, FLOOR_Y, z);
    inst.rotation.y = rotY;
    inst.scale.multiplyScalar(scale);
    this.group.add(inst);
    return inst;
  }

  // =========================================================================
  // 宽敞主卧（x ∈ [0, 7], z ∈ [-5, 0]，35㎡）
  // =========================================================================

  private buildBedroom() {
    const g = this.group;

    // 1. 乡村车木立柱实木双人床（居中靠北墙 z=-3.65，视野舒展）
    const bed = new THREE.Group();
    const woodMat = this.mats.woodDark;
    const frameMat = this.mats.wood;

    const postCoords: Array<[number, number, number]> = [
      [-0.86, -1.04, 1.12], [0.86, -1.04, 1.12],
      [-0.86, 1.04, 0.64],  [0.86, 1.04, 0.64],
    ];
    for (const [px, pz, ph] of postCoords) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, ph, 12), woodMat);
      post.position.set(px, ph / 2, pz);
      bed.add(post);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), woodMat);
      finial.position.set(px, ph + 0.03, pz);
      bed.add(finial);
    }

    const headRailBot = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.05), woodMat);
    headRailBot.position.set(0, 0.36, -1.04);
    const headRailTop = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.065, 0.055), woodMat);
    headRailTop.position.set(0, 1.02, -1.04);
    bed.add(headRailBot, headRailTop);
    for (let i = -4; i <= 4; i++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.66, 8), frameMat);
      sp.position.set(i * 0.175, 0.69, -1.04);
      bed.add(sp);
    }

    const sideRailL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 2.08), frameMat);
    sideRailL.position.set(-0.86, 0.28, 0);
    const sideRailR = sideRailL.clone();
    sideRailR.position.x = 0.86;
    const footRail = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 0.05), frameMat);
    footRail.position.set(0, 0.32, 1.04);
    bed.add(sideRailL, sideRailR, footRail);

    const linenMat = getFabric('bed-linen', '#f5efe2', { pattern: 'linen', repeat: [3, 3] });
    const skirtBase = new THREE.Mesh(soft(1.7, 0.26, 2.04, 0.04), linenMat);
    skirtBase.position.set(0, 0.22, 0);
    const mattress = new THREE.Mesh(soft(1.64, 0.22, 1.98, 0.06), linenMat);
    mattress.position.set(0, 0.41, 0);
    bed.add(skirtBase, mattress);

    const duvetGlb = this.assets.instance('duvet');
    if (duvetGlb) {
      duvetGlb.position.set(0, 0.44, 0.08);
      duvetGlb.rotation.y = Math.PI;
      duvetGlb.scale.set(1.08, 1.0, 1.04);
      duvetGlb.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) { m.material = linenMat; m.castShadow = m.receiveShadow = true; }
      });
      bed.add(duvetGlb);
    }

    const knitMat = getFabric('bed-knit', '#cbb694', { pattern: 'knit', repeat: [4, 2] });
    knitMat.side = THREE.DoubleSide;
    const throwGeo = new THREE.PlaneGeometry(1.72, 0.82, 18, 12);
    const tPos = throwGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const px = tPos.getX(i), py = tPos.getY(i);
      const edgeX = Math.max(0, Math.abs(px) - 0.8) / 0.06;
      const fold = Math.sin(px * 9.5 + py * 3.0) * 0.016 + Math.cos(py * 14) * 0.008;
      tPos.setZ(i, fold - edgeX * edgeX * 0.08);
    }
    throwGeo.computeVertexNormals();
    const throwBlanket = new THREE.Mesh(throwGeo, knitMat);
    throwBlanket.rotation.x = -Math.PI / 2;
    throwBlanket.position.set(0, 0.625, 0.54);
    throwBlanket.castShadow = throwBlanket.receiveShadow = true;
    bed.add(throwBlanket);

    const pillowMat = getFabric('pillow-linen', '#f8f3e8', { pattern: 'linen', repeat: [2, 2] });
    for (const [px, ry] of [[-0.4, 0.08], [0.4, -0.08]]) {
      const pil = this.assets.instance('pillow');
      if (pil) {
        pil.position.set(px, 0.52, -0.76);
        pil.rotation.set(-0.22, ry, 0);
        pil.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) { m.material = pillowMat; m.castShadow = m.receiveShadow = true; }
        });
        bed.add(pil);
      }
    }
    const sagePillow = new THREE.Mesh(
      soft(0.48, 0.16, 0.36, 0.065),
      getFabric('pillow-sage', '#8e9d7d', { pattern: 'floral', accent: '#dfe4d4', repeat: [2, 2] }),
    );
    sagePillow.position.set(0.02, 0.61, -0.52);
    sagePillow.rotation.set(-0.34, 0.08, 0.04);
    bed.add(sagePillow);

    bed.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    bed.position.set(3.55, FLOOR_Y, -3.65);
    g.add(bed);

    // 2. 宽大矩形粗黄麻编织地毯
    const juteMat = getFabric('bedroom-jute', '#c4a77b', { pattern: 'jute', repeat: [6, 4] });
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.5), juteMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(3.55, FLOOR_Y + 0.01, -2.8);
    rug.receiveShadow = true;
    g.add(rug);

    // 3. 床两侧床头柜（按包围盒精确落桌，绝不浮空！）
    const nsLeft = this.put('painted_wooden_nightstand', 2.1, -4.38, Math.PI, 0.96);
    const nsLeftTop = nsLeft ? new THREE.Box3().setFromObject(nsLeft).max.y : FLOOR_Y + 0.6;
    this.makeBookStack(2.04, nsLeftTop, -4.34, 0.18, 2);
    this.makePitcherBouquet(2.22, nsLeftTop, -4.42, 0.72, [0xfefcf5, 0xf6eed0, 0xdfe8d2]);

    const nsRight = this.put('small_wooden_table_01', 5.0, -4.38, 0, 0.96);
    const nsRightTop = nsRight ? new THREE.Box3().setFromObject(nsRight).max.y : FLOOR_Y + 0.48;
    this.makeBookStack(4.92, nsRightTop, -4.34, -0.15, 2);
    this.makePitcherBouquet(5.08, nsRightTop, -4.42, 0.8, [0xfefcf5, 0xf5ecc8, 0xe8efe0]);

    // 4. 北墙复古装裱植物标本画 ×3 + 干薰衣草束 ×2 + 置物架与垂吊常春藤
    this.makeFramedArt(3.55, 2.02, -4.9, 0, 0.48, 0.62, 'art-bed-1', 'herb');
    this.makeFramedArt(2.85, 1.94, -4.9, 0, 0.32, 0.4, 'art-bed-2', 'flower');
    this.makeFramedArt(2.35, 1.84, -4.9, 0, 0.4, 0.34, 'art-bed-3', 'landscape');
    this.makeDriedLavender(2.35, 2.52, -4.88, 0);
    this.makeDriedLavender(5.15, 2.12, -4.88, 0);

    const bshelf = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.22), this.mats.woodDark);
    bshelf.position.set(4.85, 2.32, -4.84);
    bshelf.castShadow = true;
    g.add(bshelf);
    for (const bx of [4.42, 5.28]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.18), this.mats.woodDark);
      br.position.set(bx, 2.24, -4.86);
      g.add(br);
    }
    const lidPot = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.078, 0.14, 14), this.mats.ceramicFloral);
    lidPot.position.set(5.16, 2.41, -4.84);
    g.add(lidPot);
    this.makeHerbPot(4.6, 2.34, -4.84, 1.0);
    this.makeTrailingVine(4.6, 2.36, -4.76, 0.78, 0.16);

    // 5. 卧室花瓣玻璃吊灯（适配 3.1m 层高）
    const lamp = new THREE.Group();
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.68, 6), this.mats.brass);
    wire.position.y = 2.66;
    lamp.add(wire);
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.23, 0.1, 16, 1, true),
      new THREE.MeshPhysicalMaterial({
        color: 0xfbf6ea, emissive: new THREE.Color(0xffe0a8), emissiveIntensity: 0.22,
        roughness: 0.25, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
      }),
    );
    shade.position.y = 2.32;
    lamp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffe6b3 }));
    bulb.position.y = 2.27;
    lamp.add(bulb);
    lamp.position.set(3.55, FLOOR_Y, -2.85);
    g.add(lamp);

    // 6. 东大窗（x=7, z=-2.5）窗帘杆 + 左右透光白纱帘 + 窗台绣球香草盆栽
    this.addCurtainPair(6.84, -2.5, -Math.PI / 2, 1.92, 2.52, 2.36, false);
    this.makeHerbPot(6.84, 0.96, -2.95, 0.95, 0xf2b8cc);
    this.makeHerbPot(6.84, 0.96, -2.5, 0.9);
    this.makeHerbPot(6.84, 0.96, -2.08, 0.88, 0xfbf8f0);
    this.makeTrailingVine(6.82, 2.5, -3.22, 0.58, 0.12);

    // 7. 西隔墙严丝合缝满书架（x=0.34, z=-0.95，与书桌彻底分离零穿模！）
    this.makeFilledBookcase(0.34, -0.95, Math.PI / 2, 1.24, 1.76);

    // 8. 靠东窗阳光书桌 + 手工实木温莎椅（x=5.65, z=-0.85，宽敞明亮不挡路）
    const desk = new THREE.Group();
    const dTop = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.048, 0.56), this.mats.wood);
    dTop.position.y = 0.75;
    dTop.castShadow = dTop.receiveShadow = true;
    desk.add(dTop);
    for (const [lx, lz] of [[-0.48, -0.23], [0.48, -0.23], [-0.48, 0.23], [0.48, 0.23]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.73, 8), this.mats.woodDark);
      leg.position.set(lx, 0.365, lz);
      leg.castShadow = true;
      desk.add(leg);
    }
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.08, 12), this.mats.ceramicFloral);
    mug.position.set(-0.28, 0.815, 0.06);
    desk.add(mug);
    desk.position.set(5.6, FLOOR_Y, -0.78);
    g.add(desk);
    this.makeBookStack(5.78, FLOOR_Y + 0.775, -0.82, -0.18, 2);
    this.makeCottageChair(5.55, -1.42, 0.12);

    // 床边编织收纳篮（装满卷起的奶油针织毯）
    const bBasket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.17, 0.34, 16),
      getFabric('bed-basket', '#ba9868', { pattern: 'jute', repeat: [3, 2] }),
    );
    bBasket.position.set(6.35, FLOOR_Y + 0.17, -2.55);
    bBasket.castShadow = true;
    g.add(bBasket);
    const rolledBlanket = new THREE.Mesh(soft(0.28, 0.12, 0.24, 0.05), getFabric('bed-knit', '#cbb694', { pattern: 'knit' }));
    rolledBlanket.position.set(6.35, FLOOR_Y + 0.34, -2.55);
    rolledBlanket.rotation.z = 0.2;
    g.add(rolledBlanket);

    // 9. 充盈卧室：床尾软包实木长凳 + 西北双门乡村衣柜 + 复古拱形全身穿衣镜
    const bench = new THREE.Group();
    const bPad = new THREE.Mesh(soft(1.24, 0.14, 0.42, 0.045), getFabric('bench-linen', '#dfd5c2', { pattern: 'linen' }));
    bPad.position.y = 0.44;
    bPad.castShadow = bPad.receiveShadow = true;
    bench.add(bPad);
    for (const [lx, lz] of [[-0.52, -0.15], [0.52, -0.15], [-0.52, 0.15], [0.52, 0.15]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.38, 8), this.mats.woodDark);
      leg.position.set(lx, 0.19, lz);
      leg.castShadow = true;
      bench.add(leg);
    }
    bench.position.set(3.55, FLOOR_Y, -2.18);
    g.add(bench);

    const ward = new THREE.Group();
    const wBody = new THREE.Mesh(soft(0.56, 2.02, 1.24, 0.02), this.mats.wood);
    wBody.position.y = 1.01;
    wBody.castShadow = wBody.receiveShadow = true;
    const wTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 1.32), this.mats.woodDark);
    wTop.position.y = 2.04;
    ward.add(wBody, wTop);
    for (const dz of [-0.3, 0.3]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.76, 0.54), this.mats.woodDark);
      panel.position.set(0.28, 1.0, dz);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), this.mats.brass);
      knob.position.set(0.31, 1.0, dz > 0 ? 0.08 : -0.08);
      ward.add(panel, knob);
    }
    ward.position.set(0.45, FLOOR_Y, -3.95);
    g.add(ward);

    const mirror = new THREE.Group();
    const mFrame = new THREE.Mesh(soft(0.64, 1.68, 0.05, 0.02), this.mats.woodDark);
    mFrame.position.y = 0.84;
    const mGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.54, 1.56),
      new THREE.MeshPhysicalMaterial({ color: 0xdce6e8, metalness: 0.92, roughness: 0.06, clearcoat: 1.0 }),
    );
    mGlass.position.set(0, 0.84, 0.028);
    mirror.add(mFrame, mGlass);
    mirror.position.set(6.25, FLOOR_Y, -4.55);
    mirror.rotation.y = -0.45;
    g.add(mirror);

    this.addCol(3.55, -3.65, 0.92, 1.1);
    this.addCol(3.55, -2.18, 0.65, 0.25);
    this.addCol(2.1, -4.38, 0.35, 0.35);
    this.addCol(5.0, -4.38, 0.35, 0.35);
    this.addCol(0.34, -0.95, 0.24, 0.68);
    this.addCol(0.45, -3.95, 0.35, 0.68);
    this.addCol(5.6, -0.78, 0.62, 0.36);
    this.addCol(5.55, -1.42, 0.28, 0.28);
  }

  // =========================================================================
  // 宽敞乡村厨房与餐厅（x ∈ [0, 7], z ∈ [0, 5]，35㎡）
  // =========================================================================

  private buildKitchen() {
    const g = this.group;

    // 0. 手工釉面祖母绿小方砖厨房背墙（东墙 x=6.89，精准避开东窗 z∈[1.72, 3.28]）
    const mkTilePanel = (w: number, h: number, y: number, z: number) => {
      const m = this.mats.emeraldTile.clone();
      for (const k of ['map', 'bumpMap', 'roughnessMap'] as const) {
        const t = m[k];
        if (t) {
          m[k] = t.clone();
          m[k]!.repeat.set(w / 0.65, h / 0.65);
          m[k]!.needsUpdate = true;
        }
      }
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.022, h, w), m);
      p.position.set(6.89, y, z);
      p.receiveShadow = true;
      g.add(p);
    };
    mkTilePanel(1.58, 1.38, 1.62, 0.91);
    mkTilePanel(1.56, 0.2, 0.94, 2.5);
    mkTilePanel(1.38, 1.38, 1.62, 3.97);

    // 厨房黑铁复古壁灯 + 莫奈风林地挂画
    this.makeFramedArt(6.88, 2.48, 0.56, -Math.PI / 2, 0.4, 0.48, 'art-kit-1', 'landscape');
    this.makeFramedArt(6.88, 2.48, 1.06, -Math.PI / 2, 0.4, 0.48, 'art-kit-2', 'herb');
    const sconce = new THREE.Group();
    const baseP = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 12), this.mats.wroughtIron);
    baseP.rotation.z = Math.PI / 2;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), this.mats.wroughtIron);
    arm.rotation.z = Math.PI / 2 - 0.35;
    arm.position.set(-0.1, 0.04, 0);
    const shadeS = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.11, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x242320, roughness: 0.38, metalness: 0.65, side: THREE.DoubleSide }),
    );
    shadeS.position.set(-0.2, 0.03, 0);
    shadeS.rotation.z = 0.25;
    const bulbS = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe49e }));
    bulbS.position.set(-0.2, -0.01, 0);
    sconce.add(baseP, arm, shadeS, bulbS);
    sconce.position.set(6.88, 2.82, 0.82);
    g.add(sconce);

    // 1. 东墙主农舍橱柜（x=6.56, z=2.75，长 3.1m，白瓷水槽精准居中东窗 z=2.5）
    this.buildFarmhouseCounter(6.56, 2.5, 3.1, -Math.PI / 2);

    // 2. 东墙北端复古奶油灶台 + 红铜汤锅（x=6.54, z=0.58）
    this.buildVintageStove(6.54, 0.58, -Math.PI / 2);

    // 3. 开放双层木搁架（实墙段 z=0.82，绝不遮窗）+ 蓝花盘 + 谷物罐 + 悬挂铜锅
    const shelfGroup = new THREE.Group();
    for (const sy of [1.72, 2.14]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 1.24), this.mats.woodDark);
      board.position.set(0, sy, 0);
      board.castShadow = board.receiveShadow = true;
      shelfGroup.add(board);
      for (const bz of [-0.44, 0.44]) {
        const br = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.035), this.mats.woodDark);
        br.position.set(0.03, sy - 0.08, bz);
        shelfGroup.add(br);
      }
    }
    for (const pz of [-0.32, 0.0, 0.32]) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.018, 18), this.mats.ceramicFloral);
      plate.rotation.z = Math.PI / 2 - 0.18;
      plate.position.set(0.05, 1.86, pz);
      shelfGroup.add(plate);
    }
    const grainColors = [0xc9a86a, 0x8b623c, 0xd8c494];
    for (let i = 0; i < 3; i++) {
      const jz = -0.36 + i * 0.24;
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.052, 0.14, 12),
        new THREE.MeshPhysicalMaterial({ color: 0xe6f0ec, transparent: true, opacity: 0.45, roughness: 0.1 }),
      );
      jar.position.set(-0.02, 2.23, jz);
      const fill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.045, 0.09, 10),
        new THREE.MeshStandardMaterial({ color: grainColors[i], roughness: 0.9 }),
      );
      fill.position.set(-0.02, 2.21, jz);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.022, 12), this.mats.woodDark);
      lid.position.set(-0.02, 2.31, jz);
      shelfGroup.add(jar, fill, lid);
    }
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xb86d3b, roughness: 0.28, metalness: 0.82 });
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1.04, 8), this.mats.wroughtIron);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(-0.02, 1.6, 0);
    shelfGroup.add(rail);
    for (const [pz, r] of [[-0.26, 0.13], [0.06, 0.1]]) {
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, 0.035, 18), copperMat);
      pan.rotation.z = Math.PI / 2;
      pan.position.set(-0.04, 1.36, pz);
      pan.castShadow = true;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.16, 0.022), this.mats.wroughtIron);
      handle.position.set(-0.04, 1.52, pz);
      shelfGroup.add(pan, handle);
    }
    shelfGroup.position.set(6.78, FLOOR_Y, 0.82);
    g.add(shelfGroup);
    this.makeTrailingVine(6.76, FLOOR_Y + 2.16, 1.28, 0.65, 0.12);

    // 4. 复古金属穹顶吊灯（适配 3.1m 层高，悬于餐桌正中）
    const lamp = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.78, 8), this.mats.wroughtIron);
    rod.position.y = 2.66;
    lamp.add(rod);
    const domeOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.29, 0.17, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x3b3328, roughness: 0.42, metalness: 0.72, side: THREE.FrontSide }),
    );
    domeOuter.position.y = 2.24;
    domeOuter.castShadow = true;
    const domeInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.285, 0.165, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xd9a85c, emissive: new THREE.Color(0xffb454), emissiveIntensity: 0.35,
        roughness: 0.35, metalness: 0.65, side: THREE.BackSide,
      }),
    );
    domeInner.position.y = 2.24;
    const edison = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe29e }));
    edison.scale.y = 1.3;
    edison.position.y = 2.17;
    lamp.add(domeOuter, domeInner, edison);
    lamp.position.set(3.35, FLOOR_Y, 2.45);
    g.add(lamp);

    // 5. 宽敞厨房餐厅区（暖砖红地毯 + 格纹实木餐桌 + 4 把统一手工实木温莎椅，绝不拥挤！）
    const kRug = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 2.2),
      getFabric('kitchen-warm-rug', '#a43a34', { pattern: 'linen', border: '#c48a68', repeat: [3, 2] }),
    );
    kRug.rotation.x = -Math.PI / 2;
    kRug.position.set(3.35, FLOOR_Y + 0.008, 2.45);
    kRug.receiveShadow = true;
    g.add(kRug);

    this.put('dining_table', 3.35, 2.45, 0, 0.88);
    this.makeCottageChair(3.35, 1.48, 0);
    this.makeCottageChair(3.35, 3.42, Math.PI);
    this.makeCottageChair(2.22, 2.45, Math.PI / 2);
    this.makeCottageChair(4.48, 2.45, -Math.PI / 2);
    this.makePitcherBouquet(3.45, FLOOR_Y + 0.79, 2.35, 1.05, [0xf6b8cc, 0xfefcf5, 0xe896b2, 0xf5e8c4]);
    this.put('wooden_bowl_01', 2.98, 2.58, 0.3, 0.95);
    this.makeBookStack(3.72, FLOOR_Y + 0.79, 2.65, 0.25, 1);

    // 6. 窗台香草盆栽（东窗 z=2.5 与南窗 x=3.5）+ 蕾丝短帘
    this.makeHerbPot(6.84, 0.96, 2.08, 0.92);
    this.makeHerbPot(6.84, 0.96, 2.92, 0.95);
    this.makeHerbPot(3.12, 0.96, 4.84, 0.88);
    this.makeHerbPot(3.5, 0.96, 4.84, 0.86, 0xfefcf5);
    this.makeHerbPot(3.88, 0.96, 4.84, 0.88);

    this.addCurtainPair(6.84, 2.5, -Math.PI / 2, 1.76, 2.46, 0.96, true);
    this.addCurtainPair(3.5, 4.84, Math.PI, 1.76, 2.42, 0.96, true);

    // 7. 西北实墙满格餐边书架（x=0.34, z=0.95）+ 盆栽 + 矮木凳
    this.makeFilledBookcase(0.34, 0.95, Math.PI / 2, 1.18, 1.72);
    this.put('potted_plant_04', 0.75, 4.45, 0.4, 0.78);
    this.put('wooden_stool_01', 1.45, 4.15, 0.5, 0.88);
    this.makeDriedLavender(0.14, 2.45, 3.85, Math.PI / 2);

    // 乡村橡木料理备餐台/边柜（充盈厨房南角不挡动线）
    const island = new THREE.Group();
    const iBody = new THREE.Mesh(soft(1.45, 0.84, 0.58, 0.02), new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.8 }));
    iBody.position.y = 0.42;
    iBody.castShadow = iBody.receiveShadow = true;
    const iTop = new THREE.Mesh(soft(1.54, 0.055, 0.66, 0.015), this.mats.wood);
    iTop.position.y = 0.865;
    iTop.castShadow = iTop.receiveShadow = true;
    island.add(iBody, iTop);
    const breadBasket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.13, 0.09, 14),
      getFabric('bread-bsk', '#c29e6c', { pattern: 'jute' }),
    );
    breadBasket.position.set(-0.35, 0.935, 0);
    const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), this.mats.ceramicFloral);
    teapot.position.set(0.32, 0.97, 0.02);
    island.add(breadBasket, teapot);
    island.position.set(5.15, FLOOR_Y, 4.48);
    g.add(island);

    this.addCol(6.56, 2.5, 0.38, 1.62);
    this.addCol(6.54, 0.58, 0.38, 0.46);
    this.addCol(3.35, 2.45, 0.92, 0.58);
    this.addCol(0.34, 0.95, 0.24, 0.65);
    this.addCol(5.15, 4.48, 0.8, 0.36);
  }

  private buildFarmhouseCounter(x: number, z: number, len: number, rotY: number) {
    const c = new THREE.Group();
    const cabW = 0.64;
    const cabH = 0.85;
    const sideLen = (len - 0.9) / 2;

    for (const side of [-1, 1]) {
      const sx = side * (0.45 + sideLen / 2);
      const box = new THREE.Mesh(new THREE.BoxGeometry(sideLen, cabH, cabW), this.mats.wood);
      box.position.set(sx, cabH / 2, 0);
      box.castShadow = box.receiveShadow = true;
      c.add(box);

      for (const dy of [0.69, 0.49]) {
        const drawer = new THREE.Mesh(new THREE.BoxGeometry(sideLen - 0.08, 0.16, 0.025), this.mats.woodDark);
        drawer.position.set(sx, dy, cabW / 2 + 0.01);
        const pull = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 6, 12, Math.PI), this.mats.wroughtIron);
        pull.rotation.z = Math.PI;
        pull.position.set(sx, dy + 0.01, cabW / 2 + 0.028);
        c.add(drawer, pull);
      }
      const door = new THREE.Mesh(new THREE.BoxGeometry(sideLen - 0.08, 0.32, 0.025), this.mats.woodDark);
      door.position.set(sx, 0.2, cabW / 2 + 0.01);
      c.add(door);
    }

    for (const side of [-1, 1]) {
      const sx = side * (0.42 + sideLen / 2);
      const top = new THREE.Mesh(soft(sideLen + 0.1, 0.055, cabW + 0.05, 0.012), this.mats.floorWood);
      top.position.set(sx, cabH + 0.025, 0.01);
      top.castShadow = top.receiveShadow = true;
      c.add(top);
    }
    const backStrip = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.055, 0.16), this.mats.floorWood);
    backStrip.position.set(0, cabH + 0.025, -cabW / 2 + 0.08);
    c.add(backStrip);

    const sinkMat = this.mats.ceramicCream;
    const sinkFront = new THREE.Mesh(soft(0.78, 0.24, 0.06, 0.015), sinkMat);
    sinkFront.position.set(0, cabH - 0.07, cabW / 2 - 0.01);
    const sinkBot = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.5), sinkMat);
    sinkBot.position.set(0, cabH - 0.17, 0.04);
    const sinkL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.52), sinkMat);
    sinkL.position.set(-0.37, cabH - 0.07, 0.04);
    const sinkR = sinkL.clone();
    sinkR.position.x = 0.37;
    const sinkBack = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.24, 0.05), sinkMat);
    sinkBack.position.set(0, cabH - 0.07, -0.2);
    c.add(sinkFront, sinkBot, sinkL, sinkR, sinkBack);

    const towelMat = getFabric('dish-towel', '#f5efe4', { stripes: '#b85c5c', pattern: 'linen', repeat: [2, 2] });
    const towel = new THREE.Mesh(soft(0.18, 0.26, 0.02, 0.008), towelMat);
    towel.position.set(0.16, cabH - 0.11, cabW / 2 + 0.028);
    c.add(towel);

    const brass = this.mats.brass;
    for (const fx of [-0.08, 0.08]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.1, 10), brass);
      post.position.set(fx, cabH + 0.09, -0.23);
      c.add(post);
    }
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.17, 10), brass);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, cabH + 0.13, -0.23);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.2, 10), brass);
    neck.position.set(0, cabH + 0.22, -0.23);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 8, 16, Math.PI), brass);
    arc.rotation.y = Math.PI / 2;
    arc.position.set(0, cabH + 0.32, -0.155);
    c.add(bridge, neck, arc);

    const skirtGeo = new THREE.PlaneGeometry(0.86, 0.65, 24, 4);
    const sp = skirtGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const px = sp.getX(i), py = sp.getY(i);
      sp.setZ(i, Math.sin(px * 44) * 0.022 * (0.65 - py * 0.5));
    }
    skirtGeo.computeVertexNormals();
    const skirtMat = getFabric('kitchen-floral-skirt', '#f4ede0', {
      pattern: 'floral', accent: '#b8767a', repeat: [2.4, 1.5],
    });
    skirtMat.side = THREE.DoubleSide;
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.set(0, 0.34, cabW / 2 - 0.04);
    skirt.castShadow = skirt.receiveShadow = true;
    c.add(skirt);

    const board1 = new THREE.Mesh(soft(0.24, 0.36, 0.022, 0.008), this.mats.wood);
    board1.position.set(-1.15, cabH + 0.21, -0.22);
    board1.rotation.set(-0.18, 0.12, 0.04);
    const board2 = new THREE.Mesh(soft(0.18, 0.28, 0.02, 0.008), this.mats.woodDark);
    board2.position.set(-1.0, cabH + 0.17, -0.19);
    board2.rotation.set(-0.22, -0.08, -0.05);
    c.add(board1, board2);

    for (let i = 0; i < 4; i++) {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.015, 16), this.mats.ceramicCream);
      pl.position.set(0.86, cabH + 0.062 + i * 0.016, 0.02);
      c.add(pl);
    }

    const soap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.032, 0.13, 12),
      new THREE.MeshPhysicalMaterial({ color: 0x5c361a, roughness: 0.15, transparent: true, opacity: 0.85 }),
    );
    soap.position.set(-0.28, cabH + 0.11, -0.14);
    c.add(soap);

    c.position.set(x, FLOOR_Y, z);
    c.rotation.y = rotY;
    this.group.add(c);

    this.makePitcherBouquet(x - 0.02, FLOOR_Y + cabH + 0.055, z + 1.15, 0.92, [0xfefcf5, 0xf6e8b8, 0xf4c8d4]);
  }

  private buildVintageStove(x: number, z: number, rotY: number) {
    const st = new THREE.Group();
    const cream = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.32, metalness: 0.08 });
    const body = new THREE.Mesh(soft(0.82, 0.85, 0.64, 0.02), cream);
    body.position.y = 0.425;
    body.castShadow = body.receiveShadow = true;
    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.03, 0.64), this.mats.wroughtIron);
    topPlate.position.y = 0.865;
    st.add(body, topPlate);

    for (let i = -2; i <= 2; i++) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.025, 10), this.mats.brass);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(i * 0.14, 0.77, 0.33);
      st.add(knob);
    }

    const oven = new THREE.Mesh(soft(0.66, 0.44, 0.03, 0.015), cream);
    oven.position.set(0, 0.42, 0.32);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.54, 8), this.mats.brass);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.58, 0.37);
    st.add(oven, bar);

    const copper = new THREE.MeshStandardMaterial({ color: 0xc2743e, roughness: 0.24, metalness: 0.85 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.12, 0.15, 18), copper);
    pot.position.set(0.08, 0.955, 0.02);
    pot.castShadow = true;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.025, 18), copper);
    lid.position.set(0.08, 1.04, 0.02);
    const lidHandle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 12, Math.PI), this.mats.wroughtIron);
    lidHandle.position.set(0.08, 1.055, 0.02);
    st.add(pot, lid, lidHandle);

    st.position.set(x, FLOOR_Y, z);
    st.rotation.y = rotY;
    this.group.add(st);
  }

  // =========================================================================
  // 宽敞阳光客厅（x ∈ [-7, 0], z ∈ [-5, 5]，70㎡）
  // =========================================================================

  private buildLiving() {
    const g = this.group;

    // 摇椅 + 手工实木会客椅（绝不穿模！）
    this.put('Rockingchair_01', -5.25, -2.55, Math.PI * 0.62, 0.98);
    this.makeCottageChair(-1.65, -1.65, -Math.PI * 0.62);
    this.put('potted_plant_04', -0.75, 4.25, 0.6, 0.85);
    this.put('ceramic_pot', -6.35, 4.35, 0, 0.95);

    // 客厅西墙南段满书架 + 东隔墙满书架（全部严丝合缝，彻底消除空书架与浮空书！）
    this.makeFilledBookcase(-6.64, 4.1, Math.PI / 2, 1.24, 1.82);
    // 将原东隔墙中段书架移至客厅北墙东侧，给无挡门实木楼梯留出宽敞空间！
    this.makeFilledBookcase(-1.35, -4.72, 0, 1.24, 1.82);

    // 圆木茶几（精确贴合桌面高度摆放托盘、茶杯、旧书、蓝花插花与暖光柱蜡烛）
    const tbl = this.put('round_wooden_table_01', -3.45, -1.55, 0.1, 0.84);
    const tblTop = tbl ? new THREE.Box3().setFromObject(tbl).max.y : FLOOR_Y + 0.58;
    this.makeBookStack(-3.58, tblTop, -1.68, 0.35, 2);
    this.makePitcherBouquet(-3.32, tblTop, -1.48, 0.84);
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.016, 16), this.mats.woodDark);
    tray.position.set(-3.46, tblTop + 0.008, -1.34);
    const cup1 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.065, 12), this.mats.ceramicCream);
    cup1.position.set(-3.42, tblTop + 0.048, -1.31);
    const candleJar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.036, 0.1, 12),
      new THREE.MeshPhysicalMaterial({ color: 0xffe8b8, emissive: new THREE.Color(0xff9e38), emissiveIntensity: 0.9, transparent: true, opacity: 0.78, roughness: 0.15 }),
    );
    candleJar.position.set(-3.52, tblTop + 0.062, -1.37);
    g.add(tray, cup1, candleJar);

    // 客厅暖光落地灯（独立立于沙发右后角）
    const flamp = new THREE.Group();
    const fbase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.025, 16), this.mats.brass);
    const fpole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 1.62, 10), this.mats.brass);
    fpole.position.y = 0.81;
    const fshade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 0.29, 18, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xf7ecd4, emissive: new THREE.Color(0xffb454), emissiveIntensity: 0.42, roughness: 0.88, side: THREE.DoubleSide }),
    );
    fshade.position.y = 1.58;
    flamp.add(fbase, fpole, fshade);
    flamp.position.set(-1.55, FLOOR_Y, -3.95);
    g.add(flamp);

    // 客厅窗边室内阳光小树（西北角）
    const indoorTree = this.assets.instance('tree_small_02');
    if (indoorTree) {
      indoorTree.position.set(-6.05, FLOOR_Y + 0.24, -4.15);
      indoorTree.scale.setScalar(0.4);
      g.add(indoorTree);
      const basket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.2, 0.34, 16),
        getFabric('tree-basket', '#b89464', { pattern: 'jute', repeat: [3, 2] }),
      );
      basket.position.set(-6.05, FLOOR_Y + 0.17, -4.15);
      basket.castShadow = true;
      g.add(basket);
    }

    // 西墙正中乡村毛石暖炉（x=-6.72, z=0.0，与屋顶烟囱上下垂直对齐！）
    const fp = new THREE.Group();
    const stoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.22, 1.64), this.mats.stoneBase);
    stoneBody.position.set(0, 0.61, 0);
    stoneBody.castShadow = stoneBody.receiveShadow = true;
    const chimneyShaft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.85, 1.06), this.mats.stoneBase);
    chimneyShaft.position.set(-0.04, 2.1, 0);
    chimneyShaft.castShadow = chimneyShaft.receiveShadow = true;
    const hearthBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.66, 0.86), new THREE.MeshStandardMaterial({ color: 0x1e1a16, roughness: 0.95 }));
    hearthBox.position.set(0.15, 0.36, 0);
    const mantel = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.11, 1.82), this.mats.woodDark);
    mantel.position.set(0.04, 1.25, 0);
    mantel.castShadow = true;
    for (const [lz, ry] of [[-0.16, 0.3], [0.14, -0.4], [0, 0.05]]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.42, 8), this.mats.woodDark);
      log.rotation.x = Math.PI / 2;
      log.rotation.z = ry;
      log.position.set(0.17, 0.12, lz);
      fp.add(log);
    }
    // 可交互动态火焰壁炉（靠近按 E 点火 / 熄火！）
    const fireGroup = new THREE.Group();
    fireGroup.position.set(0.21, 0.16, 0);
    const ember = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.14, 1),
      new THREE.MeshBasicMaterial({ color: 0xff6e1a }),
    );
    ember.scale.set(0.75, 0.45, 1.45);
    fireGroup.add(ember);
    this.fireFlames = [];
    const flameSpecs: Array<[number, number, number, number, number]> = [
      [0, 0.18, 0, 0.11, 0xff7b1c],
      [0.02, 0.16, -0.11, 0.085, 0xffa62b],
      [0.02, 0.15, 0.11, 0.085, 0xff9824],
      [0.03, 0.13, 0, 0.065, 0xffe46b],
    ];
    for (const [fx, fy, fz, fr, fcol] of flameSpecs) {
      const fl = new THREE.Mesh(
        new THREE.ConeGeometry(fr, fr * 2.8, 7),
        new THREE.MeshBasicMaterial({ color: fcol, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      fl.position.set(fx, fy, fz);
      fireGroup.add(fl);
      this.fireFlames.push(fl);
    }
    this.fireLight = new THREE.PointLight(0xff8c34, 2.2, 8.5, 1.6);
    this.fireLight.position.set(0.42, 0.38, 0);
    fireGroup.add(this.fireLight);
    this.fireGroup = fireGroup;
    fp.add(stoneBody, chimneyShaft, hearthBox, mantel, fireGroup);
    fp.position.set(-6.72, FLOOR_Y, 0.0);
    g.add(fp);
    this.makeHerbPot(-6.56, FLOOR_Y + 1.305, -0.6, 0.85);
    this.makeBookStack(-6.56, FLOOR_Y + 1.305, 0.54, 0.2, 2);
    this.makeFramedArt(-6.5, FLOOR_Y + 1.84, 0.0, Math.PI / 2, 0.58, 0.48, 'art-fp-1', 'landscape');

    // 宽大亚麻三人沙发（离北窗留足 0.85m 通道，且窗扇向外推开零穿模！）
    const sofa = new THREE.Group();
    const fab = getFabric('sofa-linen', '#c4b698', { pattern: 'linen', repeat: [3, 3] });
    const seat = new THREE.Mesh(soft(2.15, 0.3, 0.9, 0.08), fab);
    seat.position.y = 0.35;
    const back = new THREE.Mesh(soft(2.15, 0.56, 0.25, 0.08), fab);
    back.position.set(0, 0.72, -0.34);
    sofa.add(seat, back);
    for (const sx of [-1.08, 1.08]) {
      const arm = new THREE.Mesh(soft(0.24, 0.5, 0.9, 0.08), fab);
      arm.position.set(sx, 0.54, 0);
      sofa.add(arm);
    }
    for (const px of [-0.54, 0.54]) {
      const cush = new THREE.Mesh(soft(0.98, 0.16, 0.78, 0.065), getFabric('sofa-cush', '#d5c9af', { pattern: 'linen' }));
      cush.position.set(px, 0.56, 0.03);
      sofa.add(cush);
    }
    const p1 = new THREE.Mesh(soft(0.4, 0.36, 0.15, 0.055), getFabric('sofa-pil1', '#8e9d7d', { pattern: 'floral', accent: '#e4e8d8' }));
    p1.position.set(-0.74, 0.76, -0.15);
    p1.rotation.set(-0.22, 0.28, 0.12);
    const p2 = new THREE.Mesh(soft(0.38, 0.34, 0.14, 0.055), getFabric('sofa-pil2', '#d4b898', { pattern: 'knit' }));
    p2.position.set(0.72, 0.75, -0.15);
    p2.rotation.set(-0.2, -0.24, -0.08);
    sofa.add(p1, p2);

    const armThrow = new THREE.Mesh(soft(0.28, 0.045, 0.6, 0.02), getFabric('sofa-throw', '#c9b38e', { pattern: 'knit', repeat: [2, 2] }));
    armThrow.position.set(1.08, 0.8, 0.04);
    const armDrop = new THREE.Mesh(soft(0.045, 0.38, 0.56, 0.015), getFabric('sofa-throw', '#c9b38e', { pattern: 'knit', repeat: [2, 2] }));
    armDrop.position.set(1.22, 0.62, 0.04);
    sofa.add(armThrow, armDrop);

    sofa.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    sofa.position.set(-3.45, FLOOR_Y, -3.55);
    g.add(sofa);

    // 边几（放在沙发右侧，与落地灯间距舒展）
    this.put('side_table_01', -1.85, -3.55, 0.12, 0.92);

    // 客厅大编织地毯
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 2.7),
      getFabric('living-rug', '#cbb894', { pattern: 'jute', border: '#8e7a5c', repeat: [5, 4] }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-3.45, FLOOR_Y + 0.01, -1.75);
    rug.receiveShadow = true;
    g.add(rug);

    // 客厅窗帘（适配 14m×10m 新窗位）
    this.addCurtainPair(-3.5, -4.84, 0, 2.32, 2.66, 2.5, false);
    this.addCurtainPair(-6.84, -2.7, Math.PI / 2, 1.66, 2.48, 2.32, false);
    this.addCurtainPair(-6.84, 2.7, Math.PI / 2, 1.66, 2.48, 2.32, false);
    this.addCurtainPair(-4.4, 4.84, Math.PI, 1.72, 2.48, 2.32, false);

    // 隔墙挂画与复古圆钟
    this.makeFramedArt(-0.12, 2.15, 1.15, -Math.PI / 2, 0.44, 0.58, 'art-liv-1', 'herb');
    this.makeFramedArt(-0.12, 2.18, 3.85, -Math.PI / 2, 0.46, 0.4, 'art-liv-2', 'landscape');

    const clock = new THREE.Group();
    const clockFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.028, 24),
      new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.6 }),
    );
    clockFace.rotation.x = Math.PI / 2;
    const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 24), this.mats.woodDark);
    const handH = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.085, 0.006), this.mats.wroughtIron);
    handH.position.set(0, 0.025, 0.018);
    const handM = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.11, 0.006), this.mats.wroughtIron);
    handM.position.set(0.02, 0.018, 0.018);
    handM.rotation.z = 1.15;
    clock.add(clockFace, clockRim, handH, handM);
    clock.position.set(-0.12, 2.42, -0.35);
    clock.rotation.y = -Math.PI / 2;
    g.add(clock);

    // 充盈客厅南半区：圆形地毯 + 南窗软榻长凳 + 复古单人扶手椅 + 针织蒲团 + 玄关条案 + 衣帽架
    const southRug = new THREE.Mesh(
      new THREE.CircleGeometry(1.45, 28),
      getFabric('living-south-rug', '#d6c6a8', { pattern: 'jute', repeat: [4, 4] }),
    );
    southRug.rotation.x = -Math.PI / 2;
    southRug.position.set(-4.1, FLOOR_Y + 0.01, 2.35);
    southRug.receiveShadow = true;
    g.add(southRug);

    const winBench = new THREE.Group();
    const wbBase = new THREE.Mesh(soft(1.62, 0.42, 0.56, 0.02), this.mats.wood);
    wbBase.position.y = 0.21;
    wbBase.castShadow = wbBase.receiveShadow = true;
    const wbCush = new THREE.Mesh(soft(1.58, 0.1, 0.54, 0.04), getFabric('wb-cush', '#ece3d0', { pattern: 'linen' }));
    wbCush.position.y = 0.47;
    const wbPil = new THREE.Mesh(soft(0.36, 0.3, 0.14, 0.05), getFabric('sofa-pil1', '#8e9d7d', { pattern: 'floral', accent: '#e4e8d8' }));
    wbPil.position.set(-0.52, 0.62, 0.12);
    wbPil.rotation.set(0.2, 0.3, 0.1);
    winBench.add(wbBase, wbCush, wbPil);
    winBench.position.set(-4.4, FLOOR_Y, 4.35);
    g.add(winBench);

    const armchair = new THREE.Group();
    const acFab = getFabric('armchair-sage', '#a8b39a', { pattern: 'linen', repeat: [2, 2] });
    const acSeat = new THREE.Mesh(soft(0.78, 0.26, 0.76, 0.07), acFab);
    acSeat.position.y = 0.34;
    const acBack = new THREE.Mesh(soft(0.78, 0.58, 0.2, 0.07), acFab);
    acBack.position.set(0, 0.7, -0.28);
    for (const sx of [-0.36, 0.36]) {
      const arm = new THREE.Mesh(soft(0.16, 0.42, 0.74, 0.06), acFab);
      arm.position.set(sx, 0.5, 0);
      armchair.add(arm);
    }
    armchair.add(acSeat, acBack);
    armchair.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = o.receiveShadow = true; } });
    armchair.position.set(-5.25, FLOOR_Y, 2.2);
    armchair.rotation.y = Math.PI * 0.35;
    g.add(armchair);

    const pouf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.28, 20),
      getFabric('pouf-knit', '#d8c3a0', { pattern: 'knit', repeat: [3, 2] }),
    );
    pouf.position.set(-4.1, FLOOR_Y + 0.14, 2.35);
    pouf.castShadow = pouf.receiveShadow = true;
    g.add(pouf);

    const consoleTbl = new THREE.Group();
    const cTop = new THREE.Mesh(soft(0.4, 0.05, 1.25, 0.015), this.mats.wood);
    cTop.position.y = 0.78;
    cTop.castShadow = cTop.receiveShadow = true;
    const cShelf = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 1.15), this.mats.wood);
    cShelf.position.y = 0.26;
    consoleTbl.add(cTop, cShelf);
    for (const [lx, lz] of [[-0.16, -0.54], [0.16, -0.54], [-0.16, 0.54], [0.16, 0.54]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.76, 8), this.mats.woodDark);
      leg.position.set(lx, 0.38, lz);
      consoleTbl.add(leg);
    }
    consoleTbl.position.set(-0.36, FLOOR_Y, 3.85);
    g.add(consoleTbl);
    this.makePitcherBouquet(-0.36, FLOOR_Y + 0.805, 3.55, 0.82);
    this.makeBookStack(-0.36, FLOOR_Y + 0.805, 4.15, 0.12, 2);

    const rack = new THREE.Group();
    const rBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.05, 12), this.mats.woodDark);
    rBase.position.y = 0.025;
    const rPole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 1.72, 10), this.mats.woodDark);
    rPole.position.y = 0.86;
    rack.add(rBase, rPole);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.18, 6), this.mats.wood);
      peg.position.set(Math.cos(a) * 0.07, 1.56, Math.sin(a) * 0.07);
      peg.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8);
      rack.add(peg);
    }
    rack.position.set(-2.75, FLOOR_Y, 4.55);
    g.add(rack);

    this.addCol(-3.45, -3.55, 1.24, 0.52);
    this.addCol(-3.45, -1.55, 0.54, 0.54);
    this.addCol(-5.25, -2.55, 0.45, 0.45);
    this.addCol(-1.65, -1.65, 0.3, 0.3);
    this.addCol(-1.85, -3.55, 0.32, 0.32);
    this.addCol(-6.72, 0.0, 0.35, 0.92);
    this.addCol(-6.64, 4.1, 0.24, 0.68);
    this.addCol(-1.35, -4.72, 0.68, 0.24);
    this.addCol(-4.4, 4.35, 0.86, 0.32);
    this.addCol(-5.25, 2.2, 0.48, 0.48, Math.PI * 0.35);
    this.addCol(-4.1, 2.35, 0.36, 0.36);
    this.addCol(-0.36, 3.85, 0.26, 0.68);
    this.addCol(-2.75, 4.55, 0.26, 0.26);
    this.addCol(-6.05, -4.15, 0.32, 0.32);
  }

  /** 二楼豪华多室套房：法式主卧大床房 + 独立复古阳光浴室 + 西翼藏书房与观景阳台 */
  private buildLoft() {
    const g = this.group;
    const Y = LOFT_Y;

    // 1. 二楼东北翼 · 法式四柱大床主卧套房
    const loftRug = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 3.6),
      getFabric('loft-rug', '#d8cab0', { pattern: 'jute', border: '#9c8a6c', repeat: [6, 5] }),
    );
    loftRug.rotation.x = -Math.PI / 2;
    loftRug.position.set(4.3, Y + 0.012, -2.3);
    loftRug.receiveShadow = true;
    g.add(loftRug);

    const kingBed = new THREE.Group();
    const kbFrame = new THREE.Mesh(soft(2.1, 0.3, 2.2, 0.04), this.mats.wood);
    kbFrame.position.y = 0.2;
    const kbMattress = new THREE.Mesh(soft(2.0, 0.24, 2.1, 0.06), getFabric('loft-king-linen', '#f7f1e5', { pattern: 'linen', repeat: [3, 3] }));
    kbMattress.position.y = 0.44;
    const kbHead = new THREE.Mesh(soft(2.14, 1.12, 0.12, 0.03), this.mats.woodDark);
    kbHead.position.set(0, 0.66, -1.08);
    const kbThrow = new THREE.Mesh(soft(2.04, 0.05, 0.88, 0.02), getFabric('loft-king-knit', '#b7c2aa', { pattern: 'knit', repeat: [3, 2] }));
    kbThrow.position.set(0, 0.58, 0.52);
    kingBed.add(kbFrame, kbMattress, kbHead, kbThrow);
    for (const [px, pz] of [[-1.02, -1.06], [1.02, -1.06], [-1.02, 1.06], [1.02, 1.06]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 1.95, 10), this.mats.woodDark);
      post.position.set(px, 0.98, pz);
      kingBed.add(post);
    }
    for (const px of [-0.46, 0.46]) {
      const pil = new THREE.Mesh(soft(0.68, 0.16, 0.42, 0.06), getFabric('loft-pil', '#faf6ee', { pattern: 'linen' }));
      pil.position.set(px, 0.62, -0.74);
      pil.rotation.x = -0.18;
      kingBed.add(pil);
    }
    kingBed.position.set(4.5, Y, -3.2);
    g.add(kingBed);
    this.addCol(4.5, -3.2, 1.12, 1.16, 0, 2);

    for (const nx of [2.95, 6.05]) {
      const ns = new THREE.Mesh(soft(0.52, 0.56, 0.46, 0.02), this.mats.wood);
      ns.position.set(nx, Y + 0.28, -4.15);
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.18, 10), this.mats.ceramicCream);
      lampBase.position.set(nx, Y + 0.65, -4.15);
      const lampShade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.14, 0.18, 12, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xfbf0d8, emissive: new THREE.Color(0xffb85c), emissiveIntensity: 0.72, side: THREE.DoubleSide }),
      );
      lampShade.position.set(nx, Y + 0.8, -4.15);
      g.add(ns, lampBase, lampShade);
    }

    // 2. 二楼东南角 · 对标图 1 极简高级胡桃木独立浴室（哑光奶油墙板 + 悬浮温润胡桃木台面 + 嵌入式哑光石材方盆 + 拉丝黄铜弯颈龙头 + 无框通顶大镜 + 天花嵌入式线性光带）
    const bathFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.3),
      new THREE.MeshStandardMaterial({ color: 0xe6e0d6, roughness: 0.42 }),
    );
    bathFloor.rotation.x = -Math.PI / 2;
    bathFloor.position.set(5.1, Y + 0.015, 3.15);
    bathFloor.receiveShadow = true;
    g.add(bathFloor);

    const walnutSatin = this.mats.wood.clone();
    walnutSatin.color = new THREE.Color(0x8e5d3b);
    walnutSatin.roughness = 0.44;
    walnutSatin.metalness = 0.04;
    const matteCreamWall = new THREE.MeshStandardMaterial({ color: 0xece8df, roughness: 0.86, metalness: 0.0 });
    const darkWalnutPanel = new THREE.MeshStandardMaterial({ color: 0x4c3628, roughness: 0.52, metalness: 0.04 });
    const matteStoneSink = new THREE.MeshStandardMaterial({ color: 0x3b352f, roughness: 0.62, metalness: 0.08 });
    const brushedBrass = new THREE.MeshStandardMaterial({ color: 0xc89a4b, roughness: 0.28, metalness: 0.86 });

    const partBase = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.05, 0.1), walnutSatin);
    partBase.position.set(5.1, Y + 0.525, 1.48);
    const partGlass = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.35, 0.035),
      new THREE.MeshPhysicalMaterial({ color: 0xe8eff0, roughness: 0.16, transparent: true, opacity: 0.42, clearcoat: 0.8 }),
    );
    partGlass.position.set(5.1, Y + 1.72, 1.48);
    g.add(partBase, partGlass);
    this.addCol(5.1, 1.48, 1.65, 0.12, 0, 2);

    const vanity = new THREE.Group();
    const creamPanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.38, 1.18), matteCreamWall);
    creamPanel.position.set(0.24, 1.56, 0.72);
    const mirrorBack = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.38, 1.18), darkWalnutPanel);
    mirrorBack.position.set(0.25, 1.56, -0.46);
    const framelessMirror = new THREE.Mesh(
      new THREE.PlaneGeometry(1.16, 2.32),
      new THREE.MeshPhysicalMaterial({
        color: 0xd6d2c8,
        metalness: 0.94,
        roughness: 0.04,
        clearcoat: 1.0,
        envMapIntensity: 1.4,
      }),
    );
    framelessMirror.rotation.y = -Math.PI / 2;
    framelessMirror.position.set(0.228, 1.56, -0.46);

    const linearLightHousing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 1.24), darkWalnutPanel);
    linearLightHousing.position.set(0.08, 2.74, -0.46);
    const linearLightBar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 1.18),
      new THREE.MeshBasicMaterial({ color: 0xfffaf0 }),
    );
    linearLightBar.rotation.x = Math.PI / 2;
    linearLightBar.position.set(0.08, 2.718, -0.46);

    const slabL = new THREE.Mesh(soft(0.56, 0.16, 1.12, 0.006), walnutSatin);
    slabL.position.set(0.0, 0.84, 0.72);
    const slabR = new THREE.Mesh(soft(0.56, 0.16, 0.42, 0.006), walnutSatin);
    slabR.position.set(0.0, 0.84, -0.84);
    const slabFront = new THREE.Mesh(soft(0.09, 0.16, 0.72, 0.005), walnutSatin);
    slabFront.position.set(-0.235, 0.84, -0.27);
    const slabBack = new THREE.Mesh(soft(0.11, 0.16, 0.72, 0.005), walnutSatin);
    slabBack.position.set(0.225, 0.84, -0.27);
    const slabSeam = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.162, 0.008), darkWalnutPanel);
    slabSeam.position.set(0.0, 0.84, 0.155);

    const sinkFloor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.62), matteStoneSink);
    sinkFloor.position.set(0.0, 0.78, -0.27);
    const sinkWallL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.025), matteStoneSink);
    sinkWallL.position.set(0.0, 0.84, 0.04);
    const sinkWallR = sinkWallL.clone();
    sinkWallR.position.z = -0.58;
    const sinkWallF = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.15, 0.64), matteStoneSink);
    sinkWallF.position.set(-0.18, 0.84, -0.27);
    const sinkWallB = sinkWallF.clone();
    sinkWallB.position.x = 0.18;

    const faucetBase = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.03, 12), brushedBrass);
    faucetBase.position.set(0.18, 0.935, -0.27);
    const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.24, 12), brushedBrass);
    faucetStem.position.set(0.18, 1.055, -0.27);
    const faucetArc = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 10, 18, Math.PI), brushedBrass);
    faucetArc.position.set(0.105, 1.175, -0.27);

    const bottleMat = new THREE.MeshStandardMaterial({ color: 0x4b3f35, roughness: 0.55, metalness: 0.05 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x221f1c, roughness: 0.4 });
    for (let bi = 0; bi < 2; bi++) {
      const bz = 0.11 - bi * 0.085;
      const bx = 0.06 + bi * 0.055;
      const bBody = new THREE.Mesh(soft(0.055, 0.145, 0.055, 0.008), bottleMat);
      bBody.position.set(bx, 0.992, bz);
      const bCap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.032), capMat);
      bCap.position.set(bx, 1.078, bz);
      vanity.add(bBody, bCap);
    }

    const tallCab = new THREE.Mesh(soft(0.42, 2.38, 0.52, 0.008), walnutSatin);
    tallCab.position.set(0.05, 1.19, 1.48);

    vanity.add(
      creamPanel, mirrorBack, framelessMirror, linearLightHousing, linearLightBar,
      slabL, slabR, slabFront, slabBack, slabSeam,
      sinkFloor, sinkWallL, sinkWallR, sinkWallF, sinkWallB,
      faucetBase, faucetStem, faucetArc, tallCab,
    );
    vanity.position.set(6.52, Y, 2.35);
    g.add(vanity);
    this.addCol(6.52, 2.35, 0.34, 1.25, 0, 2);

    const tub = new THREE.Group();
    const porcelain = new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.18, metalness: 0.04 });
    const tubOuter = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.96, 8, 16), porcelain);
    tubOuter.rotation.z = Math.PI / 2;
    tubOuter.scale.set(1.0, 0.85, 0.92);
    tubOuter.position.y = 0.44;
    const tubRim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.052, 8, 24), porcelain);
    tubRim.rotation.x = Math.PI / 2;
    tubRim.scale.set(1.32, 0.64, 1.0);
    tubRim.position.y = 0.68;
    const bathWater = new THREE.Mesh(
      new THREE.CircleGeometry(0.64, 24),
      new THREE.MeshPhysicalMaterial({ color: 0x8ad4dc, roughness: 0.06, transparent: true, opacity: 0.8, clearcoat: 1.0 }),
    );
    bathWater.rotation.x = -Math.PI / 2;
    bathWater.scale.set(1.26, 0.58, 1.0);
    bathWater.position.y = 0.62;
    const tubFaucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.94, 10), brushedBrass);
    tubFaucetStem.position.set(0.95, 0.47, 0);
    const tubFaucetNeck = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 14, Math.PI), brushedBrass);
    tubFaucetNeck.position.set(0.84, 0.94, 0);
    const caddy = new THREE.Mesh(soft(0.24, 0.026, 0.84, 0.006), walnutSatin);
    caddy.position.set(0, 0.72, 0);
    tub.add(tubOuter, tubRim, bathWater, tubFaucetStem, tubFaucetNeck, caddy);
    tub.position.set(4.85, Y, 3.85);
    g.add(tub);
    this.addCol(4.85, 3.85, 0.96, 0.5, 0, 2);

    const putLoftAsset = (name: string, x: number, z: number, ry: number, sc = 1, yOff = 0) => {
      const inst = this.assets.instance(name);
      if (!inst) return;
      inst.position.set(x, Y + yOff, z);
      inst.rotation.y = ry;
      inst.scale.multiplyScalar(sc);
      g.add(inst);
    };
    // 替换发旧发脏的蓝漆柜与破旧空书架，改为对标参考图的温润缎面胡桃木定制高柜与满格精装书架！
    const mkWalnutCabinet = (cx: number, cz: number, w: number, h: number, d: number) => {
      const cab = new THREE.Group();
      const body = new THREE.Mesh(soft(w, h, d, 0.012), walnutSatin);
      body.position.y = h / 2;
      body.castShadow = body.receiveShadow = true;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.08, d - 0.04), darkWalnutPanel);
      plinth.position.y = 0.04;
      const seamV = new THREE.Mesh(new THREE.BoxGeometry(0.008, h - 0.14, 0.01), darkWalnutPanel);
      seamV.position.set(0, h / 2 + 0.02, d / 2 + 0.002);
      for (const sx of [-0.06, 0.06]) {
        const pull = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.18, 0.018), brushedBrass);
        pull.position.set(sx, h * 0.55, d / 2 + 0.012);
        cab.add(pull);
      }
      cab.add(body, plinth, seamV);
      cab.position.set(cx, Y, cz);
      g.add(cab);
    };
    mkWalnutCabinet(-1.85, -4.45, 1.25, 1.98, 0.52);

    const sleekShelf = new THREE.Group();
    const shW = 1.18, shH = 1.88, shD = 0.34;
    const shBack = new THREE.Mesh(new THREE.BoxGeometry(shW, shH, 0.02), darkWalnutPanel);
    shBack.position.set(0, shH / 2, -shD / 2 + 0.01);
    for (const sx of [-shW / 2 + 0.02, shW / 2 - 0.02]) {
      const side = new THREE.Mesh(soft(0.04, shH, shD, 0.006), walnutSatin);
      side.position.set(sx, shH / 2, 0);
      sleekShelf.add(side);
    }
    const bookPal = [0x8b5a42, 0x4f6852, 0x3f546c, 0xc29e6c, 0x705862, 0xd8cdb8];
    for (let i = 0; i < 5; i++) {
      const py = 0.06 + i * 0.44;
      const plank = new THREE.Mesh(soft(shW, 0.032, shD, 0.005), walnutSatin);
      plank.position.set(0, py, 0);
      sleekShelf.add(plank);
      if (i < 4) {
        for (let b = 0; b < 7; b++) {
          const bh = 0.22 + ((b + i) % 3) * 0.03;
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(0.042, bh, 0.2),
            new THREE.MeshStandardMaterial({ color: bookPal[(i * 2 + b) % bookPal.length], roughness: 0.78 }),
          );
          bk.position.set(-0.42 + b * 0.09, py + 0.016 + bh / 2, 0.01);
          sleekShelf.add(bk);
        }
        const deco = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.17, 14), this.mats.ceramicCream);
        deco.position.set(0.36, py + 0.1, 0.02);
        sleekShelf.add(deco);
      }
    }
    sleekShelf.add(shBack);
    sleekShelf.position.set(1.65, Y, -4.55);
    g.add(sleekShelf);

    putLoftAsset('Rockingchair_01', 2.45, -1.35, 0.65, 0.95);
    putLoftAsset('antique_ceramic_vase_01', 2.95, -4.15, 0.3, 0.75, 0.56);
    putLoftAsset('wooden_lantern_01', 6.05, -4.15, 0, 0.85, 0.56);
    putLoftAsset('potted_plant_02', -5.85, -3.95, 0.4, 0.92);
    putLoftAsset('potted_plant_01', 6.15, -0.65, -0.5, 0.88);
    putLoftAsset('small_wooden_table_01', -2.65, 2.35, 0.2, 0.92);
    putLoftAsset('ceramic_pot', -2.65, 2.35, 0, 0.72, 0.46);
    this.addCol(2.45, -1.35, 0.45, 0.45, 0.65, 2);
    this.addCol(-1.85, -4.45, 0.65, 0.32, 0, 2);
    this.addCol(1.65, -4.55, 0.62, 0.24, 0, 2);

    const lowTbl = new THREE.Group();
    const ltTop = new THREE.Mesh(soft(1.18, 0.05, 0.68, 0.015), this.mats.wood);
    ltTop.position.y = 0.38;
    ltTop.castShadow = ltTop.receiveShadow = true;
    lowTbl.add(ltTop);
    for (const [lx, lz] of [[-0.48, -0.26], [0.48, -0.26], [-0.48, 0.26], [0.48, 0.26]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.36, 8), this.mats.woodDark);
      leg.position.set(lx, 0.18, lz);
      lowTbl.add(leg);
    }
    lowTbl.position.set(3.45, Y, 0.25);
    g.add(lowTbl);
    this.makePitcherBouquet(3.65, Y + 0.405, 0.18, 0.78);
    this.makeBookStack(3.18, Y + 0.405, 0.32, 0.2, 2);
    this.addCol(3.45, 0.25, 0.64, 0.4, 0, 2);

    for (const [px, pz, colKey] of [[2.25, 0.25, '#c9b38e'], [3.45, 1.25, '#a8b39a']] as const) {
      const pf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.34, 0.22, 18),
        getFabric(`loft-pf-${px}`, colKey, { pattern: 'knit' }),
      );
      pf.position.set(px, Y + 0.11, pz);
      pf.castShadow = pf.receiveShadow = true;
      g.add(pf);
      this.addCol(px, pz, 0.36, 0.36, 0, 2);
    }

    const easel = new THREE.Group();
    for (const sx of [-0.26, 0.26]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.55, 0.04), this.mats.woodDark);
      leg.position.set(sx, 0.75, 0.08);
      leg.rotation.set(-0.14, 0, sx > 0 ? 0.12 : -0.12);
      easel.add(leg);
    }
    const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.5, 0.04), this.mats.woodDark);
    backLeg.position.set(0, 0.72, -0.32);
    backLeg.rotation.x = 0.36;
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.08), this.mats.wood);
    ledge.position.set(0, 0.68, 0.12);
    const canvasArt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.86, 0.03), getBotanicalArt('loft-easel-art', 'landscape'));
    canvasArt.position.set(0, 1.12, 0.08);
    canvasArt.rotation.x = -0.14;
    easel.add(backLeg, ledge, canvasArt);
    easel.position.set(4.85, Y, 2.25);
    easel.rotation.y = -0.7;
    g.add(easel);
    this.addCol(4.85, 2.25, 0.45, 0.45, -0.7, 2);

    const lowCase = new THREE.Group();
    const lcBody = new THREE.Mesh(soft(0.36, 0.96, 1.85, 0.02), this.mats.wood);
    lcBody.position.y = 0.48;
    lcBody.castShadow = lcBody.receiveShadow = true;
    const lcTop = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 1.92), this.mats.woodDark);
    lcTop.position.y = 0.98;
    lowCase.add(lcBody, lcTop);
    lowCase.position.set(6.15, Y, 0.25);
    g.add(lowCase);
    this.makeBookStack(6.15, Y + 1.0, -0.25, 0.1, 3);
    this.makeHerbPot(6.15, Y + 1.0, 0.55, 1.05, 0xf2b8cc);
    this.addCol(6.15, 0.25, 0.26, 0.98, 0, 2);

    const lLamp = new THREE.Group();
    const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 1.52, 8), this.mats.brass);
    lPole.position.y = 0.76;
    const lShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 0.26, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xfbf0d8, emissive: new THREE.Color(0xffb85c), emissiveIntensity: 0.65, roughness: 0.85, side: THREE.DoubleSide }),
    );
    lShade.position.y = 1.48;
    lLamp.add(lPole, lShade);
    lLamp.position.set(2.8, Y, -2.5);
    g.add(lLamp);

    // 二楼西翼阳光书房休闲区（真两层别墅的宽敞西翼 x ∈ [-6.5, -1.6]）
    const westRug = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 2.8),
      getFabric('loft-west-rug', '#dcd1bc', { pattern: 'jute', border: '#9c8c70', repeat: [5, 4] }),
    );
    westRug.rotation.x = -Math.PI / 2;
    westRug.position.set(-4.1, Y + 0.012, 0.2);
    westRug.receiveShadow = true;
    g.add(westRug);

    const studyDesk = new THREE.Group();
    const sdTop = new THREE.Mesh(soft(1.5, 0.055, 0.72, 0.015), this.mats.wood);
    sdTop.position.y = 0.76;
    sdTop.castShadow = sdTop.receiveShadow = true;
    studyDesk.add(sdTop);
    for (const [lx, lz] of [[-0.64, -0.28], [0.64, -0.28], [-0.64, 0.28], [0.64, 0.28]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.74, 8), this.mats.woodDark);
      leg.position.set(lx, 0.37, lz);
      studyDesk.add(leg);
    }
    studyDesk.position.set(-5.3, Y, -0.2);
    studyDesk.rotation.y = Math.PI / 2;
    g.add(studyDesk);
    this.makeBookStack(-5.3, Y + 0.79, 0.2, 0.15, 3);
    this.makePitcherBouquet(-5.3, Y + 0.79, -0.55, 0.85);
    this.addCol(-5.3, -0.2, 0.42, 0.8, 0, 2);

    // 二楼南向法式观景阳台下午茶圆桌、两把休闲木椅与陶盆绣球（z = 5.65，可走出去俯瞰小镇与大海！）
    const bistroTbl = new THREE.Group();
    const btTop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.035, 20), this.mats.wood);
    btTop.position.y = 0.74;
    const btLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.08, 0.72, 12), this.mats.wroughtIron);
    btLeg.position.y = 0.36;
    bistroTbl.add(btTop, btLeg);
    bistroTbl.position.set(1.2, Y, 5.65);
    g.add(bistroTbl);
    this.makePitcherBouquet(1.2, Y + 0.76, 5.65, 0.65);
    this.addCol(1.2, 5.65, 0.48, 0.48, 0, 2);

    // 充盈二楼：西翼双组满书架 + 奶油单人阅读沙发 + 双门法式大衣柜 + 墙面植物挂画 + 绿植盆栽
    const addLoftBookcase = (bx: number, bz: number, ry: number) => {
      const bc = new THREE.Group();
      const body = new THREE.Mesh(soft(1.4, 1.88, 0.34, 0.02), this.mats.wood);
      body.position.y = 0.94;
      body.castShadow = body.receiveShadow = true;
      bc.add(body);
      const cols = [0x845446, 0x526e52, 0x4b5c78, 0xc29a62, 0x7e5e6c];
      for (let r = 0; r < 4; r++) {
        for (let b = 0; b < 6; b++) {
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.24, 0.22),
            new THREE.MeshStandardMaterial({ color: cols[(r + b) % cols.length], roughness: 0.85 }),
          );
          bk.position.set(-0.48 + b * 0.19, 0.32 + r * 0.42, 0.08);
          bc.add(bk);
        }
      }
      bc.position.set(bx, Y, bz);
      bc.rotation.y = ry;
      g.add(bc);
    };
    addLoftBookcase(-6.55, -2.55, Math.PI / 2);
    addLoftBookcase(-6.55, 2.35, Math.PI / 2);
    this.addCol(-6.55, -2.55, 0.25, 0.75, 0, 2);
    this.addCol(-6.55, 2.35, 0.25, 0.75, 0, 2);

    const loftChair = new THREE.Group();
    const lcFab = getFabric('loft-chair', '#e8dec8', { pattern: 'linen' });
    const lcSeat = new THREE.Mesh(soft(0.84, 0.28, 0.82, 0.07), lcFab);
    lcSeat.position.y = 0.34;
    const lcBack = new THREE.Mesh(soft(0.84, 0.62, 0.2, 0.07), lcFab);
    lcBack.position.set(0, 0.72, -0.3);
    for (const sx of [-0.38, 0.38]) {
      const arm = new THREE.Mesh(soft(0.16, 0.44, 0.78, 0.06), lcFab);
      arm.position.set(sx, 0.52, 0);
      loftChair.add(arm);
    }
    loftChair.add(lcSeat, lcBack);
    loftChair.position.set(-3.4, Y, 2.55);
    loftChair.rotation.y = -Math.PI * 0.78;
    g.add(loftChair);
    this.addCol(-3.4, 2.55, 0.5, 0.5, 0, 2);

    const loftWard = new THREE.Group();
    const lwBody = new THREE.Mesh(soft(1.55, 2.05, 0.58, 0.02), this.mats.wood);
    lwBody.position.y = 1.025;
    const lwTop = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.08, 0.64), this.mats.woodDark);
    lwTop.position.y = 2.08;
    loftWard.add(lwBody, lwTop);
    loftWard.position.set(-3.4, Y, -4.55);
    g.add(loftWard);
    this.addCol(-3.4, -4.55, 0.82, 0.35, 0, 2);

    this.makeFramedArt(4.5, Y + 1.55, -4.86, 0, 0.72, 0.56, 'art-loft-1', 'landscape');
    this.makeFramedArt(2.1, Y + 1.55, -4.86, 0, 0.52, 0.64, 'art-loft-2', 'herb');
    this.makeFramedArt(-5.8, Y + 1.55, -4.86, 0, 0.56, 0.68, 'art-loft-3', 'flower');
    this.makeHerbPot(-5.3, Y, 3.65, 1.55, 0xf2b8cc);
    this.makeHerbPot(6.15, Y, 3.45, 1.65, 0xfbf8f0);

    for (const [cx, ry] of [[0.25, 0.9], [-1.25, -0.5]] as const) {
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.04, 14), this.mats.wood);
      seat.position.set(cx, Y + 0.46, 5.65);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 0.44, 8), this.mats.wroughtIron);
      leg.position.set(cx, Y + 0.22, 5.65);
      seat.rotation.y = ry;
      g.add(seat, leg);
    }

    this.makeHerbPot(-2.0, Y, 5.75, 1.35, 0xf2b8cc);
    this.makeHerbPot(2.05, Y, 5.75, 1.35, 0xfbf8f0);
  }

  private addCurtainPair(
    x: number,
    z: number,
    rotY: number,
    rodWidth: number,
    topY: number,
    height: number,
    laceMode: boolean,
  ) {
    const holder = new THREE.Group();
    holder.position.set(x, topY, z);
    holder.rotation.y = rotY;

    const rodMat = laceMode ? this.mats.brass : this.mats.wroughtIron;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, rodWidth + 0.16, 8), rodMat);
    rod.rotation.z = Math.PI / 2;
    holder.add(rod);
    for (const sx of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), rodMat);
      cap.position.x = sx * (rodWidth / 2 + 0.09);
      holder.add(cap);
    }

    const panelW = rodWidth * 0.34;
    const baseMat = laceMode
      ? (() => {
          const m = getFabric('kitchen-lace-curtain', '#fbf7ee', { pattern: 'lace', repeat: [2, 1] }).clone();
          m.transparent = true;
          m.opacity = 0.72;
          m.emissive = new THREE.Color(0xffe7bd);
          m.emissiveIntensity = 0.12;
          m.side = THREE.DoubleSide;
          return m;
        })()
      : this.mats.curtain.clone();

    for (const side of [-1, 1] as const) {
      const geo = new THREE.PlaneGeometry(panelW, height, 14, 10);
      geo.translate(0, -height / 2, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), py = pos.getY(i);
        pos.setZ(i, Math.sin((px / panelW) * Math.PI * 7) * 0.028 * (0.4 + (-py / height) * 0.6));
      }
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, baseMat);
      mesh.position.set(side * (rodWidth / 2 - panelW * 0.38), -0.015, 0.025);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      holder.add(mesh);

      this.curtains.push({
        mesh,
        base: Float32Array.from(geo.attributes.position.array),
        phase: x * 2.1 + z * 1.7 + side * 0.9,
        amp: laceMode ? 0.45 : 1.0,
      });
    }

    this.group.add(holder);
  }

  toggleFireplace(): boolean {
    this.fireplaceLit = !this.fireplaceLit;
    if (this.fireGroup) this.fireGroup.visible = this.fireplaceLit;
    return this.fireplaceLit;
  }

  update(dt: number, elapsed: number, wind: number) {
    for (const m of this.mixers) m.update(dt);
    if (this.fireplaceLit && this.fireGroup) {
      for (let i = 0; i < this.fireFlames.length; i++) {
        const f = this.fireFlames[i];
        const s = 0.86 + Math.sin(elapsed * (11.5 + i * 2.4) + i * 1.7) * 0.22;
        f.scale.set(0.92 + Math.cos(elapsed * 9 + i) * 0.12, s, 0.92 + Math.sin(elapsed * 8 + i) * 0.12);
        f.rotation.z = Math.sin(elapsed * 7.5 + i * 2.1) * 0.14;
      }
      if (this.fireLight) {
        this.fireLight.intensity = 2.1 + Math.sin(elapsed * 13.0) * 0.35 + Math.cos(elapsed * 21.0) * 0.18;
      }
    }
    for (const c of this.curtains) {
      const pos = c.mesh.geometry.attributes.position;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < pos.count; i++) {
        const bx = c.base[i * 3], by = c.base[i * 3 + 1], bz = c.base[i * 3 + 2];
        const drop = -by;
        const t = drop * drop * 0.14 * c.amp;
        arr[i * 3] = bx + Math.sin(elapsed * 1.4 + c.phase + by * 1.1) * 0.04 * t * (1 + wind);
        arr[i * 3 + 2] = bz + (0.035 + Math.sin(elapsed * 1.05 + c.phase + bx * 2.4) * 0.04) * t * (1 + wind * 0.8);
        arr[i * 3 + 1] = by + Math.cos(elapsed * 1.9 + c.phase + bx * 2.8) * 0.01 * t;
      }
      pos.needsUpdate = true;
    }
  }
}
