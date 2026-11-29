import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Terrain } from './Terrain';
import type { Collider } from '../building/HouseBuilder';

export interface NPCInfo {
  id: string;
  name: string;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  waypoints: Array<[number, number]>;
  wpIdx: number;
  waitTimer: number;
  walkPhase: number;
  speed: number;
  isVrm0: boolean;
  greetCooldown: number;
  waveTimer: number;
  lines: string[];
  lineIdx: number;
  root: THREE.Group;
  modelWrap: THREE.Group;
  collider: Collider;
  hipsBone?: THREE.Object3D;
  spineBone?: THREE.Object3D;
  chestBone?: THREE.Object3D;
  neckBone?: THREE.Object3D;
  headBone?: THREE.Object3D;
  leftShoulder?: THREE.Object3D;
  rightShoulder?: THREE.Object3D;
  leftUpperArm?: THREE.Object3D;
  rightUpperArm?: THREE.Object3D;
  leftLowerArm?: THREE.Object3D;
  rightLowerArm?: THREE.Object3D;
  leftUpperLeg?: THREE.Object3D;
  rightUpperLeg?: THREE.Object3D;
  leftLowerLeg?: THREE.Object3D;
  rightLowerLeg?: THREE.Object3D;
}

interface VRMSpec {
  id: string;
  name: string;
  file: string;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  waypoints: Array<[number, number]>;
  rotY: number;
  height: number;
  lines: string[];
}

/**
 * 6 位真实 3D VRM 伙伴系统（彻底告别僵硬木偶站姿！）：
 * - 全身多关节自然骨骼动画：髋部重心微晃、脊柱反扭、肩肘自然放松摆臂、大小腿真实屈膝迈步、细腻呼吸与自然眨眼/转头注视
 * - 白天沿欧式小镇街区自然散步与停驻看景，靠近玩家时主动停步挥手打招呼；夜晚自动步行返回各自精装邻居家休息
 */
