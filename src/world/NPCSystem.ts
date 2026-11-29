import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Terrain } from './Terrain';
import type { Collider } from '../building/HouseBuilder';

export interface NPCInfo {
  id: string;
  name: string;
  x: number;
  z: number;
  lines: string[];
  lineIdx: number;
  root: THREE.Group;
  modelWrap: THREE.Group;
  baseY: number;
  baseYaw: number;
  headBone?: THREE.Object3D;
  chestBone?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
}

interface VRMSpec {
  id: string;
  name: string;
  file: string;
  x: number;
  z: number;
  rotY: number;
  height: number;
  lines: string[];
}

/**
 * 5 位真实 3D VRM 美少男 NPC 系统（直接加载用户放入 public/assets/ 的 5 个 .vrm 模型）：
 * - 自动识别 VRM 0.0 / 1.0 正面朝向、统一身高并精准落地
 * - 自动将 T-Pose 双臂自然垂落并微曲手肘，附带呼吸胸腔微动与靠近自动转向注视
 * - 头顶浮标严格仅显示角色姓名（陆屿 / 林栖 / 沈知许 / 江逾白 / 顾清晏）
 */
export class NPCSystem {
  group = new THREE.Group();
  colliders: Collider[] = [];
  npcs: NPCInfo[] = [];
  private loader = new GLTFLoader();

  constructor(private terrain: Terrain) {}

  build() {
    const specs: VRMSpec[] = [
      {
        id: 'npc_luyu',
        name: '陆屿',
        file: 'assets/1244974519749671660.vrm',
        x: 3.6,
        z: 22.8,
        rotY: -0.55,
        height: 1.80,
        lines: [
          '陆屿：早安呀！喷泉广场重新铺了浅色石灰岩石板，阳光洒下来好舒服。',
          '陆屿：西边新开了法式高定裁缝店和胡桃木家居馆，要不要一起逛逛？',
          '陆屿：天气好的时候可以试试右上角的「彩虹雨」，天边会出现双彩虹哦。',
        ],
      },
      {
        id: 'npc_linqi',
        name: '林栖',
        file: 'assets/3930719021866106395.vrm',
        x: -19.8,
        z: 27.2,
        rotY: 0.45,
        height: 1.83,
        lines: [
          '林栖：欢迎来橡木酒馆，今晚刚冰好海盐青柠气泡饮，进来小酌一杯？',
          '林栖：外面起风或者下雨时，记得回家点亮客厅的石头壁炉暖暖身子。',
          '林栖：旁边街区新开了精品服装店，橱窗布置得很有欧式复古味。',
        ],
      },
      {
        id: 'npc_shenzhixu',
        name: '沈知许',
        file: 'assets/4554837732730479119.vrm',
        x: -2.4,
        z: 38.5,
        rotY: 0.25,
        height: 1.82,
        lines: [
          '沈知许：今天的海浪起伏真有层次，阳光照在波峰上波光粼粼的。',
          '沈知许：沙滩旁边放着冲浪板，走过去按 E 就能踏浪冲浪，也可以直接下海游泳。',
          '沈知许：等黄昏灯塔亮起旋转光束时，我帮你在木栈道拍张照片吧。',
        ],
      },
      {
        id: 'npc_jiangyubai',
        name: '江逾白',
        file: 'assets/4601116097340736203.vrm',
        x: 23.8,
        z: 26.8,
        rotY: -0.65,
        height: 1.81,
        lines: [
          '江逾白：欢迎光临海滨游乐园！走近摩天轮按 E 就能升上高空俯瞰整个欧式小镇。',
          '江逾白：傍晚亮起暖光串灯后，这里和海面连成一片特别浪漫。',
          '江逾白：要不要看看我的魔术？把右上角氛围切到「落英花瓣」试试吧。',
        ],
      },
      {
        id: 'npc_guqingyan',
        name: '顾清晏',
        file: 'assets/762500649566288497.vrm',
        x: -11.5,
        z: 22.2,
        rotY: 0.35,
        height: 1.84,
        lines: [
          '顾清晏：刚从法式裁缝店量完新大衣的尺寸，这条欧式商业街越来越热闹了。',
          '顾清晏：东边那家胡桃木家居馆的质感很棒，跟你家二楼浴室的风格特别搭。',
          '顾清晏：挑一件新衣服再去看海吧，今天的微风刚刚好。',
        ],
      },
    ];

    for (const s of specs) this.spawnVRM(s);
  }

