import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import type { Input } from '../core/Input';
import type { Terrain } from '../world/Terrain';
import { SEA_LEVEL } from '../world/Beach';
import type { HouseBuilder, Collider } from '../building/HouseBuilder';

const EYE = 1.56;
const PLAYER_R = 0.28;
const SPEED = 3.8;
const FLOOR2_Y = 3.22;

export interface InteractSpot {
  id: string;
  label: string;
  kind: 'sit' | 'lie' | 'cook' | 'eat';
  x: number;
  z: number;
  floor: 1 | 2;
  lookYaw?: number;
}

/**
 * 沉浸式高灵敏第一人称漫游 + 冲浪游泳 + 壁炉点火 + 摩天轮乘坐 + 修复楼梯穿模误触：
 * - 修复楼梯误触：仅在楼梯底口/顶口顺阶走上楼梯时才会爬升，经过一楼房门旁绝不会突然卡上二楼！
 * - 海滨冲浪玩法：在沙滩冲浪板旁或海水中按 E 即可踏上冲浪板高速破浪滑行，享受海浪起伏与速度感！
 */
export class FirstPerson {
  enabled = false;
  onStatus?: (msg: string) => void;
  onTalkNPC?: (idOrPos: string | { x: number; z: number }) => string | null;
  onToggleFireplace?: () => boolean;
  getFerrisRidePos?: () => THREE.Vector3 | null;
  ferrisCenter = new THREE.Vector3(28.5, 0, 31.5);
  surfboardSpot = new THREE.Vector2(-3.6, 48.2);
  npcGroup?: THREE.Group;

  private yaw = 0;
  private pitch = 0;
  private goalYaw = 0;
  private goalPitch = 0;
  private pos = new THREE.Vector3(-1.0, EYE, 7.6);
  private lookActive = true;
  private lastMouse: { x: number; y: number } | null = null;
  private overUI = false;
  private offFns: Array<() => void> = [];
  private raycaster = new THREE.Raycaster();
  private mouseNDC = new THREE.Vector2();
  private staticColliders: () => Collider[];
  private floor2Colliders: () => Collider[];

  private posture: 'stand' | 'sit' | 'lie' | 'ferris' | 'surf' = 'stand';
  private cookedMeal = false;
  private wasSwimming = false;
  private swimClock = 0;
  private playerSurfboard: THREE.Mesh;

  private readonly spots: InteractSpot[] = [
    { id: 'living_sofa', label: '客厅亚麻沙发', kind: 'sit', x: -3.45, z: -3.25, floor: 1, lookYaw: Math.PI },
    { id: 'living_armchair', label: '复古单人扶手椅', kind: 'sit', x: -5.1, z: 2.2, floor: 1, lookYaw: -1.1 },
    { id: 'living_rocker', label: '壁炉旁摇椅', kind: 'sit', x: -5.15, z: -2.55, floor: 1, lookYaw: -1.4 },
    { id: 'kitchen_stove', label: '复古奶油灶台', kind: 'cook', x: 6.1, z: 0.65, floor: 1 },
    { id: 'kitchen_table', label: '乡村餐桌', kind: 'eat', x: 3.35, z: 2.45, floor: 1 },
    { id: 'bedroom_bed', label: '一楼阳光双人床', kind: 'lie', x: 3.55, z: -3.55, floor: 1, lookYaw: -1.55 },
    { id: 'loft_kingbed', label: '二楼法式四柱大床', kind: 'lie', x: 4.5, z: -3.0, floor: 2, lookYaw: 0.0 },
    { id: 'loft_tub', label: '二楼复古猫脚大浴缸（泡热水澡）', kind: 'sit', x: 5.45, z: 3.75, floor: 2, lookYaw: 1.55 },
    { id: 'loft_desk', label: '二楼阳光书桌', kind: 'sit', x: -4.75, z: -0.2, floor: 2, lookYaw: 1.55 },
    { id: 'loft_chair', label: '二楼阅读沙发', kind: 'sit', x: -3.4, z: 2.55, floor: 2, lookYaw: -0.6 },
  ];

