import * as THREE from 'three';

const SIZE = 560;
const SEG = 128;

/** 海岸线自然微弯偏移（Terrain 与 Beach GLSL 着色器严格共享同一公式，确保零穿模） */
export function shoreOffset(x: number): number {
  return 2.6 * Math.sin(x * 0.032 + 0.4) + 1.2 * Math.sin(x * 0.075 + 1.3);
}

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
 * 鲜活翠绿实拍草地 PBR 地形 + 立体重庆山城多级台地起伏：
 * 1. 彻底替换枯黄落叶贴图，改用鲜嫩实拍青草 PBR 贴图（grass3_diff + grass3_nor），
 *    呈现深荫翡翠绿 → 阳光嫩橄榄绿的丰盈生机草坡，绝不枯萎发黄。
 * 2. 强化重庆山城立体落差：中层半山台地（+5.2m）→ 上层山脊观海台（+11.2m）→ 远景层叠山脉与海岸悬崖（最高 48m）。
 */
export class Terrain {
  mesh: THREE.Mesh;
  private mat: THREE.MeshStandardMaterial;

  constructor(textureBase: string) {
    const loader = new THREE.TextureLoader();
    const loadTex = (file: string, srgb = false) => {
      const t = loader.load(`${textureBase}/${file}`);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(62, 62);
      t.anisotropy = 8;
      return t;
    };

    const grassDiff = loadTex('lush_lawn_diff.jpg', true);
    const grassNor = loadTex('lush_lawn_nor.jpg', false);

    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, this.heightAt(x, z));
    }
    geo.computeVertexNormals();

    const norm = geo.attributes.normal;
    const colors = new Float32Array(pos.count * 3);
    const colGrassDeep = new THREE.Color('#86b05c');
    const colGrassSun = new THREE.Color('#b8d67a');
    const colCliff = new THREE.Color('#7f7c73');
    const colSandDry = new THREE.Color('#dcc8a4');
    const colSandDamp = new THREE.Color('#b8a27c');
    const colSandWet = new THREE.Color('#867254');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ny = norm.getY(i);
      const slope = 1.0 - THREE.MathUtils.clamp(ny, 0, 1);

      const wave =
        Math.sin(x * 0.036 + z * 0.028) * 0.45 +
        Math.cos(x * 0.019 - z * 0.031 + 1.1) * 0.35;
      const t = THREE.MathUtils.clamp(0.52 + wave * 0.40 + y * 0.012, 0, 1);
      tmp.copy(colGrassDeep).lerp(colGrassSun, t);

      const cliffMix = THREE.MathUtils.smoothstep(slope, 0.14, 0.34);
      tmp.lerp(colCliff, cliffMix);

      const e = z - 35.5 - shoreOffset(x);
      if (e > -2.5 && y < 1.2) {
        const sandMix = THREE.MathUtils.smoothstep(e, -2.5, 4.5) * THREE.MathUtils.smoothstep(1.2, 0.2, y);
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

    this.mat = new THREE.MeshStandardMaterial({
      map: grassDiff,
      normalMap: grassNor,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.18,
      vertexColors: true,
    });

    this.mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uSnow = { value: 0 };
      shader.uniforms.uWet = { value: 0 };
      shader.uniforms.uWind = { value: 0.42 };
      this.mat.userData.shader = shader;
      shader.vertexShader =
        `varying vec3 vWorldPos;
         varying vec3 vWorldNorm;\n` +
        shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vec4 wp = modelMatrix * vec4(transformed, 1.0);
           vWorldPos = wp.xyz;
           vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`,
        );
      shader.fragmentShader =
        `uniform float uTime;
         uniform float uSnow;
         uniform float uWet;
         uniform float uWind;
         varying vec3 vWorldPos;
         varying vec3 vWorldNorm;\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float shoreE = vWorldPos.z - 35.5 - (2.6 * sin(vWorldPos.x * 0.032 + 0.4) + 1.2 * sin(vWorldPos.x * 0.075 + 1.3));
           float isBeach = smoothstep(-1.5, 4.5, shoreE) * smoothstep(1.2, 0.2, vWorldPos.y);
           float slope = 1.0 - clamp(vWorldNorm.y, 0.0, 1.0);
           float cliffMask = smoothstep(0.16, 0.36, slope);

           // 提亮鲜嫩春草绿意（消除枯黄发灰）
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 1.18, 0.78), 1.0 - isBeach);

           float macro = sin(vWorldPos.x * 0.045 + vWorldPos.z * 0.038) * cos(vWorldPos.x * 0.023 - vWorldPos.z * 0.041);
           diffuseColor.rgb *= (0.95 + macro * 0.13);

           // 陡坡石灰岩层理
           float strata = sin(vWorldPos.y * 2.1 + vWorldPos.x * 0.08) * 0.5 + 0.5;
           vec3 cliffCol = mix(vec3(0.38, 0.37, 0.34), vec3(0.60, 0.57, 0.52), strata);
           diffuseColor.rgb = mix(diffuseColor.rgb, cliffCol, cliffMask * 0.88);

           // 沙滩区细腻暖金海沙
           vec3 pureSand = vColor.rgb * 1.12;
           diffuseColor.rgb = mix(diffuseColor.rgb, pureSand, isBeach * 0.90);

           // 阳光微风草浪光泽
           float wSpd = 1.1 + uWind * 1.4;
           float windWave = sin(uTime * wSpd - vWorldPos.x * 0.12 - vWorldPos.z * 0.09);
           float crest = smoothstep(0.08, 0.90, windWave) * (1.0 - isBeach) * (1.0 - cliffMask);
           diffuseColor.rgb *= mix(vec3(1.0), vec3(1.12, 1.15, 0.95), crest * 0.38);

           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.76, uWet);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.90, 0.94), uSnow * 0.78 * (1.0 - isBeach * 0.45));

           float dist = length(vWorldPos.xz);
           float farMist = smoothstep(88.0, 250.0, dist) * (1.0 - isBeach * 0.65);
           vec3 mountainHaze = mix(vec3(0.46, 0.60, 0.66), vec3(0.76, 0.82, 0.88), uSnow);
           diffuseColor.rgb = mix(diffuseColor.rgb, mountainHaze, farMist * 0.55);`,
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
    this.mat.roughness = THREE.MathUtils.lerp(0.90, 0.40, wet);
  }

  update(elapsed: number, wind = 0.42) {
    const sh = this.mat.userData.shader;
    if (sh) {
      sh.uniforms.uTime.value = elapsed;
      sh.uniforms.uWind.value = wind;
    }
  }

  heightAt(x: number, z: number): number {
    const headlandMask = THREE.MathUtils.smoothstep(Math.abs(x), 56, 94) * THREE.MathUtils.smoothstep(z, 92, 34);
    const headlandRidge =
      (Math.sin(x * 0.045 + z * 0.03) * 0.5 + 0.5) * 10.5 +
      (Math.cos(z * 0.052 - x * 0.025) * 0.5 + 0.5) * 9.5 + 5.0;
    const headlandH = headlandMask * headlandRidge;

    const e = z - 35.5 - shoreOffset(x);
    if (e > 0) {
      const ch = coastalHeight(x, z);
      return headlandH > 0.2 ? Math.max(ch, headlandH - e * 0.14) : ch;
    }

    const inCoreLower = Math.abs(x) <= 44 && z >= -10.5 && z <= 35.5;
    if (inCoreLower) return 0;

    // 更显著的重庆山城多级阶梯抬升（半山 +5.2m → 山顶 +11.2m）
    const northTier1 = THREE.MathUtils.smoothstep(-z, 10.5, 22.0) * 5.2;
    const northTier2 = THREE.MathUtils.smoothstep(-z, 29.0, 43.0) * 6.0;
    const flankLift =
      THREE.MathUtils.smoothstep(Math.abs(x), 44, 66) *
      THREE.MathUtils.smoothstep(z, 32, -8) *
      6.5;

    const farDist = Math.hypot(x * 0.85, Math.min(0, z + 18));
    const farMountainMask = THREE.MathUtils.smoothstep(farDist, 52, 150) * THREE.MathUtils.smoothstep(z, 26, -24);
    const ridge1 = Math.abs(Math.sin(x * 0.019 + z * 0.014 + 0.6)) * 25.0;
    const ridge2 = Math.abs(Math.cos(x * 0.034 - z * 0.026 + 1.9)) * 14.0;
    const ridge3 = Math.sin(x * 0.068 + z * 0.055) * 3.5;
    const farMountains = (ridge1 + ridge2 + ridge3 + 9.0) * farMountainMask;

    const micro =
      (Math.sin(x * 0.042 + z * 0.031) * 0.65 + Math.cos(x * 0.025 - z * 0.048) * 0.55) *
      THREE.MathUtils.smoothstep(-z, 10, 26);

    const southFade = THREE.MathUtils.smoothstep(z, 35.5, 16.0);
    return Math.max(headlandH, (northTier1 + northTier2 + flankLift + farMountains + micro) * southFade);
  }

  groundAt(x: number, z: number): number {
    return this.heightAt(x, z);
  }
}
