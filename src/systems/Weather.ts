import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import type { Lighting } from './Lighting';
import type { Terrain } from '../world/Terrain';

export type WeatherKind = 'sunny' | 'cloudy' | 'rain' | 'snow';
export type RainKind = 'drizzle' | 'sunshower' | 'rainbow' | 'heavy' | 'thunder';
export type MicroWeatherKind = 'breeze' | 'gale' | 'petals' | 'fireflies';

/**
 * 写实动态天气与自由风力系统：
 * - 主天气：晴 / 阴 / 雨 / 雪（雪天联动地面与草叶同步覆霜，告别假雪）
 * - 5 种细雨形态：小雨 / 太阳雨 / 彩虹雨（天际 3D 彩虹弧！） / 暴雨 / 雷阵雨（真实闪电划破天空！）
 * - 自由风力滑块：支持 0.0 ~ 1.8 连续无级调节风速，实时驱动草浪、树冠、雨斜度、海浪与窗帘
 */
export class Weather {
  kind: WeatherKind = 'sunny';
  rainKind: RainKind = 'drizzle';
  micro: MicroWeatherKind = 'breeze';
  windLevel = 0.42;
  onSnowChange?: (amount: number) => void;

  private rainMesh: THREE.LineSegments;
  private rainMat: THREE.LineBasicMaterial;
  private snowMesh: THREE.Points;
  private moteMesh: THREE.Points;
  private petalMesh: THREE.Points;
  private fireflyMesh: THREE.Points;
  private rainbowMesh: THREE.Mesh;
  private lightningLight: THREE.DirectionalLight;

  private rainPos: Float32Array;
  private snowPos: Float32Array;
  private snowVel: Float32Array;
  private motePos: Float32Array;
  private petalPos: Float32Array;
  private fireflyPos: Float32Array;

  private readonly maxRainCount = 4800;
  private activeRainCount = 2400;
  private readonly snowCount = 2800;
  private readonly moteCount = 340;
  private readonly petalCount = 720;
  private readonly fireflyCount = 260;

  private thunderTimer = 3.5;
  private flashIntensity = 0;

