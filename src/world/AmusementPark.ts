import * as THREE from 'three';
import type { Terrain } from './Terrain';
import type { MaterialSet } from './Materials';
import type { Collider } from '../building/HouseBuilder';

/**
 * 写实复古欧洲海滨游乐园（彻底告别玩具塑料配色与简陋几何！）：
 * - 真实风化石板广场 + 矮石砌护边 + 巴黎复古铸铁路灯与爱迪生暖光悬垂灯串
 * - 15m 维多利亚锻铁桁架摩天轮：斜撑钢桁架双人字塔架 + 古铜中心花盘 + 12 座胡桃木镶板玻璃观景舱（按 E 登舱俯瞰海湾）
 * - 复古法式手雕木马旋转亭：哑光勃艮第红与亚麻米白双色帆布穹顶 + 雕花古铜檐口与暖金灯珠 + 8 匹分层木雕骏马
 * - 欧洲复古半木结构售票与意式手工冰淇淋亭（条纹帆布棚 + 黑板菜单 + 玻璃冰柜）
 */
export class AmusementPark {
  group = new THREE.Group();
  colliders: Collider[] = [];

  private wheelRotor!: THREE.Group;
  private gondolas: THREE.Group[] = [];
  private carouselRotor!: THREE.Group;
  private horses: Array<{ obj: THREE.Group; phase: number; baseY: number }> = [];
  private glowMats: THREE.MeshStandardMaterial[] = [];

  readonly wheelCenter = new THREE.Vector3(28.5, 0, 31.5);
  readonly carouselCenter = new THREE.Vector3(17.5, 0, 32.8);

  constructor(private terrain: Terrain, private mats: MaterialSet) {}

  build() {
    this.buildParkPlaza();
    this.buildVintageFerrisWheel(this.wheelCenter.x, this.wheelCenter.z);
    this.buildVintageCarousel(this.carouselCenter.x, this.carouselCenter.z);
    this.buildVintageTicketAndGelatoPavilion(22.8, 27.6);
  }

  getRideGondolaWorldPos(): THREE.Vector3 {
    const out = new THREE.Vector3();
    if (this.gondolas[0]) {
      this.gondolas[0].getWorldPosition(out);
      out.y += 0.95;
    }
    return out;
  }

