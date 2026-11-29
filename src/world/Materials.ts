import * as THREE from 'three';

/**
 * PBR 材质库：融合扫描纹理与高精程序化材质。
 * 对标用户参考图：洁净温润奶油杏色微肌理墙面、手工釉面祖母绿方形小瓷砖、缎面胡桃木/橡木、粗编织奶油地毯、蓝白碎花陶瓷。
 */
export interface MaterialSet {
  plaster: THREE.MeshStandardMaterial;
  plasterOld: THREE.MeshStandardMaterial;
  plasterInner: THREE.MeshStandardMaterial;
  stoneBase: THREE.MeshStandardMaterial;
  roofTile: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  floorWood: THREE.MeshStandardMaterial;
  cobble: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  curtain: THREE.MeshStandardMaterial;
  fabric: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  ceramicCream: THREE.MeshStandardMaterial;
  ceramicFloral: THREE.MeshStandardMaterial;
  emeraldTile: THREE.MeshPhysicalMaterial;
}

function texLoader(base = 'assets/tex') {
  const loader = new THREE.TextureLoader();
  return {
    pbr(name: string, sizeM: number) {
      const diff = loader.load(`${base}/${name}_Diffuse.jpg`);
      const nor = loader.load(`${base}/${name}_nor_gl.jpg`);
      const rough = loader.load(`${base}/${name}_Rough.jpg`);
      diff.colorSpace = THREE.SRGBColorSpace;
      for (const t of [diff, nor, rough]) {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 16;
      }
      diff.repeat.set(1 / sizeM, 1 / sizeM);
      nor.repeat.set(1 / sizeM, 1 / sizeM);
      rough.repeat.set(1 / sizeM, 1 / sizeM);
      return { diff, nor, rough };
    },
    single(name: string, srgb = true, repeat: [number, number] = [1, 1]) {
      const t = loader.load(`${base}/${name}.jpg`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(...repeat);
      t.anisotropy = 16;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    },
  };
}

let cached: MaterialSet | null = null;
const fabricCache = new Map<string, THREE.MeshStandardMaterial>();
const botanicalCache = new Map<string, THREE.MeshStandardMaterial>();

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 洁净丝绒奶油微灰泥纹理（彻底去除旧贴图发绿发脏的水泥污渍，呈现参考图温润奶油杏色墙面） */
function createCleanPlasterTex(baseHex: string, warmHex: string, seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // 柔和手工抹灰光影云斑
  for (let i = 0; i < 65; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 45 + rand() * 90;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? warmHex : 'rgba(255,250,240,0.08)');
    g.addColorStop(1, 'rgba(255,250,240,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 极细腻矿物微粒
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,252,244,0.07)' : 'rgba(135,112,86,0.045)';
    ctx.fillRect(rand() * 512, rand() * 512, 1.5 + rand() * 2, 1.5);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  return t;
}

/** 浅色自然白橡木哑光宽板地板（干净柔润原木色 + 细腻木纹 + 微哑光接缝） */
function createLightOakFloorTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const size = 1024;
  const rows = 8;
  const plankH = size / rows;

  const dc = document.createElement('canvas');
  dc.width = dc.height = size;
  const dctx = dc.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = bc.height = size;
  const bctx = bc.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = rc.height = size;
  const rctx = rc.getContext('2d')!;

  dctx.fillStyle = '#ddd0bc';
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#b8b8b8';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, size, size);

  const rand = seededRand(5150);
  const tones = ['#e4d6c0', '#dfd0b8', '#d9c8ae', '#e7dac6', '#d5c3a7', '#e0d2ba'];

  for (let r = 0; r < rows; r++) {
    const y0 = r * plankH;
    // 每行错缝拼接 2~3 块宽木板
    const split1 = Math.floor((0.28 + ((r * 0.37) % 0.55)) * size);
    const splits = [0, split1, size];
    for (let s = 0; s < splits.length - 1; s++) {
      const x0 = splits[s];
      const w = splits[s + 1] - x0;
      const base = tones[Math.floor(rand() * tones.length)];
      const grad = dctx.createLinearGradient(x0, y0, x0 + w, y0 + plankH);
      grad.addColorStop(0, base);
      grad.addColorStop(0.5, tones[Math.floor(rand() * tones.length)]);
      grad.addColorStop(1, base);
      dctx.fillStyle = grad;
      dctx.fillRect(x0 + 1, y0 + 1, w - 2, plankH - 2);

      // 柔和顺丝原木纹（极细腻，不杂乱）
      for (let g = 0; g < 26; g++) {
        const gy = y0 + 4 + rand() * (plankH - 8);
        dctx.strokeStyle = rand() > 0.4 ? 'rgba(145,118,86,0.085)' : 'rgba(255,250,240,0.11)';
        dctx.lineWidth = 0.8 + rand() * 1.8;
        dctx.beginPath();
        dctx.moveTo(x0 + 2, gy);
        const midY = gy + (rand() - 0.5) * 6;
        dctx.quadraticCurveTo(x0 + w * 0.5, midY, x0 + w - 2, gy + (rand() - 0.5) * 4);
        dctx.stroke();

        bctx.strokeStyle = 'rgba(128,128,128,0.14)';
        bctx.lineWidth = 1;
        bctx.beginPath();
        bctx.moveTo(x0 + 2, gy);
        bctx.quadraticCurveTo(x0 + w * 0.5, midY, x0 + w - 2, gy);
        bctx.stroke();
      }

      // 偶尔极淡的自然小木节
      if (rand() < 0.25 && w > 180) {
        const kx = x0 + 50 + rand() * (w - 100);
        const ky = y0 + 26 + rand() * (plankH - 52);
        dctx.fillStyle = 'rgba(138,110,78,0.14)';
        dctx.beginPath();
        dctx.ellipse(kx, ky, 9 + rand() * 6, 4 + rand() * 3, 0, 0, Math.PI * 2);
        dctx.fill();
      }

      // 细腻浅木缝
      dctx.strokeStyle = 'rgba(122,98,72,0.28)';
      dctx.lineWidth = 2;
      dctx.strokeRect(x0 + 1, y0 + 1, w - 2, plankH - 2);

      bctx.strokeStyle = '#383838';
      bctx.lineWidth = 3;
      bctx.strokeRect(x0 + 1, y0 + 1, w - 2, plankH - 2);

      rctx.fillStyle = rand() > 0.5 ? '#b6b6b6' : '#c2c2c2';
      rctx.fillRect(x0 + 2, y0 + 2, w - 4, plankH - 4);
    }
  }

  const map = new THREE.CanvasTexture(dc);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bc);
  const rough = new THREE.CanvasTexture(rc);
  for (const t of [map, bump, rough]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.15, 1.15);
    t.anisotropy = 16;
  }
  return { map, bump, rough };
}

