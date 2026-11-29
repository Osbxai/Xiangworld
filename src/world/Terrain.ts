import * as THREE from 'three';

const SIZE = 520;
const SEG = 128;

/** 海岸线自然微弯偏移（Terrain 与 Beach GLSL 着色器严格共享同一公式，确保零穿模） */
export function shoreOffset(x: number): number {
  return 2.6 * Math.sin(x * 0.032 + 0.4) + 1.2 * Math.sin(x * 0.075 + 1.3);
}

/**
 * 海岸线与沙滩剖面高度函数（z > 34 平缓下坡入海，z < 34 保持平整小镇台地与北侧森林丘陵）
 * - z <= 35: 城镇与别墅核心平整草地（y = 0）
 * - z ∈ [35, 52]: 柔软干燥暖金沙滩 → 潮湿前滩（y 从 0 缓降至 -0.62 海平面）
 * - z > 52: 清澈浅滩与可下水畅游的海底缓坡（y 降至 -3.8）
 */
export function coastalHeight(x: number, z: number): number {
  const e = z - 35.5 - shoreOffset(x);
  if (e <= 0) return 0;
  if (e < 6) {
    const q = e / 6;
    return -0.14 * q * q * (3 - 2 * q);
  }
  if (e < 22) {
    return -0.14 - (e - 6) * 0.042;
  }
  return -0.812 - (e - 22) * 0.072;
}

/**
 * 自然森林草坡 + 南向金色海湾地形（60fps 优化版）：
 * - 北/东/西外围为连绵翠绿森林山丘，南面平滑过渡为金色细沙滩与可下水海湾
 * - 顶点色与风浪着色器在沙滩区自动切换为细腻干沙→湿沙，彻底告别草地穿入海滩！
 */
export class Terrain {
  mesh: THREE.Mesh;
  private mat: THREE.MeshStandardMaterial;