export class NPCSystem {
  group = new THREE.Group();
  colliders: Collider[] = [];
  npcs: NPCInfo[] = [];
  onAmbientGreet?: (text: string) => void;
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
        homeX: -22.0,
        homeZ: 14.0,
        waypoints: [[3.6, 22.8], [-5.2, 22.5], [-6.5, 27.6], [5.4, 27.4]],
        rotY: -0.55,
        height: 1.79,
        lines: [
          '陆屿：早安呀！喷泉广场重新铺了自然石板路，微风吹过草海好舒服。',
          '陆屿：西侧庭院搭了紫藤玫瑰花架和围炉火盆，傍晚坐那儿聊天特别惬意。',
          '陆屿：要不要切到右上角的「彩虹雨」看看？海湾天际会升起双层彩虹哦。',
        ],
      },
      {
        id: 'npc_linqi',
        name: '林栖',
        file: 'assets/3930719021866106395.vrm',
        x: -18.5,
        z: 26.8,
        homeX: -21.0,
        homeZ: 31.5,
        waypoints: [[-18.5, 26.8], [-25.5, 26.2], [-22.0, 23.2], [-15.2, 23.6]],
        rotY: 0.45,
        height: 1.82,
        lines: [
          '林栖：欢迎来橡木酒馆，今晚刚冰好海盐青柠气泡饮，推门进来小酌一杯？',
          '林栖：外面起风或者下雨时，记得回家点亮客厅的石头壁炉暖暖身子。',
          '林栖：街对面几家邻居屋都重新添置了茶水吧台和阅读单椅，进去逛逛吧。',
        ],
      },
      {
        id: 'npc_shenzhixu',
        name: '沈知许',
        file: 'assets/4554837732730479119.vrm',
        x: -2.4,
        z: 36.8,
        homeX: 23.0,
        homeZ: 13.5,
        waypoints: [[-2.4, 36.8], [6.5, 37.5], [10.2, 33.8], [-8.2, 34.2]],
        rotY: 0.25,
        height: 1.81,
        lines: [
          '沈知许：今天的海浪起伏真有层次，阳光照在波峰上波光粼粼的。',
          '沈知许：沿着木栈道往南可以直接下海畅游，旁边的观海石护栏也很适合拍照。',
          '沈知许：等黄昏灯塔亮起旋转光束时，我帮你在木栈道拍张照片吧。',
        ],
      },
      {
        id: 'npc_jiangyubai',
        name: '江逾白',
        file: 'assets/4601116097340736203.vrm',
        x: 22.8,
        z: 26.2,
        homeX: 36.5,
        homeZ: 15.5,
        waypoints: [[22.8, 26.2], [14.8, 26.8], [15.5, 23.4], [26.8, 23.8]],
        rotY: -0.65,
        height: 1.80,
        lines: [
          '江逾白：复古游乐园重新翻修了锻铁桁架摩天轮和木雕旋转木马，走近按 E 就能登舱！',
          '江逾白：傍晚亮起爱迪生暖光串灯后，这里和海面连成一片特别浪漫。',
          '江逾白：把右上角天象里的氛围切到「落樱」或「流萤」，效果超赞。',
        ],
      },
      {
        id: 'npc_guqingyan',
        name: '顾清晏',
        file: 'assets/762500649566288497.vrm',
        x: -11.5,
        z: 22.4,
        homeX: -36.5,
        homeZ: 15.8,
        waypoints: [[-11.5, 22.4], [-28.5, 22.8], [-32.0, 26.5], [-16.0, 26.2]],
        rotY: 0.35,
        height: 1.83,
        lines: [
          '顾清晏：刚从法式裁缝店量完新大衣的尺寸，这条欧式商业街越来越有生活气息了。',
          '顾清晏：东边那家胡桃木家居馆的质感很棒，跟你家二楼套房的风格特别搭。',
          '顾清晏：挑一件新衣服再去看海吧，今天的微风刚刚好。',
        ],
      },
      {
        id: 'npc_xieyanci',
        name: '谢砚辞',
        file: 'assets/8329890252317737768.vrm',
        x: 16.5,
        z: 18.8,
        homeX: 42.0,
        homeZ: -18.5,
        waypoints: [[16.5, 18.8], [28.5, 19.5], [32.0, 23.4], [12.5, 23.2]],
        rotY: -0.42,
        height: 1.82,
        lines: [
          '谢砚辞：翡翠镜湖边的光线特别柔和，我在湖畔画廊刚挂上了新画。',
          '谢砚辞：你看别墅周围这片野花草甸，风一吹就像油画里的麦浪。',
          '谢砚辞：随时可以推门去我那儿坐坐，茶水吧台一直温着热茶。',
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

    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.86),
      new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.42 }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.025;
    root.add(shadowDisc);

    const tag = makeNameOnlyTag(cfg.name);
    tag.position.set(0, cfg.height + 0.18, 0);
    root.add(tag);

    this.group.add(root);
    const collider: Collider = { cx: cfg.x, cz: cfg.z, hw: 0.34, hd: 0.34, rot: 0 };
    this.colliders.push(collider);

    const info: NPCInfo = {
      id: cfg.id,
      name: cfg.name,
      x: cfg.x,
      z: cfg.z,
      homeX: cfg.homeX,
      homeZ: cfg.homeZ,
      waypoints: cfg.waypoints,
      wpIdx: 1 % cfg.waypoints.length,
      waitTimer: 1.5 + Math.random() * 2.5,
      walkPhase: Math.random() * Math.PI * 2,
      speed: 1.15 + Math.random() * 0.25,
      isVrm0: true,
      greetCooldown: 0,
      waveTimer: 0,
      lines: cfg.lines,
      lineIdx: 0,
      root,
      modelWrap,
      collider,
    };
    this.npcs.push(info);

    this.loader.load(
      cfg.file,
      (gltf) => {
        const scene = gltf.scene;
        const ext = (gltf.parser?.json as any)?.extensions;
        const isVrm0 = Boolean(ext?.VRM && !ext?.VRMC_vrm);
        info.isVrm0 = isVrm0;
        if (isVrm0) scene.rotation.y = Math.PI;

        scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(scene);
        const rawH = Math.max(0.5, box.max.y - box.min.y);
        const sc = cfg.height / rawH;
        scene.scale.setScalar(sc);
        scene.updateMatrixWorld(true);
        const box2 = new THREE.Box3().setFromObject(scene);
        scene.position.y -= box2.min.y;

        scene.traverse((o) => {
          o.userData.npcId = cfg.id;
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
            m.frustumCulled = false;
          }
          const n = o.name.toLowerCase();
          if (!info.hipsBone && (n === 'hips' || n.endsWith('_hips') || n.includes('bip_c_hips'))) info.hipsBone = o;
          if (!info.spineBone && (n === 'spine' || n.endsWith('_spine') || n.includes('bip_c_spine'))) info.spineBone = o;
          if (!info.chestBone && (n.includes('upperchest') || n.includes('c_chest') || n === 'chest')) info.chestBone = o;
          if (!info.neckBone && (n === 'neck' || n.endsWith('_neck') || n.includes('bip_c_neck'))) info.neckBone = o;
          if (!info.headBone && (n === 'head' || n.endsWith('_head') || n.includes('bip_c_head'))) info.headBone = o;
          if (!info.leftShoulder && (n.includes('l_shoulder') || n.includes('leftshoulder') || n.includes('shoulder_l'))) info.leftShoulder = o;
          if (!info.rightShoulder && (n.includes('r_shoulder') || n.includes('rightshoulder') || n.includes('shoulder_r'))) info.rightShoulder = o;
          if (!info.leftUpperArm && (n.includes('l_upperarm') || n.includes('leftupperarm') || n.includes('upperarm_l') || n.includes('upper_arm.l'))) info.leftUpperArm = o;
          if (!info.rightUpperArm && (n.includes('r_upperarm') || n.includes('rightupperarm') || n.includes('upperarm_r') || n.includes('upper_arm.r'))) info.rightUpperArm = o;
          if (!info.leftLowerArm && (n.includes('l_lowerarm') || n.includes('leftlowerarm') || n.includes('lowerarm_l') || n.includes('forearm.l'))) info.leftLowerArm = o;
          if (!info.rightLowerArm && (n.includes('r_lowerarm') || n.includes('rightlowerarm') || n.includes('lowerarm_r') || n.includes('forearm.r'))) info.rightLowerArm = o;
          if (!info.leftUpperLeg && (n.includes('l_upperleg') || n.includes('leftupperleg') || n.includes('upperleg_l') || n.includes('thigh.l'))) info.leftUpperLeg = o;
          if (!info.rightUpperLeg && (n.includes('r_upperleg') || n.includes('rightupperleg') || n.includes('upperleg_r') || n.includes('thigh.r'))) info.rightUpperLeg = o;
          if (!info.leftLowerLeg && (n.includes('l_lowerleg') || n.includes('leftlowerleg') || n.includes('lowerleg_l') || n.includes('shin.l') || n.includes('calf.l'))) info.leftLowerLeg = o;
          if (!info.rightLowerLeg && (n.includes('r_lowerleg') || n.includes('rightlowerleg') || n.includes('lowerleg_r') || n.includes('shin.r') || n.includes('calf.r'))) info.rightLowerLeg = o;
        });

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
      let bestD = 4.2;
      for (const n of this.npcs) {
        const d = Math.hypot(n.x - idOrPos.x, n.z - idOrPos.z);
        if (d < bestD) { bestD = d; target = n; }
      }
    }
    if (!target) return null;
    target.waveTimer = 2.6;
    target.waitTimer = Math.max(target.waitTimer, 5.0);
    const line = target.lines[target.lineIdx % target.lines.length];
    target.lineIdx++;
    return line;
  }

  update(dt: number, elapsed: number, playerPos: THREE.Vector3, isNight = false) {
    const stepDt = Math.min(dt, 0.05);
    for (const n of this.npcs) {
      if (n.greetCooldown > 0) n.greetCooldown -= stepDt;
      if (n.waveTimer > 0) n.waveTimer -= stepDt;

      const distToPlayer = Math.hypot(playerPos.x - n.x, playerPos.z - n.z);
      let isMoving = false;
      const s = n.isVrm0 ? 1 : -1;

      if (isNight) {
        // 夜晚平滑步行返回自己家休息
        const dx = n.homeX - n.x;
        const dz = n.homeZ - n.z;
        const hd = Math.hypot(dx, dz);
        if (hd > 0.65) {
          isMoving = true;
          const mv = Math.min(hd, n.speed * 1.15 * stepDt);
          n.x += (dx / hd) * mv;
          n.z += (dz / hd) * mv;
          const targetYaw = Math.atan2(dx, dz);
          n.root.rotation.y = lerpAngle(n.root.rotation.y, targetYaw, stepDt * 5.0);
        }
      } else if (distToPlayer < 4.6) {
        // 靠近玩家：自然停步、转向注视并挥手打招呼
        const targetYaw = Math.atan2(playerPos.x - n.x, playerPos.z - n.z);
        n.root.rotation.y = lerpAngle(n.root.rotation.y, targetYaw, stepDt * 5.5);
        if (distToPlayer < 3.4 && n.greetCooldown <= 0) {
          n.greetCooldown = 24;
          n.waveTimer = 2.4;
          this.onAmbientGreet?.(`${n.name} 向你挥了挥手（靠近按 E 可对话）`);
        }
      } else {
        // 白天自然沿街区散步 + 驻足看风景
        if (n.waitTimer > 0) {
          n.waitTimer -= stepDt;
        } else {
          const [tx, tz] = n.waypoints[n.wpIdx];
          const dx = tx - n.x;
          const dz = tz - n.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.45) {
            n.wpIdx = (n.wpIdx + 1) % n.waypoints.length;
            n.waitTimer = 2.2 + Math.random() * 3.2;
          } else {
            isMoving = true;
            const mv = Math.min(d, n.speed * stepDt);
            n.x += (dx / d) * mv;
            n.z += (dz / d) * mv;
            const targetYaw = Math.atan2(dx, dz);
            n.root.rotation.y = lerpAngle(n.root.rotation.y, targetYaw, stepDt * 4.5);
          }
        }
      }

      const gy = this.terrain.groundAt(n.x, n.z);
      n.collider.cx = n.x;
      n.collider.cz = n.z;

      if (isMoving) {
        n.walkPhase += stepDt * 6.4;
      }
      const stride = isMoving ? Math.sin(n.walkPhase) : 0;
      const strideCos = isMoving ? Math.cos(n.walkPhase) : 0;
      const bounce = isMoving ? Math.abs(Math.sin(n.walkPhase)) * 0.036 : 0;
      n.root.position.set(n.x, gy + bounce, n.z);

      // 细腻全身骨骼动作（消除僵硬感：柔和垂肩 + 屈肘摆臂 + 真实迈腿屈膝 + 呼吸与挥手）
      const breath = Math.sin(elapsed * 2.0 + n.homeX) * 0.022;
      const idleSway = Math.sin(elapsed * 0.85 + n.homeZ) * 0.028;

      if (n.hipsBone) {
        n.hipsBone.rotation.y = isMoving ? stride * 0.08 : idleSway * 0.5;
        n.hipsBone.rotation.z = isMoving ? strideCos * 0.03 : idleSway * 0.35;
      }
      if (n.spineBone) {
        n.spineBone.rotation.y = isMoving ? -stride * 0.09 : -idleSway * 0.4;
        n.spineBone.rotation.x = isMoving ? 0.045 : breath * 0.6;
      }
      if (n.chestBone) {
        n.chestBone.rotation.x = breath;
        n.chestBone.rotation.z = isMoving ? -strideCos * 0.025 : 0;
      }
      if (n.headBone) {
        n.headBone.rotation.y = distToPlayer < 6.5 ? 0 : Math.sin(elapsed * 0.72 + n.homeX) * 0.14;
        n.headBone.rotation.x = isMoving ? -0.02 : Math.sin(elapsed * 1.1 + n.homeZ) * 0.035;
      }

      // 自然放松肩臂 + 挥手打招呼
      const baseArmDrop = 1.24;
      const armSwing = isMoving ? stride * 0.34 : Math.sin(elapsed * 1.4 + n.homeX) * 0.025;
      if (n.leftShoulder) n.leftShoulder.rotation.z = 0.06 * s;
      if (n.rightShoulder) n.rightShoulder.rotation.z = -0.06 * s;

      if (n.leftUpperArm) {
        n.leftUpperArm.rotation.z = baseArmDrop * s;
        n.leftUpperArm.rotation.x = -armSwing;
      }
      if (n.leftLowerArm) {
        n.leftLowerArm.rotation.y = (0.18 + (isMoving ? Math.max(0, -stride) * 0.24 : 0.04)) * s;
      }

      if (n.rightUpperArm) {
        if (n.waveTimer > 0) {
          // 友善挥手动作
          const wave = Math.sin(elapsed * 9.0) * 0.22;
          n.rightUpperArm.rotation.z = -0.35 * s;
          n.rightUpperArm.rotation.x = -0.95 + wave * 0.2;
          if (n.rightLowerArm) n.rightLowerArm.rotation.z = (-0.85 + wave) * s;
        } else {
          n.rightUpperArm.rotation.z = -baseArmDrop * s;
          n.rightUpperArm.rotation.x = armSwing;
          if (n.rightLowerArm) {
            n.rightLowerArm.rotation.y = (-0.18 - (isMoving ? Math.max(0, stride) * 0.24 : 0.04)) * s;
            n.rightLowerArm.rotation.z = 0;
          }
        }
      }

      // 真实步态：大腿前后摆动 + 小腿后抬屈膝
      if (n.leftUpperLeg) n.leftUpperLeg.rotation.x = isMoving ? stride * 0.42 : 0;
      if (n.rightUpperLeg) n.rightUpperLeg.rotation.x = isMoving ? -stride * 0.42 : 0;
      if (n.leftLowerLeg) n.leftLowerLeg.rotation.x = isMoving ? Math.max(0, -strideCos) * 0.55 : 0;
      if (n.rightLowerLeg) n.rightLowerLeg.rotation.x = isMoving ? Math.max(0, strideCos) * 0.55 : 0;
    }
  }
}

function lerpAngle(cur: number, target: number, t: number): number {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return cur + diff * Math.min(1, t);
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

function makeNameOnlyTag(name: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 68;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(252, 250, 246, 0.88)';
  ctx.beginPath();
  ctx.roundRect(38, 12, 180, 44, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 181, 147, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#1f3335';
  ctx.font = '700 24px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 35);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(0.92, 0.24, 1);
  return sp;
}