  constructor(
    private engine: Engine,
    private input: Input,
    private terrain: Terrain,
    private builder: HouseBuilder,
    staticColliders: () => Collider[],
    floor2Colliders: () => Collider[] = () => [],
  ) {
    this.staticColliders = staticColliders;
    this.floor2Colliders = floor2Colliders;
    const canvas = engine.renderer.domElement;

    // 玩家脚下专属冲浪板（冲浪模式自动显现）
    this.playerSurfboard = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 1.45, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xf6ebd6, roughness: 0.22, metalness: 0.06 }),
    );
    this.playerSurfboard.scale.set(1.0, 1.0, 0.14);
    this.playerSurfboard.rotation.x = Math.PI / 2;
    this.playerSurfboard.visible = false;
    this.engine.scene.add(this.playerSurfboard);

    canvas.addEventListener('click', (e) => {
      if (!this.enabled) return;
      const rect = canvas.getBoundingClientRect();
      this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.mouseNDC, this.engine.camera);

      if (this.npcGroup && this.onTalkNPC) {
        const npcHits = this.raycaster.intersectObjects(this.npcGroup.children, true);
        if (npcHits.length && npcHits[0].distance < 5.5) {
          const id = npcHits[0].object.userData?.npcId as string | undefined;
          if (id) {
            const line = this.onTalkNPC(id);
            if (line) this.onStatus?.(line);
            return;
          }
        }
      }

      const hits = this.raycaster.intersectObjects(this.builder.group.children, true);
      for (const h of hits) {
        if (h.distance > 4.5) break;
        const doorId = h.object.userData?.doorOpeningId as number | undefined;
        if (doorId !== undefined) {
          this.builder.toggleDoorById(doorId);
          this.onStatus?.('已开关房门');
          return;
        }
        const winId = h.object.userData?.windowOpeningId as number | undefined;
        if (winId !== undefined) {
          this.builder.toggleWindowById(winId);
          this.onStatus?.('已开关木格窗');
          return;
        }
      }

      this.lookActive = !this.lookActive;
      this.lastMouse = null;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.enabled || !this.lookActive || this.overUI) {
        this.lastMouse = null;
        return;
      }
      if (this.lastMouse) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        if (Math.abs(dx) < 160 && Math.abs(dy) < 160) {
          this.goalYaw -= dx * 0.0068;
          this.goalPitch = THREE.MathUtils.clamp(this.goalPitch - dy * 0.0054, -1.2, 1.2);
        }
      }
      this.lastMouse = { x: e.clientX, y: e.clientY };
    });

    const uiRoot = document.getElementById('ui-root');
    uiRoot?.addEventListener('mouseenter', () => { this.overUI = true; this.lastMouse = null; });
    uiRoot?.addEventListener('mouseleave', () => { this.overUI = false; this.lastMouse = null; });

    this.offFns.push(input.onKey('KeyF', () => {
      if (!this.enabled) return;
      const d = this.builder.toggleNearestDoor(this.pos.x, this.pos.z);
      if (d !== null) { this.onStatus?.('已开关房门'); return; }
      const w = this.builder.toggleNearestWindow(this.pos.x, this.pos.z);
      if (w !== null) { this.onStatus?.('已开关木格窗'); }
    }));

    this.offFns.push(input.onKey('KeyE', () => {
      if (!this.enabled) return;
      this.triggerInteract();
    }));

    this.offFns.push(input.onKey('Space', () => {
      if (!this.enabled) return;
      if (this.posture !== 'stand') {
        if (this.posture === 'ferris') {
          this.pos.set(this.ferrisCenter.x - 4.6, EYE, this.ferrisCenter.z - 2.2);
        }
        this.posture = 'stand';
        this.playerSurfboard.visible = false;
        this.onStatus?.('已恢复自由漫游');
        return;
      }
      this.lookActive = !this.lookActive;
      this.lastMouse = null;
    }));
  }

  private triggerInteract() {
    if (this.posture === 'surf') {
      this.posture = 'stand';
      this.playerSurfboard.visible = false;
      this.onStatus?.('已收起冲浪板');
      return;
    }
    if (this.posture !== 'stand') {
      if (this.posture === 'ferris') {
        this.pos.set(this.ferrisCenter.x - 4.6, EYE, this.ferrisCenter.z - 2.2);
      }
      this.posture = 'stand';
      this.onStatus?.('已起身继续漫游');
      return;
    }

    // 0. 海滨冲浪触发（在沙滩冲浪板旁或海水中按 E 即可开始破浪冲浪！）
    const curFootY = this.pos.y - EYE;
    const gNow = this.groundAt(this.pos.x, this.pos.z, curFootY);
    const nearBoard = Math.hypot(this.pos.x - this.surfboardSpot.x, this.pos.z - this.surfboardSpot.y) < 3.6;
    if (nearBoard || (this.pos.z > 47 && gNow < SEA_LEVEL + 0.15)) {
      this.posture = 'surf';
      if (this.pos.z < 55) this.pos.z = 56.5;
      this.playerSurfboard.visible = true;
      this.onStatus?.('踏上冲浪板乘风破浪中！WASD 高速滑行转弯，按 E 或空格收起冲浪板');
      return;
    }

    // 1. 客厅毛石壁炉点火 / 熄火交互
    const curFloorPre: 1 | 2 = curFootY > 2.2 ? 2 : 1;
    if (curFloorPre === 1 && this.onToggleFireplace && Math.hypot(this.pos.x + 6.1, this.pos.z) < 2.2) {
      const lit = this.onToggleFireplace();
      this.onStatus?.(lit ? '已点燃客厅壁炉炉火，温暖的橘色火光在室内摇曳' : '已熄灭客厅壁炉炉火');
      return;
    }

    // 2. 乘坐海滨摩天轮
    if (this.getFerrisRidePos && Math.hypot(this.pos.x - this.ferrisCenter.x, this.pos.z - this.ferrisCenter.z) < 7.5) {
      this.posture = 'ferris';
      this.onStatus?.('已登上浪漫海滨摩天轮！移动鼠标俯瞰小镇与海湾，按 E 或空格下舱');
      return;
    }

    // 3. 与附近美少男 NPC 对话
    if (this.onTalkNPC) {
      const line = this.onTalkNPC({ x: this.pos.x, z: this.pos.z });
      if (line) { this.onStatus?.(line); return; }
    }

    // 4. 室内家具生活交互
    let best: InteractSpot | null = null;
    let bestD = 2.45;
    for (const s of this.spots) {
      if (s.floor !== curFloorPre) continue;
      const d = Math.hypot(s.x - this.pos.x, s.z - this.pos.z);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (!best) return;

    if (best.kind === 'sit') {
      this.posture = 'sit';
      this.pos.x = best.x;
      this.pos.z = best.z;
      if (best.lookYaw !== undefined) this.goalYaw = best.lookYaw;
      this.goalPitch = -0.04;
      this.onStatus?.(`已在${best.label}坐下休憩（按 WASD 或 E 键起身）`);
    } else if (best.kind === 'lie') {
      this.posture = 'lie';
      this.pos.x = best.x;
      this.pos.z = best.z;
      if (best.lookYaw !== undefined) this.goalYaw = best.lookYaw;
      this.goalPitch = 0.24;
      this.onStatus?.(`正躺在${best.label}沐浴阳光（按 WASD 或 E 键起身）`);
    } else if (best.kind === 'cook') {
      this.cookedMeal = true;
      this.onStatus?.('厨房飘香：已炖好法式奶油蘑菇汤与现烤乡村面包，快去餐桌按 E 享用吧！');
    } else if (best.kind === 'eat') {
      if (this.cookedMeal) {
        this.cookedMeal = false;
        this.posture = 'sit';
        this.onStatus?.('正在餐桌前享用热腾腾的法式蘑菇汤与乡村面包，好治愈！');
      } else {
        this.posture = 'sit';
        this.onStatus?.('已在餐桌旁坐下（去东墙灶台按 E 可亲手做一顿热菜）');
      }
    }
  }

  enter(x = -1.0, z = 7.6, yawRad = 0, pitchRad = -0.04, startFloor: 1 | 2 = 1) {
    this.enabled = true;
    this.posture = 'stand';
    this.playerSurfboard.visible = false;
    this.lookActive = true;
    this.lastMouse = null;
    const baseY = startFloor === 2 ? FLOOR2_Y : this.groundAt(x, z, 0.12);
    this.pos.set(x, baseY + EYE, z);
    this.yaw = this.goalYaw = yawRad;
    this.pitch = this.goalPitch = pitchRad;
    this.engine.camera.fov = 62;
    this.engine.camera.updateProjectionMatrix();
  }

  exit() {
    this.enabled = false;
    this.posture = 'stand';
    this.playerSurfboard.visible = false;
    this.lastMouse = null;
    this.engine.camera.fov = 52;
    this.engine.camera.updateProjectionMatrix();
  }

  /**
   * 精准防误触高度判定：
   * - 只有在楼梯底口/顶口或已经处于相邻台阶高度（高度差 < 0.72m）时才踏上楼梯，
   *   彻底杜绝在一楼过道或推门出来时突然瞬间卡上二楼！
   */
  private groundAt(x: number, z: number, curFootY: number): number {
    if (x >= -1.16 && x <= -0.1 && z <= 1.72 && z >= -1.98) {
      const t = THREE.MathUtils.clamp((1.65 - z) / (1.65 - -1.95), 0, 1);
      const stairY = 0.12 + t * (FLOOR2_Y - 0.12);
      if (Math.abs(stairY - curFootY) < 0.72) {
        return stairY;
      }
    }
    if (curFootY > 2.35) {
      if (Math.abs(x) <= 6.88 && Math.abs(z) <= 4.92) return FLOOR2_Y;
      if (Math.abs(x) <= 2.48 && z >= 4.8 && z <= 6.22) return FLOOR2_Y;
    }
    if (Math.abs(x) < 7.15 && Math.abs(z) < 5.15) return 0.12;
    return this.terrain.groundAt(x, z);
  }

  update(dt: number) {
    if (!this.enabled) return;
    this.swimClock += dt;

    const turnSpeed = 2.15 * dt;
    if (this.input.isDown('KeyQ') || this.input.isDown('ArrowLeft')) this.goalYaw += turnSpeed;
    if (this.input.isDown('ArrowRight')) this.goalYaw -= turnSpeed;

    const k = 1 - Math.exp(-18 * dt);
    this.yaw += (this.goalYaw - this.yaw) * k;
    this.pitch += (this.goalPitch - this.pitch) * k;

    if (this.posture === 'ferris' && this.getFerrisRidePos) {
      const p = this.getFerrisRidePos();
      if (p) this.pos.lerp(p, Math.min(dt * 8, 1));
      this.engine.camera.position.copy(this.pos);
      const dir = new THREE.Vector3(
        -Math.sin(this.yaw) * Math.cos(this.pitch),
        Math.sin(this.pitch),
        -Math.cos(this.yaw) * Math.cos(this.pitch),
      );
      this.engine.camera.lookAt(this.pos.clone().add(dir));
      return;
    }

    const curFootY = this.pos.y - EYE;
    const rawGround = this.groundAt(this.pos.x, this.pos.z, curFootY);
    const inDeepWater = rawGround < SEA_LEVEL - 0.55;

    const isSurfing = this.posture === 'surf';
    const baseSpd = isSurfing ? SPEED * 2.25 : inDeepWater ? SPEED * 0.92 : SPEED;
    const speed = this.input.isDown('ShiftLeft') ? baseSpd * 1.6 : baseSpd;
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new THREE.Vector3();
    if (this.input.isDown('KeyW') || this.input.isDown('ArrowUp')) move.add(fwd);
    if (this.input.isDown('KeyS') || this.input.isDown('ArrowDown')) move.sub(fwd);
    if (this.input.isDown('KeyD')) move.add(right);
    if (this.input.isDown('KeyA')) move.sub(right);

    if (move.lengthSq() > 0) {
      if (this.posture === 'sit' || this.posture === 'lie') this.posture = 'stand';
      move.normalize().multiplyScalar(speed * dt);
    }

    const onFloor2 = curFootY > 2.35;
    const activeColliders: Collider[] = onFloor2
      ? [
          { cx: -7.0, cz: 0, hw: 0.22, hd: 5.1, rot: 0 },
          { cx: 7.0, cz: 0, hw: 0.22, hd: 5.1, rot: 0 },
          { cx: 0, cz: -5.0, hw: 7.1, hd: 0.22, rot: 0 },
          { cx: -3.95, cz: 5.0, hw: 3.05, hd: 0.22, rot: 0 },
          { cx: 3.95, cz: 5.0, hw: 3.05, hd: 0.22, rot: 0 },
          { cx: 0, cz: 6.26, hw: 2.55, hd: 0.1, rot: 0 },
          { cx: -2.5, cz: 5.62, hw: 0.1, hd: 0.68, rot: 0 },
          { cx: 2.5, cz: 5.62, hw: 0.1, hd: 0.68, rot: 0 },
          { cx: -1.24, cz: -0.075, hw: 0.08, hd: 1.88, rot: 0 },
          { cx: -0.02, cz: -0.075, hw: 0.08, hd: 1.88, rot: 0 },
          { cx: -0.63, cz: 1.82, hw: 0.64, hd: 0.08, rot: 0 },
          ...this.floor2Colliders(),
        ]
      : [
          ...this.builder.colliders,
          ...this.builder.getClosedDoorColliders(),
          ...this.staticColliders(),
          // 一楼楼梯西侧挡板，防止从楼梯侧面横穿卡位
          { cx: -1.24, cz: -0.35, hw: 0.08, hd: 1.55, rot: 0 },
        ];

    if (this.posture === 'stand' || this.posture === 'surf') {
      const tryPos = (dx: number, dz: number) => {
        let nx = THREE.MathUtils.clamp(this.pos.x + dx, -85, 85);
        let nz = THREE.MathUtils.clamp(this.pos.z + dz, isSurfing ? 53 : -55, 115);
        if (!isSurfing) {
          for (const c of activeColliders) {
            const ex = nx - c.cx, ez = nz - c.cz;
            const cθ = Math.cos(c.rot), sθ = Math.sin(c.rot);
            const lx = ex * cθ - ez * sθ;
            const lz = ex * sθ + ez * cθ;
            const px = PLAYER_R + c.hw - Math.abs(lx);
            const pz = PLAYER_R + c.hd - Math.abs(lz);
            if (px > 0 && pz > 0) {
              let plx = 0, plz = 0;
              if (px < pz) plx = Math.sign(lx || 1) * px;
              else plz = Math.sign(lz || 1) * pz;
              nx += plx * cθ + plz * sθ;
              nz += -plx * sθ + plz * cθ;
            }
          }
        }
        return { x: nx, z: nz };
      };
      const r1 = tryPos(move.x, 0);
      const r2 = tryPos(0, move.z);
      this.pos.x = r1.x;
      this.pos.z = r2.z;
    }

    const ground = this.groundAt(this.pos.x, this.pos.z, curFootY);
    const swimming = !isSurfing && ground < SEA_LEVEL - 0.55;
    if (swimming && !this.wasSwimming) {
      this.onStatus?.('正在碧蓝海水中畅游！WASD 自由游泳，按 E 可直接唤出冲浪板乘风破浪');
    } else if (!swimming && this.wasSwimming && !isSurfing) {
      this.onStatus?.('已上岸回到金色海滨沙滩');
    }
    this.wasSwimming = swimming;

    let targetY: number;
    if (isSurfing) {
      const waveBob = Math.sin(this.swimClock * 3.2 + this.pos.x * 0.25) * 0.14;
      targetY = SEA_LEVEL + EYE - 0.08 + waveBob;
      this.playerSurfboard.position.set(this.pos.x, SEA_LEVEL + 0.08 + waveBob, this.pos.z);
      this.playerSurfboard.rotation.set(Math.PI / 2 + Math.sin(this.swimClock * 2.5) * 0.08, 0, -this.yaw);
    } else if (swimming) {
      targetY = SEA_LEVEL + 0.52 + Math.sin(this.swimClock * 2.4) * 0.06;
    } else {
      const eyeH = this.posture === 'lie' ? 0.85 : this.posture === 'sit' ? 1.08 : EYE;
      targetY = ground + eyeH;
    }
    this.pos.y += (targetY - this.pos.y) * Math.min(dt * 12, 1);

    this.engine.camera.position.copy(this.pos);
    const dir = new THREE.Vector3(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    this.engine.camera.lookAt(this.pos.clone().add(dir));
  }
}