  private buildParkPlaza() {
    const g = this.group;
    const py = this.terrain.groundAt(23, 31);
    const padMat = this.mats.cobble.clone();
    for (const k of ['map', 'normalMap', 'roughnessMap'] as const) {
      const t = padMat[k];
      if (t) { padMat[k] = t.clone(); padMat[k]!.repeat.set(5.2, 3.6); padMat[k]!.needsUpdate = true; }
    }
    const pad = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.12, 14.0), padMat);
    pad.position.set(23.0, py + 0.04, 31.5);
    pad.receiveShadow = true;
    g.add(pad);

    // 广场四周风化石砌路缘
    for (const sz of [24.45, 38.55]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.18, 0.28), this.mats.stoneBase);
      curb.position.set(23.0, py + 0.09, sz);
      curb.receiveShadow = true;
      g.add(curb);
    }

    const glow = new THREE.MeshStandardMaterial({
      color: 0xffefd0, emissive: new THREE.Color(0xffb44c), emissiveIntensity: 1.15, roughness: 0.25,
    });
    this.glowMats.push(glow);

    // 复古铸铁雕花灯柱 + 暖光玻璃球灯
    const posts: Array<[number, number]> = [[13.2, 25.2], [22.8, 25.0], [32.8, 25.2], [32.8, 37.6], [13.2, 37.6]];
    for (const [px, pz] of posts) {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.52, 8), this.mats.wroughtIron);
      plinth.position.set(px, py + 0.26, pz);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, 3.2, 10), this.mats.wroughtIron);
      p.position.set(px, py + 2.05, pz);
      p.castShadow = true;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 12), this.mats.brass);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(px, py + 3.55, pz);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glow);
      lamp.position.set(px, py + 3.72, pz);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 8), this.mats.wroughtIron);
      cap.position.set(px, py + 3.88, pz);
      g.add(plinth, p, collar, lamp, cap);
    }

    // 悬垂暖光爱迪生灯串
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x22201e, roughness: 0.85 });
    const spans: Array<[[number, number], [number, number]]> = [
      [[13.2, 25.2], [22.8, 25.0]],
      [[22.8, 25.0], [32.8, 25.2]],
      [[32.8, 25.2], [32.8, 37.6]],
      [[13.2, 25.2], [13.2, 37.6]],
    ];
    for (const [[x0, z0], [x1, z1]] of spans) {
      const pts: THREE.Vector3[] = [];
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const sag = Math.sin(t * Math.PI) * 0.58;
        const pt = new THREE.Vector3(x0 + (x1 - x0) * t, py + 3.55 - sag, z0 + (z1 - z0) * t);
        pts.push(pt);
        if (i > 0 && i < steps) {
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 6), glow);
          bulb.position.set(pt.x, pt.y - 0.055, pt.z);
          g.add(bulb);
        }
      }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.005, 4, false), wireMat));
    }

    // 入口多板条铸铁公园长椅
    for (const bx of [18.8, 26.8]) {
      for (let s = 0; s < 3; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.035, 0.11), this.mats.wood);
        slat.position.set(bx, py + 0.44, 25.32 + s * 0.13);
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.10, 0.03), this.mats.wood);
        back.position.set(bx, py + 0.62 + s * 0.12, 25.22);
        g.add(slat, back);
      }
      for (const sx of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.82, 0.06), this.mats.wroughtIron);
        leg.position.set(bx + sx, py + 0.41, 25.24);
        const legF = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.06), this.mats.wroughtIron);
        legF.position.set(bx + sx, py + 0.22, 25.58);
        g.add(leg, legF);
      }
    }
  }

  private buildVintageFerrisWheel(cx: number, cz: number) {
    const gy = this.terrain.groundAt(cx, cz);
    const fw = new THREE.Group();
    // 写实工业风哑光锻铁 + 复古象牙瓷漆 + 氧化古铜，彻底杜绝塑料反光！
    const ironDark = new THREE.MeshStandardMaterial({ color: 0x2c3236, roughness: 0.46, metalness: 0.72 });
    const enamelCream = new THREE.MeshStandardMaterial({ color: 0xddd4c4, roughness: 0.56, metalness: 0.18 });
    const agedBrass = new THREE.MeshStandardMaterial({ color: 0x9c7b42, roughness: 0.36, metalness: 0.78 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x24343e, roughness: 0.10, metalness: 0.28, transparent: true, opacity: 0.54, clearcoat: 0.8 });
    const glow = new THREE.MeshStandardMaterial({
      color: 0xffefd2, emissive: new THREE.Color(0xffb44c), emissiveIntensity: 1.15, roughness: 0.25,
    });
    this.glowMats.push(glow);

    const hubY = 9.0;
    const R = 6.5;

    // 阶梯石砌基座 + 实木登舱平台与铸铁护栏
    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.0, 0.32, 24), this.mats.stoneBase);
    base1.position.y = 0.16;
    base1.receiveShadow = true;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 2.4), this.mats.wood);
    deck.position.set(0, 0.40, 1.7);
    fw.add(base1, deck);

    // 双层工业锻铁桁架人字腿（带横向支撑与交叉斜拉杆）
    for (const sz of [-1.36, 1.36]) {
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 10.0, 10), ironDark);
        leg.position.set(sx * 2.05, hubY / 2, sz);
        leg.rotation.z = sx * 0.41;
        leg.castShadow = true;
        fw.add(leg);
        const footing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.55, 0.68), this.mats.stoneBase);
        footing.position.set(sx * 3.85, 0.32, sz);
        fw.add(footing);
      }
      for (const hy of [2.6, 5.2, 7.2]) {
        const spanW = 6.2 * (1 - hy / 11.2);
        const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, spanW, 8), ironDark);
        cross.rotation.z = Math.PI / 2;
        cross.position.set(0, hy, sz);
        fw.add(cross);
      }
    }
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 3.25, 16), agedBrass);
    axle.rotation.x = Math.PI / 2;
    axle.position.y = hubY;
    const hubDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.18, 20), agedBrass);
    hubDisk.rotation.x = Math.PI / 2;
    hubDisk.position.set(0, hubY, 0.85);
    fw.add(axle, hubDisk);

    this.wheelRotor = new THREE.Group();
    this.wheelRotor.position.y = hubY;

    for (const sz of [-0.68, 0.68]) {
      const outerRim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.095, 10, 48), ironDark);
      outerRim.position.z = sz;
      const accentRim = new THREE.Mesh(new THREE.TorusGeometry(R - 0.32, 0.045, 8, 44), agedBrass);
      accentRim.position.z = sz;
      const midRim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.68, 0.055, 8, 36), enamelCream);
      midRim.position.z = sz;
      const innerRim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.36, 0.045, 8, 28), agedBrass);
      innerRim.position.z = sz;
      this.wheelRotor.add(outerRim, accentRim, midRim, innerRim);
    }

    // 低饱和复古欧式轿厢色盘（勃艮第棕红 / 灰海蓝 / 橄榄墨绿 / 复古焦糖橡木）
    const cabinColors = [0x6e3a34, 0x3b5262, 0x4b5c48, 0x7c5b3e];
    const count = 12;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const cos = Math.cos(a), sin = Math.sin(a);

      for (const sz of [-0.68, 0.68]) {
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, R * 2, 6), ironDark);
        spoke.rotation.z = a;
        spoke.position.z = sz;
        this.wheelRotor.add(spoke);
      }
      // 两侧轮圈横向桁架连接杆
      const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.38, 6), agedBrass);
      tie.rotation.x = Math.PI / 2;
      tie.position.set(cos * R * 0.68, sin * R * 0.68, 0);
      this.wheelRotor.add(tie);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), glow);
      bulb.position.set(cos * R, sin * R, 0.78);
      this.wheelRotor.add(bulb);

      // 维多利亚复古实木玻璃观景轿厢（胡桃木下围板 + 古铜扶手 + 深色全景玻璃窗 + 弧形瓦顶）
      const cab = new THREE.Group();
      cab.position.set(cos * R, sin * R, 0);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.44, 6), agedBrass);
      bar.rotation.x = Math.PI / 2;
      const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.44, 6), ironDark);
      hanger.position.y = -0.22;
      const cabMat = new THREE.MeshStandardMaterial({ color: cabinColors[i % cabinColors.length], roughness: 0.72, metalness: 0.08 });
      const lowerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.56, 0.54, 8), cabMat);
      lowerBody.position.y = -1.10;
      const rail = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.024, 6, 16), agedBrass);
      rail.rotation.x = Math.PI / 2;
      rail.position.y = -0.82;
      const glassWindow = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.60, 0.42, 8), glassMat);
      glassWindow.position.y = -0.62;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.34, 8), enamelCream);
      roof.position.y = -0.32;
      const roofTrim = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.024, 6, 16), agedBrass);
      roofTrim.rotation.x = Math.PI / 2;
      roofTrim.position.y = -0.47;
      cab.add(bar, hanger, lowerBody, rail, glassWindow, roof, roofTrim);
      this.wheelRotor.add(cab);
      this.gondolas.push(cab);
    }

    fw.add(this.wheelRotor);
    fw.position.set(cx, gy, cz);
    fw.rotation.y = -0.22;
    this.group.add(fw);
    this.colliders.push({ cx, cz, hw: 3.8, hd: 2.3, rot: -0.22 });
  }

  private buildVintageCarousel(cx: number, cz: number) {
    const gy = this.terrain.groundAt(cx, cz);
    const g = new THREE.Group();
    const linenCream = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.84 });
    const vintageBurgundy = new THREE.MeshStandardMaterial({ color: 0x743632, roughness: 0.84 });
    const agedBrass = new THREE.MeshStandardMaterial({ color: 0xa48244, roughness: 0.34, metalness: 0.78 });
    const glow = new THREE.MeshStandardMaterial({
      color: 0xffefd0, emissive: new THREE.Color(0xffb64e), emissiveIntensity: 1.2, roughness: 0.25,
    });
    this.glowMats.push(glow);

    const step = new THREE.Mesh(new THREE.CylinderGeometry(3.95, 4.25, 0.30, 28), this.mats.stoneBase);
    step.position.y = 0.15;
    step.receiveShadow = true;
    g.add(step);

    // 16 瓣复古哑光帆布双色华盖（勃艮第红与亚麻米白交替，配古铜雕花檐带与暖光灯泡）
    const segs = 16;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const panel = new THREE.Mesh(
        new THREE.ConeGeometry(4.18, 1.75, 16, 1, false, a0, (Math.PI * 2) / segs),
        i % 2 === 0 ? vintageBurgundy : linenCream,
      );
      panel.position.y = 4.46;
      g.add(panel);
    }
    const fascia = new THREE.Mesh(new THREE.CylinderGeometry(4.12, 4.12, 0.42, 28), this.mats.woodDark);
    fascia.position.y = 3.44;
    const brassBandTop = new THREE.Mesh(new THREE.TorusGeometry(4.14, 0.045, 8, 32), agedBrass);
    brassBandTop.rotation.x = Math.PI / 2;
    brassBandTop.position.y = 3.64;
    const brassBandBot = brassBandTop.clone();
    brassBandBot.position.y = 3.24;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 10), agedBrass);
    finial.position.y = 5.62;
    g.add(fascia, brassBandTop, brassBandBot, finial);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.072, 6, 6), glow);
      b.position.set(Math.cos(a) * 4.16, 3.44, Math.sin(a) * 4.16);
      g.add(b);
    }

    this.carouselRotor = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.68, 3.74, 0.18, 28), this.mats.wood);
    deck.position.y = 0.36;
    const centerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.88, 3.12, 16), this.mats.wood);
    centerCol.position.y = 1.94;
    const mirrorBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.80, 0.80, 1.35, 16),
      new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.14, metalness: 0.82 }),
    );
    mirrorBand.position.y = 2.05;
    const colRing = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.055, 8, 20), agedBrass);
    colRing.rotation.x = Math.PI / 2;
    colRing.position.y = 2.75;
    this.carouselRotor.add(deck, centerCol, mirrorBand, colRing);

    // 8 匹复古手雕彩绘木马（象牙白 / 烟灰斑马 / 栗棕木色 / 暖米色，配皮革马鞍、鬃毛与尾巴）
    const horseCols = [0xeae3d4, 0x9c8b78, 0x7a5640, 0xd8cdb8];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = 2.65;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 3.12, 8), agedBrass);
      pole.position.set(Math.cos(a) * r, 1.94, Math.sin(a) * r);
      this.carouselRotor.add(pole);

      const horse = new THREE.Group();
      const hMat = new THREE.MeshStandardMaterial({ color: horseCols[i % horseCols.length], roughness: 0.54 });
      const saddleMat = new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x6b2e28 : 0x2d4a5c, roughness: 0.65 });
      const maneMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.82 });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.60, 6, 10), hMat);
      body.rotation.z = Math.PI / 2;
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.38), saddleMat);
      saddle.position.y = 0.18;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.135, 0.42, 8), hMat);
      neck.position.set(0.34, 0.24, 0);
      neck.rotation.z = -0.44;
      const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.06), maneMat);
      mane.position.set(0.24, 0.28, 0);
      mane.rotation.z = -0.44;
      const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.18, 4, 8), hMat);
      head.position.set(0.49, 0.40, 0);
      head.rotation.z = -1.18;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 6), maneMat);
      tail.position.set(-0.42, -0.02, 0);
      tail.rotation.z = 0.65;
      for (const [lx, lz, ang] of [[-0.24, -0.1, 0.15], [-0.24, 0.1, -0.15], [0.24, -0.1, -0.22], [0.24, 0.1, 0.22]] as Array<[number, number, number]>) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.028, 0.48, 6), hMat);
        leg.position.set(lx, -0.26, lz);
        leg.rotation.z = ang;
        horse.add(leg);
      }
      horse.add(body, saddle, neck, mane, head, tail);
      horse.position.set(Math.cos(a) * r, 1.32, Math.sin(a) * r);
      horse.rotation.y = -a + Math.PI / 2;
      this.carouselRotor.add(horse);
      this.horses.push({ obj: horse, phase: i * 0.9, baseY: 1.32 });
    }

    g.add(this.carouselRotor);
    g.position.set(cx, gy, cz);
    this.group.add(g);
    this.colliders.push({ cx, cz, hw: 4.0, hd: 4.0, rot: 0 });
  }

  private buildVintageTicketAndGelatoPavilion(x: number, z: number) {
    const gy = this.terrain.groundAt(x, z);
    const s = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.08, 1.45), this.mats.wood);
    base.position.y = 0.54;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.08, 1.62), this.mats.stoneBase);
    counter.position.y = 1.1;
    const glassCase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.44, 0.56), this.mats.glass);
    glassCase.position.set(-0.45, 1.36, 0.18);
    const chalkboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.65, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x242a26, roughness: 0.92 }),
    );
    chalkboard.position.set(0.68, 1.95, -0.58);

    // 7 条纹复古法式遮阳棚（哑光勃艮第红与亚麻白）
    const cream = new THREE.MeshStandardMaterial({ color: 0xeae2d2, roughness: 0.86 });
    const red = new THREE.MeshStandardMaterial({ color: 0x7c3a34, roughness: 0.86 });
    for (let i = 0; i < 7; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(3.1 / 7, 0.08, 2.05), i % 2 === 0 ? red : cream);
      st.position.set(-1.55 + (3.1 / 7) * (i + 0.5), 2.66, 0.12);
      st.rotation.x = 0.22;
      s.add(st);
    }
    for (const sx of [-1.28, 1.28]) {
      for (const sz of [-0.62, 0.62]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 1.56, 8), this.mats.woodDark);
        p.position.set(sx, 1.84, sz);
        s.add(p);
      }
    }
    s.add(base, counter, glassCase, chalkboard);
    s.position.set(x, gy, z);
    s.rotation.y = -0.3;
    this.group.add(s);
    this.colliders.push({ cx: x, cz: z, hw: 1.5, hd: 0.85, rot: -0.3 });
  }

  update(elapsed: number, isNight = false) {
    this.wheelRotor.rotation.z = elapsed * 0.13;
    for (const cab of this.gondolas) {
      cab.rotation.z = -this.wheelRotor.rotation.z;
    }
    this.carouselRotor.rotation.y = elapsed * 0.42;
    for (const h of this.horses) {
      h.obj.position.y = h.baseY + Math.sin(elapsed * 2.4 + h.phase) * 0.18;
    }
    for (const m of this.glowMats) {
      m.emissiveIntensity = isNight ? 2.5 + Math.sin(elapsed * 3.0) * 0.4 : 0.72;
    }
  }
}
