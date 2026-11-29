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
 * 高级欧式海滨小镇（扩建至 8 栋风格迥异、各具功能的可走入精装建筑）：
 * - 花艺小屋、法式烘焙坊、樱粉双层洋房、原木石砌工坊、橡木乡间酒馆
 * - 新增：法式高定裁缝店、胡桃木家居馆、欧式精品服装店 + 延伸东西向浅米石板商业大道
 */
export class Town {
  group = new THREE.Group();
  colliders: Collider[] = [];
  private lampMaterials: THREE.MeshStandardMaterial[] = [];
  private fountainUniforms: { uT: { value: number } } | null = null;
  private fountainDrops: THREE.Mesh[] = [];

  constructor(private terrain: Terrain, private mats: MaterialSet, private assets?: AssetManager) {}

  build() {
    this.buildVillageRoadAndPlaza();
    this.buildFountain(0, 25);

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
      [-37, 22.4], [37, 22.4],
      [-6.5, 27.4], [6.5, 27.4],
      [-31, 27.4],
    ];
    for (const [lx, lz] of lamps) this.buildStreetLamp(lx, lz);

    const houses: HouseSpec[] = [
      {
        name: '花艺小屋', theme: 'florist',
        x: -22, z: 14, rotY: 0.32,
        w: 8.6, d: 6.8, h: 3.4, floors: 1,
        wallColor: 0xf6edd6, roofColor: 0xb25f44, shutterColor: 0x5c7c56,
        awningColor: 0xcf7c6e,
      },
      {
        name: '法式烘焙坊', theme: 'bakery',
        x: 23, z: 13.5, rotY: -0.35,
        w: 8.8, d: 6.8, h: 3.4, floors: 1,
        wallColor: 0xdce6eb, roofColor: 0x8b5646, shutterColor: 0x4b6578,
        awningColor: 0x58788c,
      },
      {
        name: '樱粉双层洋房', theme: 'manor',
        x: -20, z: -18, rotY: 0.35,
        w: 9.4, d: 7.4, h: 5.7, floors: 2,
        wallColor: 0xf4e0d9, roofColor: 0x5a6774, shutterColor: 0x677a88,
        balcony: true,
      },
      {
        name: '原木石砌工坊', theme: 'workshop',
        x: 22, z: -16, rotY: -0.38,
        w: 9.2, d: 7.0, h: 5.4, floors: 2,
        wallColor: 0xf0e8d8, roofColor: 0xa25b3e, shutterColor: 0x614e3e,
        timberFrame: true,
      },
      {
        name: '橡木乡间酒馆', theme: 'tavern',
        x: -21, z: 31.5, rotY: 2.92,
        w: 10.6, d: 7.6, h: 5.6, floors: 2,
        wallColor: 0xefe2c6, roofColor: 0x7a3e30, shutterColor: 0x4e392c,
        awningColor: 0x8c3f32, timberFrame: true,
      },
      {
        name: '法式高定裁缝店', theme: 'tailor',
        x: -36.5, z: 15.8, rotY: 0.16,
        w: 9.2, d: 7.2, h: 5.5, floors: 2,
        wallColor: 0xf4eee0, roofColor: 0x3b4859, shutterColor: 0x6e3238,
        awningColor: 0x7a2f36, balcony: true,
      },
      {
        name: '胡桃木家居馆', theme: 'furniture',
        x: 36.5, z: 15.5, rotY: -0.18,
        w: 10.2, d: 7.4, h: 5.6, floors: 2,
        wallColor: 0xede6d8, roofColor: 0x6a4a38, shutterColor: 0x543c2c,
        awningColor: 0x8b6244, timberFrame: true,
      },
      {
        name: '巴黎精品服装店', theme: 'boutique',
        x: -35.5, z: 32.0, rotY: 2.98,
        w: 9.4, d: 7.2, h: 5.4, floors: 2,
        wallColor: 0xe6eee4, roofColor: 0x486e66, shutterColor: 0x4c685e,
        awningColor: 0xc99c5e, balcony: true,
      },
    ];
    for (const spec of houses) this.buildWalkableTownHouse(spec);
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
        streetMat[k]!.repeat.set(8.5, 1.0);
        streetMat[k]!.needsUpdate = true;
      }
    }
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(44, 0.08, 3.8), streetMat);
      strip.position.set(side * 28.2, py + 0.035, 25);
      strip.receiveShadow = true;
      g.add(strip);
    }
  }

  private buildFountain(x: number, z: number) {
    const gy = this.terrain.groundAt(x, z) + 0.08;
    const f = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0xdcd4c4, roughness: 0.82 });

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
    const winGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff1cf,
      emissive: new THREE.Color(0xffc876),
      emissiveIntensity: 0.48,
      roughness: 0.18,
    });
    this.lampMaterials.push(winGlowMat);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(s.w - 0.1, 0.12, s.d - 0.1), this.mats.floorWood);
    floor.position.y = 0.06;
    floor.receiveShadow = true;
    g.add(floor);

    const step = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 0.78), this.mats.stoneBase);
    step.position.set(0, 0.07, s.d / 2 + 0.36);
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

    // 真实高画质复古铁艺枝形吊灯 GLB！
    const chand = this.putAsset(g, 'lantern_chandelier_01', 0, 0, 0, 0.85, Math.min(2.2, s.h - 0.95));
    if (!chand) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), winGlowMat);
      bulb.position.set(0, Math.min(2.6, s.h - 0.56), 0);
      g.add(bulb);
    }

    // 全面用高精度 GLB 实木家具充盈每栋邻居屋与橡木酒馆！
    this.buildHighDetailInterior(g, s);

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
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(s.w * 0.58, 0.08, 1.1),
        new THREE.MeshStandardMaterial({ color: s.awningColor, roughness: 0.82 }),
      );
      awning.position.set(0, 2.68, s.d / 2 + 0.52);
      awning.rotation.x = 0.32;
      awning.castShadow = true;
      g.add(awning);
    }

    const addDetailedWin = (wx: number, wy: number, wz: number, rotY = 0, withFlowerBox = false) => {
      const wg = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.32, 0.12), this.mats.woodDark);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.12), winGlowMat);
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
          new THREE.MeshStandardMaterial({ color: 0x4c8236, roughness: 0.85 }),
        );
        foliage.position.set(0, -0.6, 0.14);
        wg.add(box, foliage);
      }
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;
      g.add(wg);
    };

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

  /** 重点精装：全面充盈 5 栋邻居家与橡木酒馆（胡桃木护墙板 + 挂画 + 满格书架 + 软包沙发茶几 + 落地灯 + 主题丰富陈设） */
  private buildHighDetailInterior(g: THREE.Group, s: HouseSpec) {
    const y0 = 0.12;
    const rugCol =
      s.theme === 'tavern' ? 0x7c3e32 :
      s.theme === 'bakery' ? 0x9b7a5a :
      s.theme === 'florist' ? 0x6f8464 :
      s.theme === 'manor' ? 0x8f6b64 : 0x7d6c58;
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(s.w * 0.56, s.d * 0.50),
      new THREE.MeshStandardMaterial({ color: rugCol, roughness: 0.94 }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, y0 + 0.012, 0.25);
    rug.receiveShadow = true;
    g.add(rug);

    // 1. 建筑级温润胡桃木护墙板（绕室内三面墙底部 0.92m，瞬间消除大白墙单调感！）
    const wainscotH = 0.92;
    const wbBack = new THREE.Mesh(new THREE.BoxGeometry(s.w - 0.48, wainscotH, 0.04), this.mats.wood);
    wbBack.position.set(0, y0 + wainscotH / 2, -s.d / 2 + 0.25);
    g.add(wbBack);
    for (const side of [-1, 1]) {
      const wbSide = new THREE.Mesh(new THREE.BoxGeometry(0.04, wainscotH, s.d - 0.48), this.mats.wood);
      wbSide.position.set(side * (s.w / 2 - 0.25), y0 + wainscotH / 2, 0);
      g.add(wbSide);
    }

    // 2. 室内温馨挂画 ×3 + 复古黄铜暖光落地灯（每栋邻居家都有层次光影！）
    const artCols = [0x6e855c, 0xa87c5a, 0x5c728a];
    for (let i = -1; i <= 1; i++) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.04), this.mats.woodDark);
      frame.position.set(i * 1.45, y0 + 1.98, -s.d / 2 + 0.26);
      const canvas = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.70),
        new THREE.MeshStandardMaterial({ color: artCols[(i + 1) % 3], roughness: 0.82 }),
      );
      canvas.position.set(i * 1.45, y0 + 1.98, -s.d / 2 + 0.285);
      g.add(frame, canvas);
    }

    const fLamp = new THREE.Group();
    const flPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 1.56, 8), this.mats.brass);
    flPole.position.y = 0.78;
    const flShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 0.26, 14, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xfbf0d8, emissive: new THREE.Color(0xffb454), emissiveIntensity: 0.75, side: THREE.DoubleSide,
      }),
    );
    flShade.position.y = 1.54;
    fLamp.add(flPole, flShade);
    fLamp.position.set(-s.w / 2 + 1.05, y0, -s.d / 2 + 1.05);
    g.add(fLamp);

    // 3. 通用高精度 PBR GLB 家具 + 为空书架填满精装彩色书列与装饰陶罐（彻底告别空书架！）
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
    this.putAsset(g, 'painted_wooden_nightstand', -s.w / 2 + 0.58, 1.35, Math.PI / 2, 0.88, y0);
    this.putAsset(g, 'wooden_lantern_01', -s.w / 2 + 0.58, 1.35, 0.2, 0.82, y0 + 0.56);
    this.putAsset(g, 'small_wooden_table_01', s.w / 2 - 0.65, 1.35, -Math.PI / 2, 0.86, y0);
    this.putAsset(g, 'ceramic_pot', s.w / 2 - 0.65, 1.35, 0, 0.72, y0 + 0.44);
    this.putAsset(g, 'potted_plant_04', -s.w / 2 + 0.78, s.d / 2 - 0.85, 0.3, 0.85, y0);
    this.putAsset(g, 'potted_plant_01', s.w / 2 - 0.78, s.d / 2 - 0.85, -0.4, 0.85, y0);
    this.putAsset(g, 'planter_pot_clay', -1.2, s.d / 2 + 0.52, 0, 0.82, 0.04);
    this.putAsset(g, 'planter_pot_clay', 1.2, s.d / 2 + 0.52, 0.4, 0.82, 0.04);

    // 4. 后墙高级胡桃木主吧台/柜台 + 顶部丰富器皿陈设
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.88, 0.76), this.mats.wood);
    counter.position.set(0, y0 + 0.44, -s.d / 2 + 0.84);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.18, 0.07, 0.86), this.mats.woodDark);
    counterTop.position.set(0, y0 + 0.91, -s.d / 2 + 0.84);
    g.add(counter, counterTop);
    this.addLocalCollider(s, 0, -s.d / 2 + 0.84, 2.08, 0.44);

    // 辅助函数：放置高质感布艺双人沙发（让每栋邻居家都有完整客厅会客氛围）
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
      // 酒馆吧台酒瓶陈列架 + 琥珀玻璃酒瓶
      const bottleCols = [0x2b5e34, 0x8a481e, 0x5c241e, 0x3b6e44];
      for (let i = 0; i < 9; i++) {
        const b = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.042, 0.26, 8),
          new THREE.MeshPhysicalMaterial({ color: bottleCols[i % 4], roughness: 0.15, transparent: true, opacity: 0.86 }),
        );
        b.position.set(-1.5 + i * 0.38, y0 + 1.07, -s.d / 2 + 0.72);
        g.add(b);
      }
      this.putAsset(g, 'wine_barrel_01', -3.7, -s.d / 2 + 1.05, 0.2, 0.95, y0);
      this.putAsset(g, 'wine_barrel_01', 3.7, -s.d / 2 + 1.05, -0.3, 0.95, y0);
      this.putAsset(g, 'barrel_03', -3.7, -s.d / 2 + 2.05, 0.5, 0.9, y0);
      for (let i = 0; i < 4; i++) {
        const sx = -1.35 + i * 0.9;
        this.putAsset(g, 'wooden_stool_01', sx, -s.d / 2 + 1.72, 0, 1.05, y0);
        this.putAsset(g, i % 2 === 0 ? 'antique_ceramic_vase_01' : 'wooden_bowl_01', sx, -s.d / 2 + 0.92, 0, 0.72, y0 + 0.94);
      }
      this.putAsset(g, 'dining_table', -2.4, 1.2, 0, 0.82, y0);
      this.putAsset(g, 'dining_chair_02', -2.4, 0.35, 0, 0.9, y0);
      this.putAsset(g, 'dining_chair_02', -2.4, 2.05, Math.PI, 0.9, y0);
      this.putAsset(g, 'round_wooden_table_01', 2.4, 1.15, 0, 0.86, y0);
      this.putAsset(g, 'painted_wooden_chair_01', 1.55, 1.15, Math.PI / 2, 0.9, y0);
      this.putAsset(g, 'painted_wooden_chair_01', 3.25, 1.15, -Math.PI / 2, 0.9, y0);
      this.addLocalCollider(s, -2.4, 1.2, 0.85, 0.55);
      this.addLocalCollider(s, 2.4, 1.15, 0.65, 0.65);
    } else if (s.theme === 'florist') {
      this.putAsset(g, 'wooden_display_shelves_01', 0, -s.d / 2 + 0.75, 0, 0.92, y0 + 0.95);
      this.putAsset(g, 'potted_plant_02', -1.3, -s.d / 2 + 0.84, 0.2, 0.88, y0 + 0.95);
      this.putAsset(g, 'potted_plant_01', 1.3, -s.d / 2 + 0.84, -0.3, 0.88, y0 + 0.95);
      this.putAsset(g, 'potted_plant_02', -2.4, 0.3, 0.5, 0.95, y0);
      this.putAsset(g, 'potted_plant_04', 2.4, 0.2, -0.4, 0.95, y0);
      addCozySofa(-1.75, 1.45, Math.PI * 0.2, 0x8b9c7e);
      this.putAsset(g, 'round_wooden_table_01', 1.35, 0.95, 0, 0.84, y0);
      this.putAsset(g, 'antique_ceramic_vase_01', 1.35, 0.95, 0, 0.75, y0 + 0.58);
      this.putAsset(g, 'painted_wooden_chair_01', 0.55, 0.95, Math.PI / 2, 0.9, y0);
      this.putAsset(g, 'painted_wooden_chair_01', 2.15, 0.95, -Math.PI / 2, 0.9, y0);
      this.addLocalCollider(s, 1.35, 0.95, 0.62, 0.62);
    } else if (s.theme === 'bakery') {
      const glassCase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.54, 0.64), this.mats.glass);
      glassCase.position.set(0, y0 + 1.2, -s.d / 2 + 0.84);
      g.add(glassCase);
      // 玻璃柜内法棍与奶油蛋糕
      for (let i = -2; i <= 2; i++) {
        const pastry = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.12, 0.09, 12),
          new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xd9a25f : 0xf5e2c6, roughness: 0.7 }),
        );
        pastry.position.set(i * 0.38, y0 + 1.0, -s.d / 2 + 0.84);
        g.add(pastry);
      }
      this.putAsset(g, 'pot_enamel_01', -1.5, -s.d / 2 + 0.84, 0, 0.88, y0 + 0.95);
      this.putAsset(g, 'wooden_bowl_01', 1.5, -s.d / 2 + 0.84, 0, 0.92, y0 + 0.95);
      for (const tx of [-2.0, 2.0]) {
        this.putAsset(g, 'round_wooden_table_01', tx, 0.95, 0, 0.82, y0);
        this.putAsset(g, 'wooden_bowl_01', tx, 0.95, 0, 0.72, y0 + 0.58);
        this.putAsset(g, 'dining_chair_02', tx - 0.74, 0.95, Math.PI / 2, 0.88, y0);
        this.putAsset(g, 'dining_chair_02', tx + 0.74, 0.95, -Math.PI / 2, 0.88, y0);
        this.addLocalCollider(s, tx, 0.95, 0.58, 0.58);
      }
    } else if (s.theme === 'manor') {
      addCozySofa(2.15, 0.25, -Math.PI * 0.5, 0x9b7e76);
      this.putAsset(g, 'dining_table', -1.7, 1.1, 0, 0.84, y0);
      this.putAsset(g, 'antique_ceramic_vase_01', -1.7, 1.1, 0, 0.8, y0 + 0.76);
      this.putAsset(g, 'dining_chair_02', -1.7, 0.25, 0, 0.9, y0);
      this.putAsset(g, 'dining_chair_02', -1.7, 1.95, Math.PI, 0.9, y0);
      this.putAsset(g, 'dining_chair_02', -2.55, 1.1, Math.PI / 2, 0.9, y0);
      this.putAsset(g, 'Rockingchair_01', 1.55, 1.85, -0.75, 0.98, y0);
      this.putAsset(g, 'side_table_01', 0.95, 0.25, 0.2, 0.92, y0);
      this.putAsset(g, 'wooden_lantern_01', 0.95, 0.25, 0, 0.8, y0 + 0.54);
      this.putAsset(g, 'antique_ceramic_vase_01', 0, -s.d / 2 + 0.84, 0, 0.95, y0 + 0.95);
      this.addLocalCollider(s, -1.7, 1.1, 0.85, 0.58);
    } else if (s.theme === 'tailor') {
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.86, 1.15), this.mats.wood);
      table.position.set(0, y0 + 0.43, 0.9);
      const cloth = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.04, 0.85),
        new THREE.MeshStandardMaterial({ color: 0x8f343c, roughness: 0.85 }),
      );
      cloth.position.set(-0.2, y0 + 0.88, 0.9);
      g.add(table, cloth);
      this.addLocalCollider(s, 0, 0.9, 1.35, 0.62);
      const dressCols = [0x8c2f3b, 0x2c425a, 0xd8c6a4];
      for (let i = 0; i < 3; i++) {
        const mx = -2.5 + i * 2.5;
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
        bolt.position.set(-1.3 + i * 0.65, y0 + 1.04, -s.d / 2 + 0.84);
        g.add(bolt);
      }
    } else if (s.theme === 'furniture') {
      addCozySofa(-2.2, 0.8, Math.PI * 0.35, 0xd8cdb8);
      addCozySofa(2.2, 0.8, -Math.PI * 0.35, 0x7c8a72);
      const showroomTbl = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.36, 0.88), this.mats.wood);
      showroomTbl.position.set(0, y0 + 0.18, 1.15);
      const topTray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.28), this.mats.woodDark);
      topTray.position.set(0, y0 + 0.38, 1.15);
      g.add(showroomTbl, topTray);
      this.addLocalCollider(s, 0, 1.15, 0.88, 0.48);
      this.putAsset(g, 'Rockingchair_01', 0, -0.35, 0, 0.98, y0);
      this.putAsset(g, 'antique_ceramic_vase_01', -1.2, -s.d / 2 + 0.84, 0, 0.92, y0 + 0.95);
      this.putAsset(g, 'wooden_lantern_01', 1.2, -s.d / 2 + 0.84, 0, 0.95, y0 + 0.95);
    } else if (s.theme === 'boutique') {
      for (const rx of [-2.4, 2.4]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 2.2, 8), this.mats.brass);
        bar.rotation.x = Math.PI / 2;
        bar.position.set(rx, y0 + 1.58, 0.85);
        for (const dz of [-1.05, 1.05]) {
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
          garment.position.set(rx, y0 + 1.08, 0.0 + c * 0.42);
          g.add(garment);
        }
        g.add(bar);
        this.addLocalCollider(s, rx, 0.85, 0.35, 1.15);
      }
      const ottoman = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.64, 0.44, 20),
        new THREE.MeshStandardMaterial({ color: 0xb88f86, roughness: 0.86 }),
      );
      ottoman.position.set(0, y0 + 0.22, 0.85);
      g.add(ottoman);
      this.addLocalCollider(s, 0, 0.85, 0.65, 0.65);
    } else {
      addCozySofa(1.9, 1.35, -Math.PI * 0.75, 0x7e6c56);
      this.putAsset(g, 'wooden_picnic_table', -1.5, 0.9, 0, 0.78, y0);
      this.putAsset(g, 'wine_barrel_01', 2.7, -0.8, 0.3, 0.95, y0);
      this.putAsset(g, 'wooden_crate_01', 2.7, 0.45, 0.2, 0.92, y0);
      this.putAsset(g, 'painted_wooden_chair_01', -1.5, 2.0, Math.PI, 0.92, y0);
      this.addLocalCollider(s, -1.5, 0.9, 0.95, 0.65);
    }
  }

  update(elapsed: number, lampGlow = 1.0) {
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
  }
}