  constructor(_textureBase: string) {
    const { diff, nor } = createForestMeadowTextures();

    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;

    const colors = new Float32Array(pos.count * 3);
    const colShade = new THREE.Color('#28401f');
    const colMid = new THREE.Color('#3b5a2a');
    const colSun = new THREE.Color('#547333');
    const colSandDry = new THREE.Color('#d8c49e');
    const colSandDamp = new THREE.Color('#b8a17a');
    const colSandWet = new THREE.Color('#867254');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = this.heightAt(x, z);
      pos.setY(i, y);

      const wave =
        Math.sin(x * 0.045 + z * 0.032) * 0.38 +
        Math.cos(x * 0.021 - z * 0.035 + 1.1) * 0.32;
      const t = THREE.MathUtils.clamp(0.5 + wave * 0.4 + y * 0.035, 0, 1);
      if (t < 0.5) tmp.copy(colShade).lerp(colMid, t / 0.5);
      else tmp.copy(colMid).lerp(colSun, (t - 0.5) / 0.5);

      // 南向海岸平滑过渡为暖金干沙 → 潮湿中滩 → 深色湿沙
      const e = z - 35.5 - shoreOffset(x);
      if (e > -2.5) {
        const sandMix = THREE.MathUtils.smoothstep(e, -2.5, 4.5);
        const dampMix = THREE.MathUtils.smoothstep(e, 10.5, 16.5);
        const wetMix = THREE.MathUtils.smoothstep(e, 15.5, 20.5);
        const sandCol = colSandDry.clone().lerp(colSandDamp, dampMix).lerp(colSandWet, wetMix);
        tmp.lerp(sandCol, sandMix);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    this.mat = new THREE.MeshStandardMaterial({
      map: diff,
      normalMap: nor,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughness: 0.9,
      metalness: 0.0,
      vertexColors: true,
    });

    this.mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uSnow = { value: 0 };
      shader.uniforms.uWet = { value: 0 };
      shader.uniforms.uWind = { value: 0.42 };
      this.mat.userData.shader = shader;
      shader.vertexShader =
        `varying vec3 vWorldPos;\n` +
        shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vec4 wp = modelMatrix * vec4(transformed, 1.0);
           vWorldPos = wp.xyz;`,
        );
      shader.fragmentShader =
        `uniform float uTime;
         uniform float uSnow;
         uniform float uWet;
         uniform float uWind;
         varying vec3 vWorldPos;\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float shoreE = vWorldPos.z - 35.5 - (2.6 * sin(vWorldPos.x * 0.032 + 0.4) + 1.2 * sin(vWorldPos.x * 0.075 + 1.3));
           float isBeach = smoothstep(-1.5, 4.5, shoreE);

           // 在沙滩区弱化绿色草纹贴图，还原柔和细腻的暖金海沙肌理
           vec3 pureSand = vColor.rgb * 1.18;
           diffuseColor.rgb = mix(diffuseColor.rgb, pureSand, isBeach * 0.86);

           // 草坡区域：随风速流动的大片阳光金绿草浪
           float wSpd = 1.1 + uWind * 1.6;
           float windWave = sin(uTime * wSpd - vWorldPos.x * 0.13 - vWorldPos.z * 0.10) * 0.55
                          + sin(uTime * (wSpd * 0.6) - vWorldPos.x * 0.06 + vWorldPos.z * 0.12) * 0.45;
           float crest = smoothstep(-0.05, 0.85, windWave) * (1.0 - isBeach);
           vec3 sunGold = vec3(0.58, 0.72, 0.26);
           diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, sunGold, 0.36), crest);

           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.76, uWet);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.90, 0.94), uSnow * 0.78 * (1.0 - isBeach * 0.45));

           float dist = length(vWorldPos.xz);
           float farMist = smoothstep(68.0, 195.0, dist) * (1.0 - isBeach * 0.7);
           vec3 forestMist = mix(vec3(0.36, 0.52, 0.38), vec3(0.76, 0.81, 0.87), uSnow);
           diffuseColor.rgb = mix(diffuseColor.rgb, forestMist, farMist * 0.55);`,
        );
    };

    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.receiveShadow = true;
    this.mesh.name = 'terrain';
  }

  setWeatherFX(wet: number, snow: number) {
    const sh = this.mat.userData.shader;
    if (sh) {
      sh.uniforms.uWet.value = wet;
      sh.uniforms.uSnow.value = snow;
    }
    this.mat.roughness = THREE.MathUtils.lerp(0.9, 0.38, wet);
  }

  update(elapsed: number, wind = 0.42) {
    const sh = this.mat.userData.shader;
    if (sh) {
      sh.uniforms.uTime.value = elapsed;
      sh.uniforms.uWind.value = wind;
    }
  }

  heightAt(x: number, z: number): number {
    // 1. 南侧海岸线（z > 33）：平滑向海湾倾斜，绝不被丘陵隆起遮挡！
    const e = z - 35.5 - shoreOffset(x);
    if (e > 0) {
      return coastalHeight(x, z);
    }

    // 2. 城镇与海滨游乐园核心平整区（r <= 38 且 z <= 35.5）
    const d = Math.hypot(x, z - 6);
    if (d <= 38) return 0;

    // 3. 北/东/西连绵翠绿森林山丘（靠近南海岸处平滑归零，自然衔接到沙滩）
    const southFade = THREE.MathUtils.smoothstep(z, 35.5, 10.0); // z <= 10 为 1，z >= 35.5 为 0
    const rolling =
      Math.sin(x * 0.028 + z * 0.017) * Math.cos(z * 0.032 - x * 0.013) * 2.8 +
      Math.sin(x * 0.011 - z * 0.021 + 1.3) * 4.2;
    const basinLift = THREE.MathUtils.smoothstep(d, 46, 175) * 11.5;
    const blend = THREE.MathUtils.smoothstep(d, 38, 74);
    return (rolling + basinLift) * blend * southFade;
  }

  groundAt(x: number, z: number): number {
    return this.heightAt(x, z);
  }
}

function createForestMeadowTextures(): { diff: THREE.CanvasTexture; nor: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#5e8a42';
  ctx.fillRect(0, 0, size, size);

  let s = 3099;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < 110; i++) {
    const x = rand() * size, y = rand() * size, r = 20 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(144,182,82,0.22)' : 'rgba(54,90,42,0.2)');
    g.addColorStop(1, 'rgba(94,138,66,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const palette = ['#4c7636', '#5e8b40', '#72a04a', '#8cb652', '#a4c860'];
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 18 + rand() * 34;
    const angle = -0.32 + (rand() - 0.5) * 0.22;
    ctx.strokeStyle = palette[Math.floor(rand() * palette.length)];
    ctx.globalAlpha = 0.25 + rand() * 0.3;
    ctx.lineWidth = 0.9 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(angle) * len * 0.5,
      y + Math.sin(angle) * len * 0.5 - 2.5,
      x + Math.cos(angle) * len,
      y + Math.sin(angle) * len,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const diff = new THREE.CanvasTexture(c);
  diff.colorSpace = THREE.SRGBColorSpace;
  diff.wrapS = diff.wrapT = THREE.RepeatWrapping;
  diff.repeat.set(52, 52);
  diff.anisotropy = 8;

  const nc = document.createElement('canvas');
  nc.width = nc.height = 256;
  const nctx = nc.getContext('2d')!;
  nctx.fillStyle = '#8080ff';
  nctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const x = rand() * 256, y = rand() * 256, len = 12 + rand() * 22;
    nctx.strokeStyle = rand() > 0.5 ? 'rgba(150,140,255,0.32)' : 'rgba(110,120,255,0.32)';
    nctx.lineWidth = 1.0;
    nctx.beginPath();
    nctx.moveTo(x, y);
    nctx.lineTo(x + len, y - len * 0.32);
    nctx.stroke();
  }
  const nor = new THREE.CanvasTexture(nc);
  nor.wrapS = nor.wrapT = THREE.RepeatWrapping;
  nor.repeat.set(52, 52);
  nor.anisotropy = 4;

  return { diff, nor };
}
