import * as THREE from 'three';
import { coastalHeight, type Terrain } from './Terrain';
import type { MaterialSet } from './Materials';
import type { Collider } from '../building/HouseBuilder';

export const SEA_LEVEL = -0.62;

/**
 * 写实波光粼粼海洋与海岸沙滩：
 * - 强化阳光下璀璨跃动的波光粼粼高光碎光（双频闪耀微波 + 菲涅尔天光反射 + 三层湿沙白沫潮汐）
 * - 写实海滨石砌灯塔：自然海岸礁石底座 + 带红白涂装肌理塔身 + 环绕铁艺观景廊台 + 玻璃灯室与夜晚旋转探照光束 + 守塔人石头小屋
 * - 沙滩配备可交互木质冲浪板（按 E 踏板出海冲浪）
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
  private palms: Array<{ obj: THREE.Object3D; phase: number }> = [];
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

    // 高细分 3D 动态起伏海面网格（180×130 顶点真实涌浪起伏）
    const seaGeo = new THREE.PlaneGeometry(720, 320, 180, 130);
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

          vec3 shallowCol = vec3(0.14, 0.54, 0.58);
          vec3 midCol     = vec3(0.05, 0.32, 0.54);
          vec3 deepCol    = vec3(0.025, 0.14, 0.34);
          vec3 foamCol    = vec3(0.96, 0.98, 1.0) * (0.28 + 0.72 * uLight);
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
            // 浅水区清澈海底阳光焦散光斑
            float caustics = smoothstep(0.62, 0.92, n2 * 0.55 + n3 * 0.45) * smoothstep(1.8, 0.05, depth);
            wc += vec3(0.18, 0.36, 0.34) * caustics * uLight;

            // 多尺度真实波浪法线（低频涌浪 + 中频碎浪 + 高频闪烁微涟漪）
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

            // 面向海岸观景方向的真实波光粼粼碎金星芒光路！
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

          // 三道涌上沙滩的湿沙与蕾丝白沫潮汐浪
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
          float fogFactor = smoothstep(90.0, 310.0, camD);
          rgb = mix(rgb, uFog, fogFactor * 0.82);
          gl_FragColor = vec4(rgb, acc.a);
        }`,
    });

    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.position.set(0, SEA_LEVEL + 0.03, 196);
    sea.renderOrder = 2;
    g.add(sea);

    // 原木海滨栈道与挑台
    const boardLen = 17.5;
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, boardLen), this.mats.wood);
    boardwalk.position.set(0, 0.04, 31.5 + boardLen / 2);
    boardwalk.rotation.x = 0.022;
    boardwalk.receiveShadow = boardwalk.castShadow = true;
    g.add(boardwalk);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 3.2), this.mats.wood);
    deck.position.set(0, -0.22, 49.8);
    deck.receiveShadow = deck.castShadow = true;
    g.add(deck);

    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc8b288, roughness: 0.92 });
    for (let z = 32.5; z <= 48.0; z += 3.1) {
      const py = this.terrain.groundAt(0, z) + 0.02;
      for (const sx of [-1.52, 1.52]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.92, 8), this.mats.woodDark);
        post.position.set(sx, py + 0.42, z);
        post.castShadow = true;
        g.add(post);
      }
      if (z < 47.0) {
        for (const sx of [-1.52, 1.52]) {
          const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 3.1, 6), ropeMat);
          rope.rotation.x = Math.PI / 2;
          rope.position.set(sx, py + 0.72, z + 1.55);
          g.add(rope);
        }
      }
    }

    const palmCoords: Array<[number, number, number, number]> = [
      [-14.5, 43.0, 0.4, 1.08],
      [-9.2, 45.2, 1.8, 0.96],
      [-21.5, 44.5, 1.1, 1.05],
      [10.8, 44.8, 2.4, 1.04],
      [16.8, 42.5, 0.9, 1.12],
      [23.0, 46.0, 2.0, 0.98],
    ];
    for (const [px, pz, ry, sc] of palmCoords) {
      this.buildRealisticPalmTree(px, pz, ry, sc);
    }

    this.buildUmbrellaAndLounger(-5.8, 45.8, 0xd87a68);
    this.buildUmbrellaAndLounger(6.4, 46.4, 0x4b8ca8);
    this.buildUmbrellaAndLounger(13.8, 47.5, 0xddb45c);
    this.buildSurfboard(-3.6, 48.2, 0.42);
    this.buildRealisticLighthouse(34, 48);
  }

  private buildRealisticPalmTree(x: number, z: number, rotY: number, scale: number) {
    const p = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8a6d52, roughness: 0.92 });
    const leafDark = new THREE.MeshStandardMaterial({ color: 0x3b7a30, roughness: 0.72, side: THREE.DoubleSide });
    const leafBright = new THREE.MeshStandardMaterial({ color: 0x52963e, roughness: 0.68, side: THREE.DoubleSide });
    const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5a3e24, roughness: 0.85 });

    let curY = 0, curX = 0;
    for (let i = 0; i < 10; i++) {
      const h = 0.62;
      const rBot = 0.21 - i * 0.011;
      const rTop = 0.195 - i * 0.011;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 8), trunkMat);
      seg.position.set(curX, curY + h / 2, 0);
      const tilt = -0.04 - i * 0.018;
      seg.rotation.z = tilt;
      seg.castShadow = true;
      p.add(seg);
      curX += Math.sin(-tilt) * h;
      curY += Math.cos(-tilt) * h * 0.95;
    }

    const crown = new THREE.Group();
    crown.position.set(curX, curY, 0);
    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2;
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), coconutMat);
      nut.position.set(Math.cos(ca) * 0.16, -0.14, Math.sin(ca) * 0.16);
      crown.add(nut);
    }

    const frondGeo = new THREE.PlaneGeometry(0.68, 2.75, 4, 10);
    frondGeo.translate(0, 1.375, 0);
    const fPos = frondGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const u = fPos.getX(i);
      const v = fPos.getY(i) / 2.75;
      const widthEnv = Math.sin(Math.pow(v, 0.72) * Math.PI);
      const droop = -v * v * 1.15 + v * 0.45;
      const fold = Math.abs(u) * 0.32;
      fPos.setX(i, u * widthEnv);
      fPos.setY(i, droop - fold);
      fPos.setZ(i, v * 2.55);
    }
    frondGeo.computeVertexNormals();

    for (let i = 0; i < 12; i++) {
      const tier = i < 7 ? 0 : 1;
      const a = (i / (tier === 0 ? 7 : 5)) * Math.PI * 2 + tier * 0.5;
      const frond = new THREE.Mesh(frondGeo, i % 2 === 0 ? leafBright : leafDark);
      frond.rotation.y = a;
      frond.rotation.x = tier === 0 ? 0.18 : -0.22;
      frond.scale.setScalar(tier === 0 ? 1.05 : 0.82);
      crown.add(frond);
    }
    p.add(crown);

    const gy = coastalHeight(x, z);
    p.position.set(x, gy - 0.08, z);
    p.rotation.y = rotY;
    p.scale.setScalar(scale);
    this.group.add(p);
    this.palms.push({ obj: crown, phase: x * 0.3 + z * 0.2 });
    this.colliders.push({ cx: x, cz: z, hw: 0.35, hd: 0.35, rot: 0 });
  }

  private buildUmbrellaAndLounger(x: number, z: number, colorHex: number) {
    const gy = coastalHeight(x, z);
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.35, 8), this.mats.woodDark);
    pole.position.y = 1.175;
    pole.castShadow = true;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.5, 0.48, 12),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.82, side: THREE.DoubleSide }),
    );
    canopy.position.y = 2.28;
    canopy.castShadow = true;
    g.add(pole, canopy);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 1.85), this.mats.wood);
    frame.position.set(1.15, 0.32, 0.2);
    frame.castShadow = true;
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.08, 1.78),
      new THREE.MeshStandardMaterial({ color: 0xf7f2e6, roughness: 0.88 }),
    );
    pad.position.set(1.15, 0.41, 0.2);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.56, 0.08), new THREE.MeshStandardMaterial({ color: 0xf7f2e6, roughness: 0.88 }));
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

  /** 写实海滨石砌灯塔：自然礁石堆基座 + 真实灰泥肌理红白塔身 + 铁艺环绕观景台 + 玻璃灯室旋转光束 + 守塔人小屋 */
  private buildRealisticLighthouse(x: number, z: number) {
    const gy = coastalHeight(x, z);
    const g = new THREE.Group();
    const plasterW = this.mats.plaster.clone();
    plasterW.color.setHex(0xf4efe4);
    const plasterR = this.mats.plaster.clone();
    plasterR.color.setHex(0xa84336);
    const copper = new THREE.MeshStandardMaterial({ color: 0x486e64, roughness: 0.45, metalness: 0.55 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xeaf6fa, roughness: 0.08, transparent: true, opacity: 0.48, clearcoat: 1.0 });

    // 1. 自然海岸礁石岬角基座
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6 + (i % 3) * 0.45, 1), this.mats.stoneBase);
      rock.scale.set(1.25, 0.65, 1.15);
      rock.position.set(Math.cos(a) * 2.1, 0.45, Math.sin(a) * 2.1);
      rock.rotation.set(i * 0.3, a, i * 0.2);
      g.add(rock);
    }

    // 2. 八角厚石砌底座 + 真实灰泥红白塔身 + 黑色小窗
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
      // 塔身深嵌小石窗
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.12), this.mats.woodDark);
      win.position.set(0, 3.45 + i * 2.12, 1.56 - i * 0.13);
      g.add(win);
    }

    // 3. 环绕式铁艺观景廊台与细护栏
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

    // 4. 玻璃灯室 + 发光菲涅尔透镜 + 旋转光束 + 铜绿穹顶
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

    // 旋转柔和体积探照光束（黄昏与夜晚照耀海面）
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

    // 5. 附建守塔人石头小屋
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

    for (const p of this.palms) {
      p.obj.rotation.z = Math.sin(elapsed * (1.2 + wind) + p.phase) * (0.04 + wind * 0.08);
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