/** 高级定制哑光实木纹理（彻底告别发红脏旧木板：提供法式浅暖橡木与沉稳烟熏胡桃木两套） */
function createRefinedWoodTextures(palette: string[], grainRgba: string, seed: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const dc = document.createElement('canvas');
  dc.width = dc.height = size;
  const dctx = dc.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = bc.height = size;
  const bctx = bc.getContext('2d')!;
  const rand = seededRand(seed);

  dctx.fillStyle = palette[0];
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);

  const strips = 6;
  const sh = size / strips;
  for (let i = 0; i < strips; i++) {
    const y0 = i * sh;
    const grad = dctx.createLinearGradient(0, y0, size, y0 + sh);
    grad.addColorStop(0, palette[i % palette.length]);
    grad.addColorStop(0.5, palette[(i + 1) % palette.length]);
    grad.addColorStop(1, palette[(i + 2) % palette.length]);
    dctx.fillStyle = grad;
    dctx.fillRect(0, y0, size, sh);

    for (let g = 0; g < 36; g++) {
      const gy = y0 + 2 + rand() * (sh - 4);
      dctx.strokeStyle = rand() > 0.35 ? grainRgba : 'rgba(255,250,240,0.08)';
      dctx.lineWidth = 0.7 + rand() * 1.4;
      dctx.beginPath();
      dctx.moveTo(0, gy);
      dctx.bezierCurveTo(size * 0.33, gy + (rand() - 0.5) * 4, size * 0.66, gy + (rand() - 0.5) * 4, size, gy);
      dctx.stroke();

      bctx.strokeStyle = 'rgba(115,115,115,0.22)';
      bctx.lineWidth = 1;
      bctx.beginPath(); bctx.moveTo(0, gy); bctx.lineTo(size, gy); bctx.stroke();
    }
    dctx.strokeStyle = 'rgba(65,50,36,0.16)';
    dctx.lineWidth = 1.2;
    dctx.beginPath(); dctx.moveTo(0, y0); dctx.lineTo(size, y0); dctx.stroke();
  }

  const map = new THREE.CanvasTexture(dc);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bc);
  for (const t of [map, bump]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 16;
  }
  return { map, bump };
}

