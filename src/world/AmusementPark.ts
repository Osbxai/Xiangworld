import * as THREE from 'three';
import type { Terrain } from './Terrain';
import type { MaterialSet } from './Materials';
import type { Collider } from '../building/HouseBuilder';

/**
 * 写实欧式海滨游乐园（位于小镇东南海滨草坪 x = 15..35, z = 25..36）：
 * - 石板与原木拼接的游乐园入口小广场 + 暖光串联彩灯柱 + 复古长椅
 * - 14.5m 高精致钢构海滨摩天轮：桁架双人字腿 + 12 座带透明玻璃窗与木质底座的欧式观景舱（按 E 可登舱升空俯瞰大海！）
 * - 复古双色条纹华盖旋转木马：镜面镀金中柱 + 雕花顶檐暖光灯珠 + 8 匹高低起伏的精致木马
 * - 条纹帆布海滨意式冰淇淋与可丽饼亭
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
    this.buildFerrisWheel(this.wheelCenter.x, this.wheelCenter.z);
    this.buildCarousel(this.carouselCenter.x, this.carouselCenter.z);
    this.buildGelatoKiosk(22.8, 28.0);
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
      if (t) { padMat[k] = t.clone(); padMat[k]!.repeat.set(4.5, 3.2); padMat[k]!.needsUpdate = true; }
    }
    const pad = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.1, 13.5), padMat);
    pad.position.set(23.0, py + 0.03, 31.5);
    pad.receiveShadow = true;
    g.add(pad);

    // 游乐园暖光串灯木柱
    const glow = new THREE.MeshStandardMaterial({
      color: 0xfff4d0, emissive: new THREE.Color(0xffbe54), emissiveIntensity: 1.3, roughness: 0.2,
    });
    this.glowMats.push(glow);

    const posts: Array<[number, number]> = [[13.5, 25.5], [22.8, 25.2], [32.5, 25.5], [32.5, 37.2], [13.5, 37.2]];
    for (const [px, pz] of posts) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 3.4, 8), this.mats.wroughtIron);
      p.position.set(px, py + 1.7, pz);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glow);
      lamp.position.set(px, py + 3.48, pz);
      g.add(p, lamp);
    }

    // 悬垂暖光爱迪生串灯彩带（连接各根灯柱，营造真实海滨嘉年华氛围）
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x242220, roughness: 0.8 });
    const spans: Array<[[number, number], [number, number]]> = [
      [[13.5, 25.5], [22.8, 25.2]],
      [[22.8, 25.2], [32.5, 25.5]],
      [[32.5, 25.5], [32.5, 37.2]],
      [[13.5, 25.5], [13.5, 37.2]],
    ];
    for (const [[x0, z0], [x1, z1]] of spans) {
      const pts: THREE.Vector3[] = [];
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const sag = Math.sin(t * Math.PI) * 0.55;
        const pt = new THREE.Vector3(x0 + (x1 - x0) * t, py + 3.38 - sag, z0 + (z1 - z0) * t);
        pts.push(pt);
        if (i > 0 && i < steps) {
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), glow);
          bulb.position.set(pt.x, pt.y - 0.06, pt.z);
          g.add(bulb);
        }
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.005, 4, false), wireMat));
    }

    // 游乐园入口复古原木长椅
    for (const bx of [19.4, 26.2]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.46), this.mats.wood);
      seat.position.set(bx, py + 0.46, 25.4);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.34, 0.05), this.mats.wood);
      back.position.set(bx, py + 0.72, 25.18);
      g.add(seat, back);
    }
  }

  private buildFerrisWheel(cx: number, cz: number) {
    const gy = this.terrain.groundAt(cx, cz);
    const fw = new THREE.Group();
    const steelWhite = new THREE.MeshStandardMaterial({ color: 0xede8de, roughness: 0.36, metalness: 0.42 });
    const steelGold = new THREE.MeshStandardMaterial({ color: 0xcfa04c, roughness: 0.28, metalness: 0.72 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xdff2f8, roughness: 0.08, transparent: true, opacity: 0.48, clearcoat: 1.0 });
    const glow = new THREE.MeshStandardMaterial({
      color: 0xfff5d6, emissive: new THREE.Color(0xffbe58), emissiveIntensity: 1.25, roughness: 0.2,
    });
    this.glowMats.push(glow);

    const hubY = 8.6;
    const R = 6.3;

    // 石砌双阶底座 + 木质登舱台
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.7, 0.36, 24), this.mats.stoneBase);
    base.position.y = 0.18;
    base.receiveShadow = true;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 2.2), this.mats.wood);
    deck.position.set(0, 0.42, 1.6);
    fw.add(base, deck);

    // 精致双人字钢架腿 + 横向桁架拉杆
    for (const sz of [-1.28, 1.28]) {
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 9.5, 10), steelWhite);
        leg.position.set(sx * 1.95, hubY / 2, sz);
        leg.rotation.z = sx * 0.41;
        leg.castShadow = true;
        fw.add(leg);
      }
      const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 8), steelGold);
      cross.rotation.z = Math.PI / 2;
      cross.position.set(0, 3.4, sz);
      fw.add(cross);
    }
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 3.1, 14), steelGold);
    axle.rotation.x = Math.PI / 2;
    axle.position.y = hubY;
    fw.add(axle);

    this.wheelRotor = new THREE.Group();
    this.wheelRotor.position.y = hubY;

    for (const sz of [-0.64, 0.64]) {
      const outerRim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.1, 10, 48), steelWhite);
      outerRim.position.z = sz;
      const midRim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.72, 0.06, 8, 36), steelGold);
      midRim.position.z = sz;
      const innerRim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.38, 0.05, 8, 28), steelWhite);
      innerRim.position.z = sz;
      this.wheelRotor.add(outerRim, midRim, innerRim);
    }

    const cabinColors = [0xd4766c, 0x5c8ca6, 0xd8a852, 0x628c68, 0x9476a4, 0xc8845c];
    const count = 12;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const cos = Math.cos(a), sin = Math.sin(a);

      for (const sz of [-0.64, 0.64]) {
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, R * 2, 6), steelWhite);
        spoke.rotation.z = a;
        spoke.position.z = sz;
        this.wheelRotor.add(spoke);
      }

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), glow);
      bulb.position.set(cos * R, sin * R, 0.74);
      this.wheelRotor.add(bulb);

      // 写实欧式玻璃窗观景轿厢（下实木彩漆舱体 + 上透明全景玻璃窗 + 欧式拱顶！）
      const cab = new THREE.Group();
      cab.position.set(cos * R, sin * R, 0);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.38, 6), steelGold);
      bar.rotation.x = Math.PI / 2;
      const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), steelWhite);
      hanger.position.y = -0.22;
      const cabMat = new THREE.MeshStandardMaterial({ color: cabinColors[i % cabinColors.length], roughness: 0.42, metalness: 0.1 });
      const lowerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.54, 0.5, 10), cabMat);
      lowerBody.position.y = -1.08;
      const glassWindow = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.42, 10), glassMat);
      glassWindow.position.y = -0.64;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.32, 10), steelWhite);
      roof.position.y = -0.32;
      cab.add(bar, hanger, lowerBody, glassWindow, roof);
      this.wheelRotor.add(cab);
      this.gondolas.push(cab);
    }

    fw.add(this.wheelRotor);
    fw.position.set(cx, gy, cz);
    fw.rotation.y = -0.22;
    this.group.add(fw);
    this.colliders.push({ cx, cz, hw: 3.6, hd: 2.2, rot: -0.22 });
  }

  private buildCarousel(cx: number, cz: number) {
    const gy = this.terrain.groundAt(cx, cz);
    const g = new THREE.Group();
    const cream = new THREE.MeshStandardMaterial({ color: 0xf6efe0, roughness: 0.52 });
    const burgundy = new THREE.MeshStandardMaterial({ color: 0xa6463e, roughness: 0.58 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd6a244, roughness: 0.28, metalness: 0.78 });
    const glow = new THREE.MeshStandardMaterial({
      color: 0xfff3cc, emissive: new THREE.Color(0xffbd52), emissiveIntensity: 1.35, roughness: 0.2,
    });
    this.glowMats.push(glow);

    const step = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 4.15, 0.28, 24), this.mats.stoneBase);
    step.position.y = 0.14;
    step.receiveShadow = true;
    g.add(step);

    // 红白双色拼片华盖帐篷顶（比纯色圆锥逼真得多！）
    const segs = 16;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const panel = new THREE.Mesh(
        new THREE.ConeGeometry(4.12, 1.72, 16, 1, false, a0, (Math.PI * 2) / segs),
        i % 2 === 0 ? burgundy : cream,
      );
      panel.position.y = 4.42;
      g.add(panel);
    }
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(4.06, 4.06, 0.34, 24), gold);
    trim.position.y = 3.46;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), gold);
    finial.position.y = 5.36;
    g.add(trim, finial);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), glow);
      b.position.set(Math.cos(a) * 4.08, 3.36, Math.sin(a) * 4.08);
      g.add(b);
    }

    this.carouselRotor = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.65, 0.16, 24), this.mats.wood);
    deck.position.y = 0.34;
    const centerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 3.1, 16), cream);
    centerCol.position.y = 1.92;
    const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.24, 16), gold);
    goldBand.position.y = 2.6;
    this.carouselRotor.add(deck, centerCol, goldBand);

    const horseCols = [0xfcfaf4, 0xe8d8c4, 0xd8d2c8, 0xf2e4cc];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = 2.6;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.1, 8), gold);
      pole.position.set(Math.cos(a) * r, 1.92, Math.sin(a) * r);
      this.carouselRotor.add(pole);

      const horse = new THREE.Group();
      const hMat = new THREE.MeshStandardMaterial({ color: horseCols[i % horseCols.length], roughness: 0.38 });
      const saddleMat = new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xa6423c : 0x3f6484, roughness: 0.55 });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.58, 6, 10), hMat);
      body.rotation.z = Math.PI / 2;
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.36), saddleMat);
      saddle.position.y = 0.18;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 0.4, 8), hMat);
      neck.position.set(0.32, 0.22, 0);
      neck.rotation.z = -0.42;
      const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.16, 4, 8), hMat);
      head.position.set(0.46, 0.38, 0);
      head.rotation.z = -1.15;
      for (const [lx, lz] of [[-0.22, -0.1], [-0.22, 0.1], [0.22, -0.1], [0.22, 0.1]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.46, 6), hMat);
        leg.position.set(lx, -0.26, lz);
        horse.add(leg);
      }
      horse.add(body, saddle, neck, head);
      horse.position.set(Math.cos(a) * r, 1.3, Math.sin(a) * r);
      horse.rotation.y = -a + Math.PI / 2;
      this.carouselRotor.add(horse);
      this.horses.push({ obj: horse, phase: i * 0.9, baseY: 1.3 });
    }

    g.add(this.carouselRotor);
    g.position.set(cx, gy, cz);
    this.group.add(g);
    this.colliders.push({ cx, cz, hw: 3.9, hd: 3.9, rot: 0 });
  }

  private buildGelatoKiosk(x: number, z: number) {
    const gy = this.terrain.groundAt(x, z);
    const s = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.08, 1.3), this.mats.wood);
    base.position.y = 0.54;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.08, 1.46), this.mats.stoneBase);
    counter.position.y = 1.1;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.1, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xb85448, roughness: 0.78 }),
    );
    canopy.position.set(0, 2.6, 0.12);
    canopy.rotation.x = 0.18;
    for (const sx of [-1.18, 1.18]) {
      for (const sz of [-0.54, 0.54]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.55, 8), this.mats.woodDark);
        p.position.set(sx, 1.82, sz);
        s.add(p);
      }
    }
    s.add(base, counter, canopy);
    s.position.set(x, gy, z);
    s.rotation.y = -0.3;
    this.group.add(s);
    this.colliders.push({ cx: x, cz: z, hw: 1.4, hd: 0.78, rot: -0.3 });
  }

  update(elapsed: number, isNight = false) {
    this.wheelRotor.rotation.z = elapsed * 0.14;
    for (const cab of this.gondolas) {
      cab.rotation.z = -this.wheelRotor.rotation.z;
    }
    this.carouselRotor.rotation.y = elapsed * 0.45;
    for (const h of this.horses) {
      h.obj.position.y = h.baseY + Math.sin(elapsed * 2.4 + h.phase) * 0.18;
    }
    for (const m of this.glowMats) {
      m.emissiveIntensity = isNight ? 2.6 + Math.sin(elapsed * 3.0) * 0.45 : 0.78;
    }
  }
}