  constructor(private engine: Engine, private lighting: Lighting, private terrain?: Terrain) {
    // 1. 晶莹斜雨丝（支持小雨到暴雨动态密度）
    this.rainPos = new Float32Array(this.maxRainCount * 6);
    for (let i = 0; i < this.maxRainCount; i++) {
      this.setRainDrop(i, (Math.random() - 0.5) * 48, Math.random() * 24, (Math.random() - 0.5) * 48);
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rainMat = new THREE.LineBasicMaterial({ color: 0xdbe9f6, transparent: true, opacity: 0.52, depthWrite: false });
    this.rainMesh = new THREE.LineSegments(rGeo, this.rainMat);
    this.rainMesh.visible = false;
    this.rainMesh.frustumCulled = false;
    engine.scene.add(this.rainMesh);

    // 2. 梦幻 3D 天际双彩虹弧（彩虹雨专属！）
    const rbGeo = new THREE.PlaneGeometry(180, 95, 1, 1);
    const rbMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        vec3 spectral(float t) {
          vec3 r = vec3(1.0, 0.22, 0.22);
          vec3 o = vec3(1.0, 0.58, 0.16);
          vec3 y = vec3(1.0, 0.92, 0.28);
          vec3 g = vec3(0.28, 0.88, 0.42);
          vec3 c = vec3(0.22, 0.76, 0.96);
          vec3 b = vec3(0.32, 0.42, 0.96);
          vec3 v = vec3(0.68, 0.34, 0.92);
          if (t < 0.166) return mix(v, b, t / 0.166);
          if (t < 0.333) return mix(b, c, (t - 0.166) / 0.167);
          if (t < 0.500) return mix(c, g, (t - 0.333) / 0.167);
          if (t < 0.666) return mix(g, y, (t - 0.500) / 0.166);
          if (t < 0.833) return mix(y, o, (t - 0.666) / 0.167);
          return mix(o, r, (t - 0.833) / 0.167);
        }
        void main() {
          vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
          float rad = length(p);
          float band = (rad - 0.68) / 0.14;
          float alpha = smoothstep(0.0, 0.18, band) * (1.0 - smoothstep(0.82, 1.0, band));
          alpha *= smoothstep(0.02, 0.22, p.y);
          vec3 col = spectral(clamp(band, 0.0, 1.0));
          // 外层淡淡的副虹
          float band2 = (rad - 0.87) / 0.08;
          float a2 = smoothstep(0.0, 0.25, band2) * (1.0 - smoothstep(0.75, 1.0, band2)) * smoothstep(0.05, 0.25, p.y) * 0.28;
          vec3 col2 = spectral(1.0 - clamp(band2, 0.0, 1.0));
          vec3 finalCol = col * alpha * 0.42 + col2 * a2;
          float finalA = clamp(alpha * 0.44 + a2, 0.0, 0.55);
          if (finalA < 0.005) discard;
          gl_FragColor = vec4(finalCol, finalA);
        }`,
    });
    this.rainbowMesh = new THREE.Mesh(rbGeo, rbMat);
    this.rainbowMesh.position.set(6, 26, 118);
    this.rainbowMesh.visible = false;
    engine.scene.add(this.rainbowMesh);

    // 3. 雷阵雨闪电瞬时光源
    this.lightningLight = new THREE.DirectionalLight(0xdceaff, 0);
    this.lightningLight.position.set(-25, 45, 30);
    engine.scene.add(this.lightningLight);

    // 4. 蓬松飘雪粒子
    this.snowPos = new Float32Array(this.snowCount * 3);
    this.snowVel = new Float32Array(this.snowCount * 3);
    for (let i = 0; i < this.snowCount; i++) {
      this.snowPos[i * 3] = (Math.random() - 0.5) * 52;
      this.snowPos[i * 3 + 1] = Math.random() * 24;
      this.snowPos[i * 3 + 2] = (Math.random() - 0.5) * 52;
      this.snowVel[i * 3] = (Math.random() - 0.5) * 0.7 + 0.42;
      this.snowVel[i * 3 + 1] = -(0.85 + Math.random() * 1.15);
      this.snowVel[i * 3 + 2] = (Math.random() - 0.5) * 0.7;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPos, 3));
    this.snowMesh = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({
        color: 0xffffff, size: 0.17,
        map: createSoftSprite('rgba(255,255,255,1)', 'rgba(235,246,255,0.75)'),
        transparent: true, opacity: 0.92, depthWrite: false,
      }),
    );
    this.snowMesh.visible = false;
    this.snowMesh.frustumCulled = false;
    engine.scene.add(this.snowMesh);

    // 5. 晴日金色阳光微尘
    this.motePos = new Float32Array(this.moteCount * 3);
    for (let i = 0; i < this.moteCount; i++) {
      this.motePos[i * 3] = (Math.random() - 0.5) * 32;
      this.motePos[i * 3 + 1] = 0.6 + Math.random() * 7.5;
      this.motePos[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(this.motePos, 3));
    this.moteMesh = new THREE.Points(
      mGeo,
      new THREE.PointsMaterial({
        color: 0xffe8a6, size: 0.085,
        map: createSoftSprite('rgba(255,244,200,0.95)', 'rgba(255,218,128,0.4)'),
        transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    this.moteMesh.frustumCulled = false;
    engine.scene.add(this.moteMesh);

    // 6. 浪漫粉白落樱花瓣
    this.petalPos = new Float32Array(this.petalCount * 3);
    for (let i = 0; i < this.petalCount; i++) {
      this.petalPos[i * 3] = (Math.random() - 0.5) * 44;
      this.petalPos[i * 3 + 1] = Math.random() * 18;
      this.petalPos[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.petalPos, 3));
    this.petalMesh = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        color: 0xffd2e0, size: 0.16,
        map: createSoftSprite('rgba(255,224,234,1)', 'rgba(248,176,198,0.85)'),
        transparent: true, opacity: 0.92, depthWrite: false,
      }),
    );
    this.petalMesh.visible = false;
    this.petalMesh.frustumCulled = false;
    engine.scene.add(this.petalMesh);

    // 7. 森林流萤
    this.fireflyPos = new Float32Array(this.fireflyCount * 3);
    for (let i = 0; i < this.fireflyCount; i++) {
      this.fireflyPos[i * 3] = (Math.random() - 0.5) * 38;
      this.fireflyPos[i * 3 + 1] = 0.5 + Math.random() * 4.5;
      this.fireflyPos[i * 3 + 2] = (Math.random() - 0.5) * 38;
    }
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(this.fireflyPos, 3));
    this.fireflyMesh = new THREE.Points(
      fGeo,
      new THREE.PointsMaterial({
        color: 0xd8ff78, size: 0.18,
        map: createSoftSprite('rgba(235,255,150,1)', 'rgba(170,235,60,0.45)'),
        transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    this.fireflyMesh.visible = false;
    this.fireflyMesh.frustumCulled = false;
    engine.scene.add(this.fireflyMesh);
  }

  private setRainDrop(i: number, x: number, y: number, z: number) {
    const idx = i * 6;
    const len = this.rainKind === 'heavy' || this.rainKind === 'thunder' ? 0.92 : 0.56;
    this.rainPos[idx] = x;
    this.rainPos[idx + 1] = y;
    this.rainPos[idx + 2] = z;
    this.rainPos[idx + 3] = x + 0.14 * (0.4 + this.windLevel * 1.1);
    this.rainPos[idx + 4] = y - len;
    this.rainPos[idx + 5] = z + 0.06 * this.windLevel;
  }

  /** 连续无级调节风力（0.0 静风 ~ 1.8 狂风） */
  setWind(level: number) {
    this.windLevel = THREE.MathUtils.clamp(level, 0.0, 1.8);
  }

  setMicroWeather(m: MicroWeatherKind) {
    this.micro = m;
    this.windLevel = m === 'gale' ? 1.45 : m === 'petals' ? 0.68 : m === 'fireflies' ? 0.22 : 0.42;
    this.petalMesh.visible = m === 'petals';
    this.fireflyMesh.visible = m === 'fireflies';
  }

  setRainKind(rk: RainKind) {
    this.rainKind = rk;
    this.setWeather('rain');
  }

  setWeather(w: WeatherKind) {
    this.kind = w;
    this.rainMesh.visible = w === 'rain';
    this.snowMesh.visible = w === 'snow';
    this.rainbowMesh.visible = w === 'rain' && this.rainKind === 'rainbow';
    this.moteMesh.visible = (w === 'sunny' || (w === 'rain' && (this.rainKind === 'sunshower' || this.rainKind === 'rainbow'))) && this.lighting.preset !== 'night';
    this.lightningLight.intensity = 0;

    const s = this.engine.scene;
    const isNight = this.lighting.preset === 'night';

    if (w === 'sunny') {
      this.terrain?.setWeatherFX(0, 0);
      this.onSnowChange?.(0);
      this.lighting.setPreset(this.lighting.preset);
    } else if (w === 'cloudy') {
      this.terrain?.setWeatherFX(0.15, 0);
      this.onSnowChange?.(0);
      this.lighting.intensity = isNight ? 0.3 : 1.75;
      this.lighting.hemi.intensity = isNight ? 0.28 : 0.85;
      s.environmentIntensity = isNight ? 0.12 : 0.6;
      s.backgroundIntensity = isNight ? 0.35 : 0.82;
      s.fog = new THREE.Fog(isNight ? 0x121b2c : 0xcbd5dc, 44, 165);
      this.lighting.updateSun();
    } else if (w === 'rain') {
      this.onSnowChange?.(0);
      const rk = this.rainKind;
      if (rk === 'sunshower' || rk === 'rainbow') {
        // 太阳雨 / 彩虹雨：金色阳光穿透晶莹雨丝，明朗治愈！
        this.activeRainCount = rk === 'rainbow' ? 2000 : 2400;
        this.rainMat.color.setHex(0xfff5dc);
        this.rainMat.opacity = 0.48;
        this.terrain?.setWeatherFX(0.55, 0);
        this.lighting.intensity = isNight ? 0.35 : 3.85;
        this.lighting.hemi.intensity = isNight ? 0.32 : 0.82;
        s.environmentIntensity = isNight ? 0.14 : 0.72;
        s.backgroundIntensity = isNight ? 0.35 : 1.02;
        s.fog = new THREE.Fog(isNight ? 0x121c2e : 0xd4e2e0, 56, 200);
      } else if (rk === 'drizzle') {
        // 绵绵小雨
        this.activeRainCount = 1900;
        this.rainMat.color.setHex(0xd6e6f5);
        this.rainMat.opacity = 0.42;
        this.terrain?.setWeatherFX(0.65, 0);
        this.lighting.intensity = isNight ? 0.26 : 1.45;
        this.lighting.hemi.intensity = isNight ? 0.26 : 0.7;
        s.environmentIntensity = isNight ? 0.11 : 0.52;
        s.backgroundIntensity = isNight ? 0.28 : 0.7;
        s.fog = new THREE.Fog(isNight ? 0x101928 : 0xaab8c4, 38, 150);
      } else {
        // 暴雨 / 雷阵雨：瓢泼大雨 + 乌云压境
        this.activeRainCount = this.maxRainCount;
        this.rainMat.color.setHex(0xc8dcf0);
        this.rainMat.opacity = 0.68;
        this.terrain?.setWeatherFX(0.95, 0);
        this.lighting.intensity = isNight ? 0.2 : 0.82;
        this.lighting.hemi.intensity = isNight ? 0.22 : 0.5;
        s.environmentIntensity = isNight ? 0.08 : 0.34;
        s.backgroundIntensity = isNight ? 0.2 : 0.45;
        s.fog = new THREE.Fog(isNight ? 0x0b121e : 0x6c7c8c, 26, 110);
        if (this.windLevel < 0.95) this.windLevel = 1.15;
      }
      this.rainMesh.geometry.setDrawRange(0, this.activeRainCount * 2);
      this.lighting.setLights(2.2, 2.4, 1.6);
      this.lighting.updateSun();
    } else if (w === 'snow') {
      // 真实柔美雪景：地面与草叶同步覆霜，告别假白地！
      this.terrain?.setWeatherFX(0, 0.92);
      this.onSnowChange?.(0.92);
      this.lighting.intensity = isNight ? 0.45 : 2.35;
      this.lighting.hemi.intensity = isNight ? 0.34 : 0.92;
      s.environmentIntensity = isNight ? 0.16 : 0.74;
      s.backgroundIntensity = isNight ? 0.35 : 0.92;
      s.fog = new THREE.Fog(isNight ? 0x162033 : 0xdde7f0, 42, 165);
      this.lighting.setLights(2.1, 2.2, 1.4);
      this.lighting.updateSun();
    }
  }

  update(dt: number, elapsed: number) {
    const cam = this.engine.camera.position;

    if (this.moteMesh.visible) {
      const attr = this.moteMesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.moteCount; i++) {
        const idx = i * 3;
        this.motePos[idx] += Math.sin(elapsed * 0.5 + i) * 0.18 * dt;
        this.motePos[idx + 1] += Math.cos(elapsed * 0.6 + i * 1.3) * 0.12 * dt;
        if (Math.hypot(this.motePos[idx] - cam.x, this.motePos[idx + 2] - cam.z) > 22) {
          this.motePos[idx] = cam.x + (Math.random() - 0.5) * 32;
          this.motePos[idx + 1] = Math.max(0.5, cam.y - 2 + Math.random() * 8);
          this.motePos[idx + 2] = cam.z + (Math.random() - 0.5) * 32;
        }
      }
      attr.needsUpdate = true;
    }

    if (this.kind === 'rain') {
      const attr = this.rainMesh.geometry.attributes.position as THREE.BufferAttribute;
      const fallSpd = this.rainKind === 'heavy' || this.rainKind === 'thunder' ? 28.0 : 19.5;
      for (let i = 0; i < this.activeRainCount; i++) {
        const idx = i * 6;
        let x = this.rainPos[idx] + (1.8 + this.windLevel * 4.2) * dt;
        let y = this.rainPos[idx + 1] - fallSpd * dt;
        let z = this.rainPos[idx + 2] + (0.8 + this.windLevel * 1.6) * dt;
        if (y < 0.05) {
          x = cam.x + (Math.random() - 0.5) * 48;
          y = cam.y + 10 + Math.random() * 14;
          z = cam.z + (Math.random() - 0.5) * 48;
        }
        this.setRainDrop(i, x, y, z);
      }
      attr.needsUpdate = true;

      // 雷阵雨周期性真实闪电！
      if (this.rainKind === 'thunder') {
        this.thunderTimer -= dt;
        if (this.thunderTimer <= 0) {
          this.flashIntensity = 7.5;
          this.thunderTimer = 3.2 + Math.random() * 4.8;
        }
        if (this.flashIntensity > 0.02) {
          this.lightningLight.intensity = this.flashIntensity;
          this.flashIntensity *= Math.exp(-9.5 * dt);
        } else {
          this.lightningLight.intensity = 0;
        }
      } else {
        this.lightningLight.intensity = 0;
      }
    } else if (this.kind === 'snow') {
      const attr = this.snowMesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.snowCount; i++) {
        const idx = i * 3;
        let x = this.snowPos[idx] + (this.snowVel[idx] + this.windLevel * 1.6 + Math.sin(elapsed * 1.15 + i) * 0.42) * dt;
        let y = this.snowPos[idx + 1] + this.snowVel[idx + 1] * dt;
        let z = this.snowPos[idx + 2] + (this.snowVel[idx + 2] + Math.cos(elapsed * 0.95 + i) * 0.42) * dt;
        if (y < 0.05) {
          x = cam.x + (Math.random() - 0.5) * 52;
          y = cam.y + 10 + Math.random() * 14;
          z = cam.z + (Math.random() - 0.5) * 52;
        }
        this.snowPos[idx] = x;
        this.snowPos[idx + 1] = y;
        this.snowPos[idx + 2] = z;
      }
      attr.needsUpdate = true;
    }

    if (this.petalMesh.visible) {
      const attr = this.petalMesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.petalCount; i++) {
        const idx = i * 3;
        let x = this.petalPos[idx] + (0.65 + this.windLevel * 1.5 + Math.sin(elapsed * 1.6 + i) * 0.55) * dt;
        let y = this.petalPos[idx + 1] - (0.72 + (i % 4) * 0.16) * dt;
        let z = this.petalPos[idx + 2] + Math.cos(elapsed * 1.3 + i * 0.7) * 0.5 * dt;
        if (y < 0.1) {
          x = cam.x + (Math.random() - 0.5) * 44;
          y = cam.y + 8 + Math.random() * 10;
          z = cam.z + (Math.random() - 0.5) * 44;
        }
        this.petalPos[idx] = x;
        this.petalPos[idx + 1] = y;
        this.petalPos[idx + 2] = z;
      }
      attr.needsUpdate = true;
    }

    if (this.fireflyMesh.visible) {
      const attr = this.fireflyMesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.fireflyCount; i++) {
        const idx = i * 3;
        this.fireflyPos[idx] += Math.sin(elapsed * 1.2 + i * 1.7) * 0.45 * dt;
        this.fireflyPos[idx + 1] += Math.cos(elapsed * 1.5 + i * 0.9) * 0.25 * dt;
        this.fireflyPos[idx + 2] += Math.cos(elapsed * 1.1 + i * 1.3) * 0.45 * dt;
        if (Math.hypot(this.fireflyPos[idx] - cam.x, this.fireflyPos[idx + 2] - cam.z) > 26) {
          this.fireflyPos[idx] = cam.x + (Math.random() - 0.5) * 34;
          this.fireflyPos[idx + 1] = 0.6 + Math.random() * 4.0;
          this.fireflyPos[idx + 2] = cam.z + (Math.random() - 0.5) * 34;
        }
      }
      attr.needsUpdate = true;
    }
  }
}

function createSoftSprite(inner: string, mid: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, inner);
  g.addColorStop(0.5, mid);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