/** 真实干净、自然不陈旧的暖灰米色天然石灰岩石板铺装纹理（对标参考图二庭院石板） */
function createCleanNaturalStoneTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const size = 1024;
  const dc = document.createElement('canvas');
  dc.width = dc.height = size;
  const dctx = dc.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = bc.height = size;
  const bctx = bc.getContext('2d')!;
  const rc = document.createElement('canvas');
  rc.width = rc.height = size;
  const rctx = rc.getContext('2d')!;
  const rand = seededRand(7722);

  dctx.fillStyle = '#8b8a78';
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#262626';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dcdcdc';
  rctx.fillRect(0, 0, size, size);

  const stoneTones = ['#d8d1c2', '#cec6b6', '#e0dacd', '#c7bfb0', '#d3cbb9', '#dcd5c6'];
  const rows = 6;
  const rowH = size / rows;

  for (let r = 0; r < rows; r++) {
    let cx = (r % 2) * -65;
    while (cx < size) {
      const sw = 135 + rand() * 115;
      const sh = rowH - 14;
      const x0 = cx + 7;
      const y0 = r * rowH + 7;
      const tone = stoneTones[Math.floor(rand() * stoneTones.length)];

      const drawPoly = (ctx: CanvasRenderingContext2D, inset = 0) => {
        const rad = 16;
        const x = x0 + inset, y = y0 + inset, w = sw - 14 - inset * 2, h = sh - inset * 2;
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.lineTo(x + w - rad, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
        ctx.lineTo(x + w, y + h - rad);
        ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
        ctx.lineTo(x + rad, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
        ctx.lineTo(x, y + rad);
        ctx.quadraticCurveTo(x, y, x + rad, y);
        ctx.closePath();
      };

      drawPoly(dctx);
      const grad = dctx.createLinearGradient(x0, y0, x0 + sw, y0 + sh);
      grad.addColorStop(0, tone);
      grad.addColorStop(1, stoneTones[Math.floor(rand() * stoneTones.length)]);
      dctx.fillStyle = grad;
      dctx.fill();

      dctx.save();
      drawPoly(dctx, 2);
      dctx.clip();
      for (let k = 0; k < 48; k++) {
        dctx.fillStyle = rand() > 0.5 ? 'rgba(255,252,245,0.14)' : 'rgba(110,102,90,0.09)';
        dctx.fillRect(x0 + rand() * sw, y0 + rand() * sh, 2 + rand() * 8, 2 + rand() * 5);
      }
      dctx.restore();

      drawPoly(bctx);
      bctx.fillStyle = '#dcdcdc';
      bctx.fill();
      drawPoly(bctx, 4);
      bctx.strokeStyle = '#a8a8a8';
      bctx.lineWidth = 4;
      bctx.stroke();

      drawPoly(rctx);
      rctx.fillStyle = rand() > 0.5 ? '#c4c4c4' : '#d2d2d2';
      rctx.fill();

      cx += sw;
    }
  }

  for (let i = 0; i < 420; i++) {
    const rx = rand() * size;
    const ry = Math.round(rand() * rows) * rowH + (rand() - 0.5) * 10;
    dctx.fillStyle = rand() > 0.5 ? 'rgba(94,132,68,0.42)' : 'rgba(118,154,82,0.35)';
    dctx.fillRect(rx, ry, 2 + rand() * 4, 2 + rand() * 3);
  }

  const map = new THREE.CanvasTexture(dc);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bc);
  const rough = new THREE.CanvasTexture(rc);
  for (const t of [map, bump, rough]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(0.45, 0.45);
    t.anisotropy = 16;
  }
  return { map, bump, rough };
}