  private spawnVRM(cfg: VRMSpec) {
    const root = new THREE.Group();
    const gy = this.terrain.groundAt(cfg.x, cfg.z);
    root.position.set(cfg.x, gy, cfg.z);
    root.rotation.y = cfg.rotY;

    const modelWrap = new THREE.Group();
    root.add(modelWrap);

    // 柔和地面接触阴影
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.85),
      new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.42 }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.025;
    root.add(shadowDisc);

    // 严格仅显示姓名标签
    const tag = makeNameOnlyTag(cfg.name);
    tag.position.set(0, cfg.height + 0.18, 0);
    root.add(tag);

    this.group.add(root);
    this.colliders.push({ cx: cfg.x, cz: cfg.z, hw: 0.34, hd: 0.34, rot: 0 });

    const info: NPCInfo = {
      id: cfg.id,
      name: cfg.name,
      x: cfg.x,
      z: cfg.z,
      lines: cfg.lines,
      lineIdx: 0,
      root,
      modelWrap,
      baseY: gy,
      baseYaw: cfg.rotY,
    };
    this.npcs.push(info);

    this.loader.load(
      cfg.file,
      (gltf) => {
        const scene = gltf.scene;
        // 识别 VRM 0.0（默认朝 -Z）与 VRM 1.0（默认朝 +Z），统一让模型正面朝向 +Z
        const ext = (gltf.parser?.json as any)?.extensions;
        const isVrm0 = Boolean(ext?.VRM && !ext?.VRMC_vrm);
        if (isVrm0) scene.rotation.y = Math.PI;

        // 归一化身高并精准落地
        scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(scene);
        const rawH = Math.max(0.5, box.max.y - box.min.y);
        const sc = cfg.height / rawH;
        scene.scale.setScalar(sc);
        scene.updateMatrixWorld(true);
        const box2 = new THREE.Box3().setFromObject(scene);
        scene.position.y -= box2.min.y;

        // 柔和阴影与骨骼自然垂臂姿态调整（彻底消除僵硬 T-Pose！）
        let leftUpper: THREE.Object3D | undefined;
        let rightUpper: THREE.Object3D | undefined;
        let leftLower: THREE.Object3D | undefined;
        let rightLower: THREE.Object3D | undefined;
        let headBone: THREE.Object3D | undefined;
        let chestBone: THREE.Object3D | undefined;

        scene.traverse((o) => {
          o.userData.npcId = cfg.id;
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
            m.frustumCulled = false;
          }
          const n = o.name.toLowerCase();
          if (!leftUpper && (n.includes('l_upperarm') || n.includes('leftupperarm') || n.includes('upperarm_l') || n.includes('upper_arm.l'))) leftUpper = o;
          if (!rightUpper && (n.includes('r_upperarm') || n.includes('rightupperarm') || n.includes('upperarm_r') || n.includes('upper_arm.r'))) rightUpper = o;
          if (!leftLower && (n.includes('l_lowerarm') || n.includes('leftlowerarm') || n.includes('lowerarm_l') || n.includes('forearm.l'))) leftLower = o;
          if (!rightLower && (n.includes('r_lowerarm') || n.includes('rightlowerarm') || n.includes('lowerarm_r') || n.includes('forearm.r'))) rightLower = o;
          if (!headBone && (n === 'head' || n.endsWith('_head') || n.includes('bip_c_head'))) headBone = o;
          if (!chestBone && (n.includes('upperchest') || n.includes('c_chest') || n === 'chest')) chestBone = o;
        });

        // 自然放松站姿：双臂自然垂落身体两侧，手肘略微放松弯曲
        const sign = isVrm0 ? 1 : -1;
        if (leftUpper) leftUpper.rotation.z = 1.18 * sign;
        if (rightUpper) rightUpper.rotation.z = -1.18 * sign;
        if (leftLower) leftLower.rotation.y = 0.14 * sign;
        if (rightLower) rightLower.rotation.y = -0.14 * sign;

        info.headBone = headBone;
        info.chestBone = chestBone;
        info.leftArm = leftUpper;
        info.rightArm = rightUpper;

        modelWrap.add(scene);
      },
      undefined,
      (err) => {
        console.warn(`[NPCSystem] 加载 ${cfg.file} 失败:`, err);
      },
    );
  }

  talkTo(idOrPos: string | { x: number; z: number }): string | null {
    let target: NPCInfo | null = null;
    if (typeof idOrPos === 'string') {
      target = this.npcs.find((n) => n.id === idOrPos) ?? null;
    } else {
      let bestD = 3.8;
      for (const n of this.npcs) {
        const d = Math.hypot(n.x - idOrPos.x, n.z - idOrPos.z);
        if (d < bestD) { bestD = d; target = n; }
      }
    }
    if (!target) return null;
    const line = target.lines[target.lineIdx % target.lines.length];
    target.lineIdx++;
    return line;
  }

  update(elapsed: number, playerPos: THREE.Vector3) {
    for (const n of this.npcs) {
      const dist = Math.hypot(playerPos.x - n.x, playerPos.z - n.z);
      // 玩家靠近时柔和转向面对玩家
      if (dist < 6.8) {
        const targetYaw = Math.atan2(playerPos.x - n.x, playerPos.z - n.z);
        let diff = targetYaw - n.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        n.root.rotation.y += diff * 0.07;
      }
      // 细腻呼吸起伏
      if (n.chestBone) {
        n.chestBone.rotation.x = Math.sin(elapsed * 2.1 + n.x) * 0.025;
      } else {
        n.modelWrap.scale.y = 1.0 + Math.sin(elapsed * 2.1 + n.x) * 0.004;
      }
      if (n.headBone) {
        n.headBone.rotation.y = Math.sin(elapsed * 0.9 + n.z) * 0.08;
      }
    }
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(18, 22, 16, 0.65)');
  g.addColorStop(0.55, 'rgba(18, 22, 16, 0.24)');
  g.addColorStop(1, 'rgba(18, 22, 16, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** 极简高级纯姓名浮标（严格仅显示角色姓名，无职业后缀） */
function makeNameOnlyTag(name: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 68;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(20, 26, 22, 0.72)';
  ctx.beginPath();
  ctx.roundRect(38, 12, 180, 44, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(235, 214, 166, 0.62)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fcf8ef';
  ctx.font = '600 24px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 35);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(0.92, 0.24, 1);
  return sp;
}
