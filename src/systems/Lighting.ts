import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import type { Engine } from '../core/Engine';

export type TimePreset = 'morning' | 'afternoon' | 'dusk' | 'night';

/**
 * 明朗通透的欧式海岸日光与静谧夜景光影系统：
 * - 午后/清晨明亮温暖且保留立体建筑投影（主光 3.55、天光 0.68、112m 阴影范围）
 * - 夜晚星穹 + 全镇暖光灯火辉煌
 */
export class Lighting {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  private pmrem: THREE.PMREMGenerator;
  private envRT?: THREE.Texture;
  private dayBg?: THREE.Texture;
  private nightStars: THREE.Points;
  azimuth = 236;
  elevation = 31;
  intensity = 3.55;
  preset: TimePreset = 'afternoon';
  cycle = false;
  cycleT = 0;
  cycleDur = 300;
  interiorLights: THREE.PointLight[] = [];
  courtyardLights: THREE.PointLight[] = [];
  townLights: THREE.PointLight[] = [];
  private emissiveTargets: THREE.MeshStandardMaterial[] = [];

  constructor(private engine: Engine) {
    const s = engine.scene;

    s.fog = new THREE.Fog(0xd8e8ee, 118, 370);

    this.pmrem = new THREE.PMREMGenerator(engine.renderer);
    new RGBELoader().load('assets/env/afternoon_2k.hdr', (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      this.envRT = this.pmrem.fromEquirectangular(tex).texture;
      s.environment = this.envRT;
      s.environmentIntensity = 0.72;
      const bgTex = tex.clone();
      bgTex.mapping = THREE.EquirectangularReflectionMapping;
      this.dayBg = bgTex;
      if (this.preset !== 'night') {
        s.background = bgTex;
        s.backgroundIntensity = 1.06;
      }
    });

    const starCount = 1200;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.12 + Math.random() * 0.88);
      const r = 210;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.nightStars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xf4f6ff, size: 1.35, transparent: true, opacity: 0.9, fog: false }),
    );
    this.nightStars.visible = false;
    s.add(this.nightStars);

    this.sun = new THREE.DirectionalLight(0xffe8c2, this.intensity);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -56; sc.right = 56; sc.top = 56; sc.bottom = -56;
    sc.near = 10; sc.far = 180;
    this.sun.shadow.bias = -0.00035;
    this.sun.shadow.normalBias = 0.022;
    this.sun.shadow.radius = 2.4;
    s.add(this.sun);
    s.add(this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xe4f1ff, 0x627c4c, 0.68);
    s.add(this.hemi);

    const addIn = (color: number, intensity: number, dist: number, x: number, y: number, z: number) => {
      const l = new THREE.PointLight(color, intensity, dist, 1.55);
      l.position.set(x, y, z);
      s.add(l);
      this.interiorLights.push(l);
    };
    addIn(0xffc882, 1.65, 16, 3.3, 2.5, 0.2);
    addIn(0xffc278, 1.65, 16, -3.4, 2.5, -1.2);
    addIn(0xffd296, 1.55, 17, 1.2, 5.2, 0.2);

    const addOut = (color: number, intensity: number, dist: number, x: number, y: number, z: number) => {
      const l = new THREE.PointLight(color, intensity, dist, 1.5);
      l.position.set(x, y, z);
      s.add(l);
      this.courtyardLights.push(l);
    };
    addOut(0xffc472, 1.25, 14, -1.2, 3.2, 6.8);

    const townCoords: Array<[number, number]> = [
      [0, 25.0],
      [24.0, 31.5],
    ];
    for (const [tx, tz] of townCoords) {
      const tl = new THREE.PointLight(0xffbe64, 0.3, 26, 1.4);
      tl.position.set(tx, 4.2, tz);
      s.add(tl);
      this.townLights.push(tl);
    }

    this.updateSun();
  }

  registerLampMaterial(mat: THREE.MeshStandardMaterial) {
    this.emissiveTargets.push(mat);
  }

  updateSun() {
    const az = THREE.MathUtils.degToRad(this.azimuth);
    const el = THREE.MathUtils.degToRad(this.elevation);
    const dir = new THREE.Vector3(
      Math.cos(el) * Math.sin(az),
      Math.sin(el),
      Math.cos(el) * Math.cos(az),
    );
    this.sun.position.copy(dir).multiplyScalar(92);
    this.sun.target.position.set(0, 1.2, 6.0);
    this.sun.target.updateMatrixWorld();
    this.sun.intensity = this.intensity;
    if (this.preset === 'night') {
      this.sun.color.setHex(0x8fa8d6);
    } else {
      const warm = THREE.MathUtils.clamp(1 - this.elevation / 58, 0, 1);
      this.sun.color.setRGB(1.0, 0.91 - 0.1 * warm, 0.76 - 0.16 * warm);
    }
  }

  setSun(azimuth?: number, elevation?: number) {
    if (azimuth !== undefined) this.azimuth = azimuth;
    if (elevation !== undefined) this.elevation = elevation;
    this.updateSun();
  }

  setLights(interiorScale: number, courtyardScale: number, townScale = 0.3) {
    const baseIn = [1.55, 1.5, 1.45];
    this.interiorLights.forEach((l, i) => { l.intensity = (baseIn[i] ?? 1.4) * interiorScale; });
    const baseOut = [1.2];
    this.courtyardLights.forEach((l, i) => { l.intensity = (baseOut[i] ?? 1.0) * courtyardScale; });
    this.townLights.forEach((l) => { l.intensity = 2.6 * townScale; });
    for (const m of this.emissiveTargets) {
      m.emissiveIntensity = 0.5 + Math.max(courtyardScale, townScale) * 1.4;
    }
  }

  update(dt: number) {
    if (!this.cycle) return;
    this.cycleT += dt;
    const p = (this.cycleT % this.cycleDur) / this.cycleDur;
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    this.azimuth = lerp(100, 290, p);
    this.elevation = lerp(16, 30, p) + Math.sin(p * Math.PI) * 20;
    this.intensity = lerp(2.4, 3.6, Math.sin(p * Math.PI));
    const dark = Math.abs(p - 0.5) * 2;
    this.engine.scene.environmentIntensity = lerp(0.74, 0.38, dark);
    this.hemi.intensity = lerp(0.68, 0.36, dark);
    this.setLights(lerp(0.95, 2.0, dark), lerp(0.55, 2.2, dark), lerp(0.2, 1.2, dark));
    this.updateSun();
  }

  setPreset(p: TimePreset) {
    this.preset = p;
    const s = this.engine.scene;
    this.nightStars.visible = p === 'night';

    if (p === 'morning') {
      this.azimuth = 112;
      this.elevation = 27;
      this.intensity = 3.3;
      if (this.dayBg) s.background = this.dayBg;
      s.backgroundIntensity = 1.04;
      s.environmentIntensity = 0.72;
      s.fog = new THREE.Fog(0xe0ece5, 88, 290);
      this.hemi.color.setHex(0xe8f3ff);
      this.hemi.groundColor.setHex(0x698450);
      this.hemi.intensity = 0.68;
      this.setLights(0.95, 0.5, 0.16);
    } else if (p === 'afternoon') {
      this.azimuth = 236;
      this.elevation = 31;
      this.intensity = 3.55;
      if (this.dayBg) s.background = this.dayBg;
      s.backgroundIntensity = 1.06;
      s.environmentIntensity = 0.72;
      s.fog = new THREE.Fog(0xe0ece4, 88, 290);
      this.hemi.color.setHex(0xe4f1ff);
      this.hemi.groundColor.setHex(0x627c4c);
      this.hemi.intensity = 0.68;
      this.setLights(1.0, 0.8, 0.2);
    } else if (p === 'dusk') {
      this.azimuth = 276;
      this.elevation = 11;
      this.intensity = 2.65;
      if (this.dayBg) s.background = this.dayBg;
      s.backgroundIntensity = 0.72;
      s.environmentIntensity = 0.44;
      s.fog = new THREE.Fog(0xd4b9a6, 65, 225);
      this.hemi.color.setHex(0xffc99e);
      this.hemi.groundColor.setHex(0x4c5838);
      this.hemi.intensity = 0.45;
      this.setLights(2.0, 2.3, 1.0);
    } else {
      this.azimuth = 215;
      this.elevation = 38;
      this.intensity = 0.42;
      s.background = new THREE.Color(0x0c1424);
      s.environmentIntensity = 0.14;
      s.fog = new THREE.Fog(0x0e1628, 48, 180);
      this.hemi.color.setHex(0x2d4470);
      this.hemi.groundColor.setHex(0x162218);
      this.hemi.intensity = 0.34;
      this.setLights(3.0, 3.4, 2.2);
    }
    this.updateSun();
  }
}
