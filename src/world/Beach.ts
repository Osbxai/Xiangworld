import * as THREE from 'three';
import { coastalHeight, shoreOffset, type Terrain } from './Terrain';
import type { MaterialSet } from './Materials';
import type { Collider } from '../building/HouseBuilder';

export const SEA_LEVEL = -0.62;

/**
 * 写实波光粼粼海洋与地中海石砌渔港海岸：
 * - 彻底移除卡通绿三角椰子树，全面改用写实海岸礁石群、石砌海堤观海长廊、原木渔港栈桥、
 *   随海浪轻摇的木质白帆船与渔舟、经典条纹亚麻遮阳伞柚木躺椅、悬崖石砌灯塔与守塔人石屋
 * - 强化菲涅尔天空反射、海底浅滩阳光焦散与碎金波光
 */
export class Beach {
  group = new THREE.Group();
  colliders: Collider[] = [];
  private seaUniforms!: {
    uT: { value: number };
    uSun: { value: THREE.Vector3 };
    uSunCol: { value: THREE.Color };
    uSkyT: { value: THREE.Color };
    uSkyM: { value: THREE.Color };
    uFog: { value: THREE.Color };
    uLight: { value: number };
    uWind: { value: number };
    uNight: { value: number };
  };
  private boats: Array<{ obj: THREE.Object3D; baseY: number; phase: number }> = [];
  private lighthouseGlow: THREE.MeshStandardMaterial | null = null;
  private lighthouseBeam: THREE.Group | null = null;

  constructor(private terrain: Terrain, private mats: MaterialSet) {}