/** 手工釉面祖母绿方形小瓷砖（对标参考图四、五标志性亮面绿砖 + 洁白填缝 + 微釉面色差） */
function createEmeraldTileTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const size = 512;
  const cols = 8;
  const step = size / cols;
  const grout = 4;

  const dc = document.createElement('canvas');
  dc.width = dc.height = size;
  const dctx = dc.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = bc.height = size;
  const bctx = bc.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = rc.height = size;
  const rctx = rc.getContext('2d')!;

  // 干净暖白砖缝
  dctx.fillStyle = '#e7e3d6';
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d8d8d8'; // 砖缝哑光
  rctx.fillRect(0, 0, size, size);

  const rand = seededRand(8899);
  const greens = ['#2b7b55', '#348960', '#256f4c', '#3c9468', '#2f825a', '#429a6f'];

  for (let r = 0; r < cols; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * step + grout / 2;
      const y = r * step + grout / 2;
      const w = step - grout;
      const h = step - grout;

      const base = greens[Math.floor(rand() * greens.length)];
      const grad = dctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, base);
      grad.addColorStop(0.55, greens[Math.floor(rand() * greens.length)]);
      grad.addColorStop(1, base);
      dctx.fillStyle = grad;
      dctx.fillRect(x, y, w, h);

      // 手工釉面微亮边缘
      dctx.strokeStyle = 'rgba(210,245,220,0.18)';
      dctx.lineWidth = 1.6;
      dctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      // 凹凸砖面略微鼓起
      const bg = bctx.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, w * 0.72);
      bg.addColorStop(0, '#f2f2f2');
      bg.addColorStop(1, '#bcbcbc');
      bctx.fillStyle = bg;
      bctx.fillRect(x, y, w, h);

      // 砖面极低粗糙度（亮面陶瓷反光）
      rctx.fillStyle = '#262626';
      rctx.fillRect(x, y, w, h);
    }
  }

  const map = new THREE.CanvasTexture(dc);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bc);
  const rough = new THREE.CanvasTexture(rc);
  for (const t of [map, bump, rough]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.2, 1.5);
    t.anisotropy = 16;
  }
  return { map, bump, rough };
}