  build() {
    const g = this.group;

    this.seaUniforms = {
      uT: { value: 0 },
      uSun: { value: new THREE.Vector3(-0.35, 0.45, 0.82).normalize() },
      uSunCol: { value: new THREE.Color('#fff4d6') },
      uSkyT: { value: new THREE.Color('#5a9bd4') },
      uSkyM: { value: new THREE.Color('#c8e2f2') },
      uFog: { value: new THREE.Color('#dce8dc') },
      uLight: { value: 1.0 },
      uWind: { value: 0.42 },
      uNight: { value: 0.0 },
    };

    const seaGeo = new THREE.PlaneGeometry(760, 340, 180, 130);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.ShaderMaterial({
      uniforms: this.seaUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        uniform float uT, uWind;
        varying vec3 vW;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          float shoreE = w.z - 48.0 - (2.6 * sin(w.x * 0.032 + 0.4) + 1.2 * sin(w.x * 0.075 + 1.3));
          float openSea = smoothstep(0.0, 16.0, shoreE);
          float amp = (0.14 + 0.34 * uWind) * openSea;
          float w1 = sin(w.z * 0.24 - uT * 1.85 + w.x * 0.05) * amp;
          float w2 = cos(w.x * 0.19 - w.z * 0.16 + uT * 1.35) * amp * 0.55;
          float w3 = sin((w.x + w.z) * 0.48 - uT * 2.6) * amp * 0.24;
          w.y += w1 + w2 + w3;
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float uT, uLight, uWind, uNight;
        uniform vec3 uSun, uSunCol, uSkyT, uSkyM, uFog;
        varying vec3 vW;

        float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
            mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float shoreOff(float x) {
          return 2.6 * sin(x * 0.032 + 0.4) + 1.2 * sin(x * 0.075 + 1.3);
        }
        float sandH(vec2 xz) {
          float e = xz.y - 35.5 - shoreOff(xz.x);
          if (e <= 0.0) return 0.0;
          if (e < 6.0) { float q = e / 6.0; return -0.14 * q * q * (3.0 - 2.0 * q); }
          if (e < 22.0) return -0.14 - (e - 6.0) * 0.042;
          return -0.812 - (e - 22.0) * 0.072;
        }

        void over(inout vec4 acc, vec3 c, float a) {
          acc.rgb = mix(acc.rgb, c, a);
          acc.a = acc.a + a * (1.0 - acc.a);
        }

        void main() {
          vec2 xz = vW.xz;
          float t = uT;
          float y0 = ${SEA_LEVEL.toFixed(2)};
          float sh = sandH(xz);
          float depth = y0 - sh;
          vec3 V = normalize(cameraPosition - vW);
          float camD = length(vW - cameraPosition);
          float far = smoothstep(55.0, 260.0, camD);
          float L = mix(0.24, 1.0, uLight);

          vec3 shallowCol = vec3(0.12, 0.50, 0.54);
          vec3 midCol     = vec3(0.045, 0.29, 0.48);
          vec3 deepCol    = vec3(0.022, 0.13, 0.30);
          vec3 foamCol    = vec3(0.95, 0.97, 0.99) * (0.28 + 0.72 * uLight);
          vec3 skyMid     = mix(uSkyM, uSkyT, 0.45);

          vec4 acc = vec4(0.0);

          if (depth > 0.0) {
            float n1 = vn(xz * 0.18 + vec2(0.0, -t * 0.16));
            float n2 = vn(xz * 0.78 + vec2(t * 0.18, -t * 0.38));
            float n3 = vn(xz * 2.6 - vec2(t * 0.38, t * 0.56));
            float n4 = vn(xz * 6.4 + vec2(t * 0.75, -t * 0.62));
            float n5 = vn(xz * 12.5 - vec2(t * 1.1, t * 0.85));

            vec3 wc = mix(shallowCol, midCol, smoothstep(0.02, 1.05, depth));
            wc = mix(wc, deepCol, smoothstep(1.05, 4.2, depth));
            wc *= 0.88 + 0.24 * n1;
            float caustics = smoothstep(0.62, 0.92, n2 * 0.55 + n3 * 0.45) * smoothstep(1.8, 0.05, depth);
            wc += vec3(0.16, 0.34, 0.32) * caustics * uLight;

            vec2 q = xz * vec2(0.95, 1.65);
            vec2 gr = vec2(
              vn(q * 0.52 + vec2(0.0, -t * 0.55)) - vn(q * 0.52 + vec2(1.7, t * 0.28)),
              vn(q * 0.48 + vec2(4.2, -t * 0.46)) - vn(q * 0.44 + vec2(2.1, -t * 0.62))
            );
            gr += 0.62 * vec2(vn(q * 1.75 + vec2(t * 0.65, 1.5)) - 0.5, vn(q * 1.65 - vec2(0.8, t * 0.72)) - 0.5);
            gr += 0.45 * vec2(n4 - 0.5, n5 - 0.5);
            gr *= (0.42 + 0.85 * uWind) * (1.0 - 0.45 * far);

            float swellPhase = depth * 4.2 + t * 1.75 + sin(xz.x * 0.08) * 1.4;
            float swell = sin(swellPhase);
            vec3 N = normalize(vec3(gr.x * 0.46, 1.0, gr.y * 0.46 + swell * 0.12 * (1.0 - far)));

            float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 3.8);
            vec3 R = reflect(-V, N);
            R.y = abs(R.y);
            vec3 skyR = mix(uSkyM, uSkyT, pow(clamp(R.y * 1.4, 0.0, 1.0), 0.7));
            vec3 col = mix(wc * L, skyR * 0.92, clamp(fres * 0.76, 0.08, 0.78));

            vec3 sunRefDir = normalize(vec3(0.16, 0.32, 0.93));
            float specBroad = pow(max(dot(R, sunRefDir), 0.0), mix(48.0, 18.0, far));
            float specSharp = pow(max(dot(R, sunRefDir), 0.0), mix(260.0, 64.0, far));
            float sparkleMask = smoothstep(0.60, 0.90, n4 * 0.5 + n5 * 0.5) * smoothstep(0.08, 0.65, depth);
            float microGlint = pow(smoothstep(0.72, 0.96, n5), 2.0) * smoothstep(0.1, 0.8, depth);
            vec3 glintCol = mix(uSunCol, vec3(0.82, 0.90, 1.0), uNight);
            col += glintCol * (specBroad * 0.95 + specSharp * 4.8 + sparkleMask * (specBroad * 6.5 + 0.45) + microGlint * 1.6) * (0.45 + 0.55 * uLight);

            float breakZone = smoothstep(2.4, 0.15, depth) * smoothstep(0.0, 0.22, depth);
            float foamWave = smoothstep(0.52, 0.92, swell * 0.5 + 0.5) * smoothstep(0.30, 0.70, n2 * 0.6 + n3 * 0.4);
            float shoreFoam = smoothstep(0.32, 0.0, depth) * (0.48 + 0.52 * n3);
            col = mix(col, foamCol, clamp((breakZone * foamWave * 0.88 + shoreFoam * 0.70), 0.0, 0.94));

            float alpha = smoothstep(0.0, 0.16, depth) * 0.74 + 0.24;
            over(acc, col, alpha);
          }

          float T = 6.4;
          float kNow = floor(t / T);
          for (int j = 2; j >= 0; j--) {
            float k = kNow - float(j);
            float waveDelay = sin(xz.x * 0.045 + k * 1.7) * 0.85;
            float age = t - k * T - waveDelay;
            if (age < 0.0 || age > T * 1.85) continue;

            float peak = 0.14 + 0.09 * (0.5 + 0.5 * sin(xz.x * 0.09 + k * 2.3));
            float tUp = 1.9, tDown = T * 1.85 - tUp;
            float lvl = age < tUp
              ? peak * (1.0 - pow(1.0 - age / tUp, 2.1))
              : peak * pow(max(0.0, 1.0 - (age - tUp) / tDown), 1.4);

            float th = y0 + lvl - sh;
            float reach = y0 + peak - sh;
            float dry = clamp((age - tUp) / (T * 1.65), 0.0, 1.0);

            if (age > tUp && reach > 0.0 && th < 0.0 && depth <= 0.0) {
              float wetA = (1.0 - dry) * 0.52 * smoothstep(0.0, 0.02, reach);
              over(acc, mix(vec3(0.34, 0.28, 0.20) * L, skyMid, 0.22), wetA);
            }

            if (th > 0.0 && depth < 0.35) {
              float lace = smoothstep(0.38, 0.78, vn(xz * 1.4 + vec2(0.0, -age * 0.3)) * 0.6 + vn(xz * 3.8) * 0.4);
              float frontEdge = smoothstep(0.0, 0.015, th) * smoothstep(0.085, 0.012, th);
              float sheetA = smoothstep(0.0, 0.025, th) * (1.0 - dry * 0.65) * 0.62;
              vec3 sheetCol = mix(shallowCol * L * 0.9, skyMid, 0.32);
              over(acc, sheetCol, sheetA * smoothstep(0.35, -0.02, depth));
              over(acc, foamCol, clamp(frontEdge * 0.92 + lace * 0.42 * (1.0 - dry), 0.0, 0.9) * (1.0 - dry * 0.5));
            }
          }

          if (acc.a < 0.008) discard;
          vec3 rgb = acc.rgb / acc.a;
          float fogFactor = smoothstep(95.0, 320.0, camD);
          rgb = mix(rgb, uFog, fogFactor * 0.80);
          gl_FragColor = vec4(rgb, acc.a);
        }`,
    });

    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.position.set(0, SEA_LEVEL + 0.03, 206);
    sea.renderOrder = 2;
    g.add(sea);

    // 1. 海滨石砌观海堤坝长廊（带石矮墙与铸铁系缆柱，衔接小镇与海滩）
    this.buildSeawallPromenade();

    // 2. 原木渔港栈桥与海上观景挑台
    const boardLen = 22.0;
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, boardLen), this.mats.wood);
    boardwalk.position.set(0, 0.02, 31.5 + boardLen / 2);
    boardwalk.rotation.x = 0.018;
    boardwalk.receiveShadow = boardwalk.castShadow = true;
    g.add(boardwalk);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 4.2), this.mats.wood);
    deck.position.set(0, -0.22, 54.5);
    deck.receiveShadow = deck.castShadow = true;
    g.add(deck);

    // 栈桥海底木桩 + 铸铁护栏麻绳
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc2aa80, roughness: 0.92 });
    for (let z = 33.0; z <= 55.5; z += 3.2) {
      const py = Math.max(-0.22, this.terrain.groundAt(0, z) + 0.02);
      for (const sx of [-1.62, 1.62]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.2, 8), this.mats.woodDark);
        piling.position.set(sx, py - 0.95, z);
        g.add(piling);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.92, 8), this.mats.woodDark);
        post.position.set(sx, py + 0.42, z);
        post.castShadow = true;
        g.add(post);
      }
      if (z < 52.5) {
        for (const sx of [-1.62, 1.62]) {
          const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 3.2, 6), ropeMat);
          rope.rotation.x = Math.PI / 2;
          rope.position.set(sx, py + 0.72, z + 1.6);
          g.add(rope);
        }
      }
    }

    // 3. 写实海岸层叠礁石群（西湾与东岬角，彻底替代卡通塑料椰子树！）
    this.buildCoastalRocks();

    // 4. 随海浪轻轻摇曳的木质白帆船与渔船
    this.buildSailboat(-14.5, 62.0, 0.42, 1.08);
    this.buildSailboat(18.5, 66.5, -0.58, 0.96);
    this.buildFishingBoat(-4.8, 56.2, 0.25);

    // 5. 低饱和度高级条纹亚麻遮阳伞与柚木躺椅 + 冲浪板
    this.buildUmbrellaAndLounger(-9.2, 45.2, 0x9b5446);
    this.buildUmbrellaAndLounger(8.4, 45.8, 0x456b82);
    this.buildUmbrellaAndLounger(16.2, 46.5, 0xb89658);
    this.buildSurfboard(-3.6, 48.2, 0.42);

    // 6. 海岸礁石岬角石砌灯塔与守塔人小屋
    this.buildRealisticLighthouse(36, 49);
  }

  /** 地中海石砌海堤观景长廊与铸铁系缆柱 */
  private buildSeawallPromenade() {
    const stoneWallMat = this.mats.stoneBase;
    const capMat = new THREE.MeshStandardMaterial({ color: 0xd4ccbc, roughness: 0.84 });

    for (const [x0, x1] of [[-46, -2.6], [2.6, 36]]) {
      const segs = Math.ceil((x1 - x0) / 4.2);
      const sw = (x1 - x0) / segs;
      for (let i = 0; i < segs; i++) {
        const cx = x0 + sw * (i + 0.5);
        const cz = 36.8 + shoreOffset(cx);
        const gy = coastalHeight(cx, cz);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.15, 0.82, 0.52), stoneWallMat);
        wall.position.set(cx, gy + 0.28, cz);
        wall.castShadow = wall.receiveShadow = true;
        this.group.add(wall);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.18, 0.1, 0.62), capMat);
        cap.position.set(cx, gy + 0.72, cz);
        this.group.add(cap);

        if (i % 3 === 1) {
          const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.36, 10), this.mats.wroughtIron);
          bollard.position.set(cx, gy + 0.92, cz);
          this.group.add(bollard);
        }
      }
    }
  }

  /** 写实海岸礁石堆（Poly Haven 实拍岩石 PBR 贴图 + 嶙峋岩面置换，彻底告别光滑灰球！） */
  private buildCoastalRocks() {
    const loader = new THREE.TextureLoader();
    const mkRockMat = (tint: number, rough: number) => {
      const diff = loader.load('assets/tex/rock_diff.jpg');
      diff.colorSpace = THREE.SRGBColorSpace;
      diff.wrapS = diff.wrapT = THREE.RepeatWrapping;
      diff.repeat.set(2, 2);
      const nor = loader.load('assets/tex/rock_nor.jpg');
      nor.wrapS = nor.wrapT = THREE.RepeatWrapping;
      nor.repeat.set(2, 2);
      const rgh = loader.load('assets/tex/rock_rough.jpg');
      rgh.wrapS = rgh.wrapT = THREE.RepeatWrapping;
      rgh.repeat.set(2, 2);
      return new THREE.MeshStandardMaterial({
        map: diff, normalMap: nor, roughnessMap: rgh,
        normalScale: new THREE.Vector2(1.2, 1.2),
        color: tint, roughness: rough, metalness: 0.04,
      });
    };
    const dryRock = mkRockMat(0xcac4b8, 0.90);
    const wetRock = mkRockMat(0x7c7a74, 0.52);

    const makeCraggyRockGeo = (r: number, seedVal: number) => {
      const geo = new THREE.IcosahedronGeometry(r, 2);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
        const n = Math.sin(vx * 2.1 + seedVal) * Math.cos(vy * 2.4 - seedVal) * 0.22 + Math.sin(vz * 3.3 + vx * 1.7) * 0.14;
        const k = 1.0 + n;
        p.setXYZ(i, vx * k, vy * (0.58 + n * 0.35), vz * k);
      }
      geo.computeVertexNormals();
      return geo;
    };

    const clusters: Array<[number, number, number]> = [
      [-26, 46, 1.35], [-34, 49, 1.8], [-44, 52, 2.2], [-54, 56, 2.8],
      [25, 48, 1.25], [44, 53, 2.4], [55, 58, 3.0],
      [-18, 52, 0.95], [22, 54, 1.05],
    ];
    let seed = 91;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (const [cx, cz, sc] of clusters) {
      const gy = coastalHeight(cx, cz);
      const count = 4 + Math.floor(rng() * 3);
      for (let i = 0; i < count; i++) {
        const r = (0.75 + rng() * 1.05) * sc;
        const rock = new THREE.Mesh(makeCraggyRockGeo(r, i * 1.7 + cx * 0.1), i % 2 === 0 ? dryRock : wetRock);
        rock.scale.set(1.25 + rng() * 0.45, 0.72 + rng() * 0.35, 1.1 + rng() * 0.38);
        rock.position.set(cx + (rng() - 0.5) * 3.8 * sc, gy + r * 0.22, cz + (rng() - 0.5) * 3.2 * sc);
        rock.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
        rock.castShadow = rock.receiveShadow = true;
        this.group.add(rock);
      }
    }
  }

  /** 写实停泊木质白帆船 */
  private buildSailboat(x: number, z: number, rotY: number, scale = 1) {
    const b = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xf0ebe0, roughness: 0.42 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x30485e, roughness: 0.45 });
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf6f0e2, roughness: 0.84, side: THREE.DoubleSide });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 4.4), hullMat);
    hull.position.y = 0.22;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.5, 4), hullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1.0, 1.0, 0.52);
    bow.position.set(0, 0.22, 2.95);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.14, 4.42), trimMat);
    stripe.position.y = 0.42;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 4.1), this.mats.wood);
    deck.position.y = 0.58;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.52, 1.65), hullMat);
    cabin.position.set(0, 0.85, -0.35);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 5.2, 8), this.mats.woodDark);
    mast.position.set(0, 3.1, 0.25);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 2.5, 6), this.mats.woodDark);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 1.42, -0.95);

    const mainSail = new THREE.Shape([
      new THREE.Vector2(0, 0), new THREE.Vector2(2.35, 0.1), new THREE.Vector2(0, 4.1),
    ]);
    const sailMesh = new THREE.Mesh(new THREE.ShapeGeometry(mainSail), sailMat);
    sailMesh.rotation.y = Math.PI / 2;
    sailMesh.position.set(0.03, 1.48, 0.22);

    b.add(hull, bow, stripe, deck, cabin, mast, boom, sailMesh);
    b.position.set(x, SEA_LEVEL - 0.04, z);
    b.rotation.y = rotY;
    b.scale.setScalar(scale);
    this.group.add(b);
    this.boats.push({ obj: b, baseY: SEA_LEVEL - 0.04, phase: x * 0.23 + z * 0.11 });
  }

  /** 靠岸木质小渔船 */
  private buildFishingBoat(x: number, z: number, rotY: number) {
    const b = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.52, 3.1), this.mats.woodDark);
    hull.position.y = 0.16;
    const bench1 = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.34), this.mats.wood);
    bench1.position.set(0, 0.36, 0.45);
    const bench2 = bench1.clone();
    bench2.position.z = -0.55;
    b.add(hull, bench1, bench2);
    b.position.set(x, SEA_LEVEL - 0.02, z);
    b.rotation.y = rotY;
    this.group.add(b);
    this.boats.push({ obj: b, baseY: SEA_LEVEL - 0.02, phase: x * 0.31 });
  }

  private buildUmbrellaAndLounger(x: number, z: number, colorHex: number) {
    const gy = coastalHeight(x, z);
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.35, 8), this.mats.woodDark);
    pole.position.y = 1.175;
    pole.castShadow = true;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.5, 0.48, 12),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85, side: THREE.DoubleSide }),
    );
    canopy.position.y = 2.28;
    canopy.castShadow = true;
    g.add(pole, canopy);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 1.85), this.mats.wood);
    frame.position.set(1.15, 0.32, 0.2);
    frame.castShadow = true;
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.08, 1.78),
      new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.88 }),
    );
    pad.position.set(1.15, 0.41, 0.2);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.56, 0.08), new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.88 }));
    back.position.set(1.15, 0.62, -0.58);
    back.rotation.x = -0.55;
    g.add(frame, pad, back);

    g.position.set(x, gy - 0.02, z);
    this.group.add(g);
    this.colliders.push({ cx: x + 1.15, cz: z + 0.2, hw: 0.45, hd: 0.95, rot: 0 });
  }

  private buildSurfboard(x: number, z: number, rotY: number) {
    const gy = coastalHeight(x, z);
    const board = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.24, 1.38, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xf5ead2, roughness: 0.24, metalness: 0.05 }),
    );
    board.scale.set(1.0, 1.0, 0.16);
    board.position.set(x, gy + 0.82, z);
    board.rotation.set(0.14, rotY, 0.12);
    board.castShadow = true;
    this.group.add(board);
  }

  private buildRealisticLighthouse(x: number, z: number) {
    const gy = coastalHeight(x, z);
    const g = new THREE.Group();
    const plasterW = this.mats.plaster.clone();
    plasterW.color.setHex(0xf4efe4);
    const plasterR = this.mats.plaster.clone();
    plasterR.color.setHex(0x9b3e33);
    const copper = new THREE.MeshStandardMaterial({ color: 0x45685e, roughness: 0.45, metalness: 0.55 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xeaf6fa, roughness: 0.08, transparent: true, opacity: 0.48, clearcoat: 1.0 });

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7 + (i % 3) * 0.5, 1), this.mats.stoneBase);
      rock.scale.set(1.3, 0.65, 1.2);
      rock.position.set(Math.cos(a) * 2.2, 0.45, Math.sin(a) * 2.2);
      rock.rotation.set(i * 0.3, a, i * 0.2);
      g.add(rock);
    }

    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.75, 2.4, 8), this.mats.stoneBase);
    base.position.y = 1.2;
    g.add(base);

    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(1.48 - i * 0.13, 1.62 - i * 0.13, 2.15, 20),
        i % 2 === 0 ? plasterW : plasterR,
      );
      seg.position.y = 3.45 + i * 2.12;
      seg.castShadow = true;
      g.add(seg);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.12), this.mats.woodDark);
      win.position.set(0, 3.45 + i * 2.12, 1.56 - i * 0.13);
      g.add(win);
    }

    const galleryY = 13.05;
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.35, 0.24, 20), this.mats.stoneBase);
    gallery.position.y = galleryY;
    const railTop = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.035, 6, 24), this.mats.wroughtIron);
    railTop.rotation.x = Math.PI / 2;
    railTop.position.y = galleryY + 0.92;
    g.add(gallery, railTop);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), this.mats.wroughtIron);
      post.position.set(Math.cos(a) * 1.48, galleryY + 0.48, Math.sin(a) * 1.48);
      g.add(post);
    }

    const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 1.55, 16), glassMat);
    lanternGlass.position.y = galleryY + 0.92;
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d4, emissive: new THREE.Color(0xffc658), emissiveIntensity: 2.2, roughness: 0.15,
    });
    this.lighthouseGlow = glowMat;
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 12), glowMat);
    lens.position.y = galleryY + 0.92;

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.98, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), copper);
    dome.position.y = galleryY + 1.68;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.85, 8), this.mats.wroughtIron);
    spire.position.y = galleryY + 2.55;
    g.add(lanternGlass, lens, dome, spire);

    const beamGroup = new THREE.Group();
    beamGroup.position.y = galleryY + 0.95;
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe8a8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    for (const side of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 22, 14, 1, true), beamMat);
      cone.rotation.z = side * (Math.PI / 2);
      cone.position.x = side * 11.4;
      beamGroup.add(cone);
    }
    this.lighthouseBeam = beamGroup;
    g.add(beamGroup);

    const cottage = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.5, 2.8), plasterW);
    cottage.position.set(-3.1, 1.6, 0.4);
    const cotRoof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.4, 4), this.mats.roofTile);
    cotRoof.rotation.y = Math.PI / 4;
    cotRoof.position.set(-3.1, 3.55, 0.4);
    g.add(cottage, cotRoof);

    g.position.set(x, gy - 0.35, z);
    this.group.add(g);
    this.colliders.push({ cx: x, cz: z, hw: 3.2, hd: 3.0, rot: 0 });
  }

  update(elapsed: number, wind = 0.42, preset: 'morning' | 'afternoon' | 'dusk' | 'night' = 'afternoon') {
    const u = this.seaUniforms;
    u.uT.value = elapsed;
    u.uWind.value = wind;
    u.uNight.value = preset === 'night' ? 1.0 : 0.0;

    if (preset === 'morning') {
      u.uLight.value = 0.96;
      u.uSunCol.value.set('#fff1cf');
      u.uSkyT.value.set('#6da8db');
      u.uSkyM.value.set('#d2e6f2');
      u.uFog.value.set('#dbe8df');
    } else if (preset === 'afternoon') {
      u.uLight.value = 1.0;
      u.uSunCol.value.set('#fff5da');
      u.uSkyT.value.set('#5e9ed4');
      u.uSkyM.value.set('#c4dfee');
      u.uFog.value.set('#dce8dc');
    } else if (preset === 'dusk') {
      u.uLight.value = 0.72;
      u.uSunCol.value.set('#ffb478');
      u.uSkyT.value.set('#7a6b94');
      u.uSkyM.value.set('#f0b696');
      u.uFog.value.set('#cfb4a4');
    } else {
      u.uLight.value = 0.24;
      u.uSunCol.value.set('#b8c8e8');
      u.uSkyT.value.set('#0e1930');
      u.uSkyM.value.set('#1c2d4a');
      u.uFog.value.set('#0f182a');
    }

    for (const b of this.boats) {
      b.obj.position.y = b.baseY + Math.sin(elapsed * 1.45 + b.phase) * (0.07 + wind * 0.06);
      b.obj.rotation.z = Math.sin(elapsed * 1.15 + b.phase) * (0.045 + wind * 0.04);
      b.obj.rotation.x = Math.cos(elapsed * 0.95 + b.phase) * (0.03 + wind * 0.03);
    }
    if (this.lighthouseGlow) {
      this.lighthouseGlow.emissiveIntensity = preset === 'night' ? 3.8 : preset === 'dusk' ? 2.6 : 1.1;
    }
    if (this.lighthouseBeam) {
      this.lighthouseBeam.rotation.y = elapsed * 0.55;
      this.lighthouseBeam.visible = preset === 'night' || preset === 'dusk';
    }
  }
}