/** 程序化织物纹理（亚麻经纬、粗针织、黄麻/粗绳编织、法式碎花、蕾丝边） */
function weaveCanvas(
  base: string,
  opts: {
    stripes?: string;
    border?: string;
    pattern?: 'linen' | 'knit' | 'jute' | 'floral' | 'lace';
    accent?: string;
  } = {},
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(base.length * 997 + (opts.pattern?.length ?? 1) * 131);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  const pat = opts.pattern ?? 'linen';

  if (pat === 'jute') {
    // 粗编织燕麦奶油地毯纹理（融合卧室图与参考图八粗编织立体质感）
    for (let y = 0; y < 512; y += 12) {
      for (let x = 0; x < 512; x += 24) {
        const shift = ((y / 12) % 2) * 12;
        const shade = (rand() - 0.5) * 24;
        ctx.fillStyle = shade > 0 ? `rgba(255,248,232,${0.12 + rand() * 0.1})` : `rgba(82,60,34,${0.14 + rand() * 0.1})`;
        ctx.fillRect((x + shift) % 512, y, 20, 9);
        ctx.strokeStyle = 'rgba(85,62,36,0.25)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect((x + shift) % 512, y, 20, 9);
      }
    }
  } else if (pat === 'knit') {
    ctx.strokeStyle = 'rgba(75,55,35,0.22)';
    ctx.lineWidth = 2.4;
    for (let y = 0; y < 512; y += 14) {
      for (let x = 0; x < 512; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 2);
        ctx.lineTo(x + 8, y + 12);
        ctx.lineTo(x + 14, y + 2);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(255,250,240,0.24)';
    ctx.lineWidth = 1.4;
    for (let y = 0; y < 512; y += 14) {
      for (let x = 0; x < 512; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 2);
        ctx.lineTo(x + 8, y + 9);
        ctx.stroke();
      }
    }
  } else {
    ctx.globalAlpha = 0.055;
    ctx.strokeStyle = '#3b2d1f';
    for (let i = 0; i < 512; i += 4) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    ctx.globalAlpha = 0.05;
    ctx.strokeStyle = '#ffffff';
    for (let i = 2; i < 512; i += 4) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    }
    for (let i = 0; i < 1600; i++) {
      ctx.globalAlpha = 0.025 + rand() * 0.04;
      ctx.fillStyle = rand() > 0.5 ? '#2c2116' : '#fffdf8';
      ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 5, 1.2);
    }
    ctx.globalAlpha = 1;
  }

  if (pat === 'floral') {
    const petalColor = opts.accent ?? '#c47d7d';
    for (let y = 24; y < 512; y += 56) {
      for (let x = 24; x < 512; x += 56) {
        const ox = x + ((y / 56) % 2) * 28 + (rand() - 0.5) * 10;
        const oy = y + (rand() - 0.5) * 10;
        ctx.fillStyle = '#7c8f68';
        ctx.beginPath(); ctx.ellipse(ox - 7, oy + 6, 5, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(ox + 7, oy + 5, 5, 2.5, 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = petalColor;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(ox + Math.cos(a) * 4.2, oy + Math.sin(a) * 4.2, 3.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#e8cf86';
        ctx.beginPath(); ctx.arc(ox, oy, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  if (pat === 'lace') {
    ctx.strokeStyle = 'rgba(255,252,244,0.88)';
    ctx.lineWidth = 2;
    for (let x = 0; x < 512; x += 24) {
      ctx.beginPath();
      ctx.arc(x + 12, 476, 11, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 12, 464, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (opts.stripes) {
    ctx.fillStyle = opts.stripes;
    ctx.globalAlpha = 0.72;
    for (let y = 0; y < 512; y += 44) {
      ctx.fillRect(0, y, 512, 8);
      ctx.fillRect(0, y + 12, 512, 3);
    }
    ctx.globalAlpha = 1;
  }

  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 24;
    ctx.strokeRect(16, 16, 480, 480);
    ctx.lineWidth = 6;
    ctx.strokeRect(48, 48, 416, 416);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** 蓝白乡村碎花陶瓷纹理 */
function createFloralCeramicTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#efe9dc';
  ctx.fillRect(0, 0, 512, 512);

  const rand = seededRand(404);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = `rgba(120,105,88,${0.03 + rand() * 0.04})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  ctx.fillStyle = '#475c7a';
  ctx.fillRect(0, 26, 512, 6);
  ctx.fillRect(0, 476, 512, 8);

  for (let i = 0; i < 4; i++) {
    const cx = 64 + i * 128;
    const cy = 256;
    ctx.strokeStyle = '#3e5372';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 75);
    ctx.quadraticCurveTo(cx - 12, cy + 10, cx, cy - 68);
    ctx.stroke();
    ctx.fillStyle = '#4a6080';
    for (const [dx, dy, ang] of [[-18, 28, -0.6], [18, 16, 0.6], [-20, -14, -0.5], [20, -24, 0.5]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + dy, 16, 7, ang, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 14, cy - 68 + Math.sin(a) * 14, 9, 5, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** 复古植物标本与暖金林地油画挂画 */
export function getBotanicalArt(key: string, style: 'herb' | 'flower' | 'landscape' = 'herb'): THREE.MeshStandardMaterial {
  const hit = botanicalCache.get(key);
  if (hit) return hit;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 340;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 340);
  grad.addColorStop(0, '#f5eedc');
  grad.addColorStop(1, '#e8dcc2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 340);

  ctx.strokeStyle = 'rgba(130,110,82,0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 224, 308);

  if (style === 'landscape') {
    // 莫奈风金树林地油画（参考图四墙面绿色林地挂画）
    const sky = ctx.createLinearGradient(22, 22, 22, 195);
    sky.addColorStop(0, '#dce8c6');
    sky.addColorStop(1, '#f4e6a8');
    ctx.fillStyle = sky;
    ctx.fillRect(22, 22, 212, 296);
    const rand = seededRand(key.length * 73);
    const tones = ['#5a8240', '#7ca44c', '#b4c852', '#e4d464', '#3f6230', '#96b858'];
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.ellipse(26 + rand() * 204, 34 + rand() * 270, 5 + rand() * 14, 3 + rand() * 8, rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.strokeStyle = '#5a6d48';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128, 288);
    ctx.quadraticCurveTo(120, 195, 132, 72);
    ctx.stroke();

    const leaves = [
      [125, 235, -34, -14, -0.5], [127, 212, 34, -18, 0.5],
      [124, 175, -38, -12, -0.4], [128, 150, 36, -16, 0.45],
      [129, 118, -28, -14, -0.5], [131, 102, 26, -12, 0.5],
    ];
    ctx.fillStyle = '#6c8256';
    for (const [sx, sy, dx, dy, rot] of leaves) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + dx * 0.7, sy + dy * 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(sx + dx, sy + dy, 18, 7, rot, 0, Math.PI * 2);
      ctx.fill();
    }

    const blossomColor = style === 'flower' ? '#cf8c90' : '#85789e';
    ctx.fillStyle = blossomColor;
    for (const [bx, by, r] of [[132, 66, 12], [116, 80, 9], [146, 82, 9], [128, 96, 8]]) {
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(bx + Math.cos(a) * r * 0.65, by + Math.sin(a) * r * 0.65, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ebd48c';
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = blossomColor;
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82 });
  botanicalCache.set(key, mat);
  return mat;
}

export function getFabric(
  key: string,
  base: string,
  opts: {
    stripes?: string;
    border?: string;
    rough?: number;
    pattern?: 'linen' | 'knit' | 'jute' | 'floral' | 'lace';
    accent?: string;
    repeat?: [number, number];
  } = {},
): THREE.MeshStandardMaterial {
  const cachedFab = fabricCache.get(key);
  if (cachedFab) return cachedFab;
  const map = weaveCanvas(base, opts);
  const bump = weaveCanvas('#808080', { pattern: opts.pattern });
  if (opts.repeat) {
    map.repeat.set(...opts.repeat);
    bump.repeat.set(...opts.repeat);
  }
  const m = new THREE.MeshStandardMaterial({
    map,
    bumpMap: bump,
    bumpScale: opts.pattern === 'knit' || opts.pattern === 'jute' ? 0.022 : 0.009,
    roughness: opts.rough ?? 0.92,
  });
  fabricCache.set(key, m);
  return m;
}

export function getMaterials(): MaterialSet {
  if (cached) return cached;
  const T = texLoader();

  const mk = (name: string, sizeM: number, color = 0xffffff, roughScale = 1, normalStr = 0.65) => {
    const p = T.pbr(name, sizeM);
    const m = new THREE.MeshStandardMaterial({
      map: p.diff,
      normalMap: p.nor,
      roughnessMap: p.rough,
      roughness: roughScale,
      color,
    });
    m.normalScale.set(normalStr, normalStr);
    return m;
  };

  // 洁净丝绒奶油微灰泥墙面（告别旧灰绿水泥污渍，贴近参考图四/八温暖丝滑墙面）
  const plasterNor = T.single('plaster007_NormalGL', false, [1, 1]);
  const mkCleanPlaster = (baseHex: string, warmRgba: string, normalStr: number, seed: number) =>
    new THREE.MeshStandardMaterial({
      map: createCleanPlasterTex(baseHex, warmRgba, seed),
      normalMap: plasterNor,
      normalScale: new THREE.Vector2(normalStr, normalStr),
      roughness: 0.88,
      metalness: 0.0,
    });

  const plaster = mkCleanPlaster('#eee4d2', 'rgba(210,180,142,0.14)', 0.24, 101);
  const plasterOld = mkCleanPlaster('#e4d5bc', 'rgba(196,162,122,0.18)', 0.28, 202);
  const plasterInner = mkCleanPlaster('#ece5d8', 'rgba(220,194,158,0.10)', 0.12, 303);

  const curtainMap = weaveCanvas('#fdf9f0', { pattern: 'linen' });
  curtainMap.repeat.set(3, 4);

  const tileTex = createEmeraldTileTextures();

  cached = {
    plaster,
    plasterOld,
    plasterInner,
    stoneBase: (() => {
      const m = mk('old_stone_wall_02', 1.45, 0xffffff, 0.92, 0.82);
      m.color.setRGB(1.06, 1.0, 0.92);
      return m;
    })(),
    roofTile: (() => {
      const m = mk('clay_roof_tiles', 1.25, 0xffffff, 0.88, 0.88);
      m.color.setRGB(0.76, 0.54, 0.42);
      return m;
    })(),
    // 对标用户最后一张参考图：温润丝滑的缎面胡桃木/柚木质感（细腻直纹 + 柔和微光泽）
    wood: (() => {
      const w = createRefinedWoodTextures(['#a6724c', '#986540', '#b07b54', '#8f5d3a'], 'rgba(62,36,18,0.18)', 6101);
      return new THREE.MeshStandardMaterial({
        map: w.map,
        bumpMap: w.bump,
        bumpScale: 0.005,
        roughness: 0.38,
        metalness: 0.04,
      });
    })(),
    // 沉稳建筑深烟熏胡桃木（精致低饱和咖棕 + 细腻缎面反光）
    woodDark: (() => {
      const wd = createRefinedWoodTextures(['#583f2e', '#4e3728', '#624836', '#463123'], 'rgba(28,18,12,0.22)', 6202);
      return new THREE.MeshStandardMaterial({
        map: wd.map,
        bumpMap: wd.bump,
        bumpScale: 0.006,
        roughness: 0.42,
        metalness: 0.05,
      });
    })(),
    // 温润质感自然橡木宽板地板（沉稳不发白，与室内光影自然融合）
    floorWood: (() => {
      const oak = createLightOakFloorTextures();
      return new THREE.MeshStandardMaterial({
        map: oak.map,
        bumpMap: oak.bump,
        bumpScale: 0.008,
        roughnessMap: oak.rough,
        roughness: 0.52,
        metalness: 0.02,
        color: new THREE.Color(0xdcc9ae),
      });
    })(),
    // 洁净明亮的欧式浅暖米白石灰岩石板铺装（彻底解决石头路发黑问题）
    cobble: (() => {
      const stone = createCleanNaturalStoneTextures();
      return new THREE.MeshStandardMaterial({
        map: stone.map,
        bumpMap: stone.bump,
        bumpScale: 0.014,
        roughnessMap: stone.rough,
        roughness: 0.78,
        metalness: 0.0,
        color: new THREE.Color(0xf6f0e4),
      });
    })(),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xeef6f2,
      transparent: true,
      opacity: 0.18,
      roughness: 0.04,
      metalness: 0.05,
      reflectivity: 0.75,
      side: THREE.DoubleSide,
    }),
    curtain: new THREE.MeshStandardMaterial({
      map: curtainMap,
      bumpMap: curtainMap,
      bumpScale: 0.008,
      color: 0xfffaf0,
      emissive: new THREE.Color(0xffe5b8),
      emissiveIntensity: 0.18,
      roughness: 0.94,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    }),
    fabric: new THREE.MeshStandardMaterial({ color: 0xd9ceb8, roughness: 0.94 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc8a05a, roughness: 0.26, metalness: 0.86 }),
    wroughtIron: new THREE.MeshStandardMaterial({ color: 0x262522, roughness: 0.52, metalness: 0.76 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0xba704e, roughness: 0.86 }),
    ceramicCream: new THREE.MeshStandardMaterial({ color: 0xf6f1e6, roughness: 0.2, metalness: 0.02 }),
    ceramicFloral: new THREE.MeshStandardMaterial({
      map: createFloralCeramicTex(),
      roughness: 0.2,
      metalness: 0.02,
    }),
    // 亮面手工祖母绿小方砖（参考图四、五标志性清透釉面绿砖）
    emeraldTile: new THREE.MeshPhysicalMaterial({
      map: tileTex.map,
      bumpMap: tileTex.bump,
      bumpScale: 0.015,
      roughnessMap: tileTex.rough,
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
    }),
  };
  return cached;
}
