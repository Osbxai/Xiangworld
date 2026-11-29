import * as THREE from 'three';
import {
  HouseModel, GRID, snap, type FurnitureItem, type FurnitureCategory,
} from './HouseModel';

export type { FurnitureCategory };
import type { AssetManager } from '../core/AssetManager';
import type { Input } from '../core/Input';
import type { Terrain } from '../world/Terrain';
import type { Collider } from './HouseBuilder';

export interface CatalogEntry {
  name: string;
  label: string;
  category: FurnitureCategory;
  scale: number;
  /** 碰撞半径（米） */
  radius: number;
}

/** 家具目录（全部 Poly Haven CC0 模型） */
export const CATALOG: CatalogEntry[] = [
  // 客厅
  { name: 'Rockingchair_01', label: '摇椅', category: 'living', scale: 0.95, radius: 0.45 },
  { name: 'painted_wooden_chair_01', label: '木椅', category: 'living', scale: 0.95, radius: 0.3 },
  { name: 'dining_table', label: '矮茶几', category: 'living', scale: 0.6, radius: 0.55 },
  { name: 'wooden_bookshelf_worn', label: '旧书架', category: 'living', scale: 0.9, radius: 0.45 },
  { name: 'antique_ceramic_vase_01', label: '陶瓷花瓶', category: 'living', scale: 1, radius: 0.15 },
  { name: 'wooden_lantern_01', label: '风灯', category: 'living', scale: 1, radius: 0.15 },
  // 卧室
  { name: 'painted_wooden_nightstand', label: '床头柜', category: 'bedroom', scale: 1, radius: 0.3 },
  { name: 'wooden_stool_01', label: '木凳', category: 'bedroom', scale: 1, radius: 0.25 },
  { name: 'ceramic_pot', label: '陶罐', category: 'bedroom', scale: 1, radius: 0.25 },
  { name: 'potted_plant_02', label: '绿植', category: 'bedroom', scale: 1, radius: 0.3 },
  // 厨房
  { name: 'dining_chair_02', label: '餐椅', category: 'kitchen', scale: 0.95, radius: 0.3 },
  { name: 'dining_table', label: '餐桌', category: 'kitchen', scale: 0.85, radius: 0.7 },
  { name: 'wooden_crate_01', label: '木箱', category: 'kitchen', scale: 1, radius: 0.3 },
  { name: 'wooden_bucket_01', label: '木桶', category: 'kitchen', scale: 1, radius: 0.2 },
  // 户外
  { name: 'round_wooden_table_01', label: '圆木几', category: 'living', scale: 1, radius: 0.5 },
  { name: 'side_table_01', label: '边几', category: 'living', scale: 1, radius: 0.3 },
  { name: 'small_wooden_table_01', label: '小木桌', category: 'bedroom', scale: 1, radius: 0.35 },
  { name: 'painted_wooden_cabinet_02', label: '彩绘立柜', category: 'bedroom', scale: 1, radius: 0.45 },
  { name: 'wooden_display_shelves_01', label: '展示架', category: 'living', scale: 1, radius: 0.4 },
  { name: 'wooden_bowl_01', label: '木碗', category: 'kitchen', scale: 1, radius: 0.15 },
  { name: 'pot_enamel_01', label: '搪瓷罐', category: 'kitchen', scale: 1, radius: 0.15 },
  { name: 'wooden_picnic_table', label: '野餐桌', category: 'outdoor', scale: 1, radius: 0.8 },
  { name: 'outdoor_table_chair_set_01', label: '庭院桌椅', category: 'outdoor', scale: 1, radius: 0.6 },
  { name: 'wine_barrel_01', label: '木酒桶', category: 'outdoor', scale: 1, radius: 0.3 },
  { name: 'planter_pot_clay', label: '陶土花盆', category: 'outdoor', scale: 1, radius: 0.25 },
  { name: 'potted_plant_01', label: '盆栽', category: 'outdoor', scale: 1, radius: 0.3 },
  { name: 'potted_plant_04', label: '小盆栽', category: 'outdoor', scale: 1, radius: 0.15 },
  { name: 'wooden_ladder', label: '木梯', category: 'outdoor', scale: 1, radius: 0.3 },
  { name: 'wooden_broom', label: '扫帚', category: 'outdoor', scale: 1, radius: 0.2 },
  { name: 'tree_stump_01', label: '树桩', category: 'outdoor', scale: 1, radius: 0.4 },
];

const GHOST_OK = new THREE.MeshStandardMaterial({ color: 0x9fd8a0, transparent: true, opacity: 0.5, depthWrite: false });
const GHOST_BAD = new THREE.MeshStandardMaterial({ color: 0xd88a8a, transparent: true, opacity: 0.5, depthWrite: false });
const SELECT_MAT = new THREE.MeshStandardMaterial({ color: 0xf0d878, transparent: true, opacity: 0.3, depthWrite: false });

export const CATEGORY_LABELS: Record<FurnitureCategory, string> = {
  living: '客厅', bedroom: '卧室', kitchen: '厨房', outdoor: '庭院',
};

/**
 * 家具系统：目录选择 → 幽灵预览 → 放置；点选已放置家具可拖动（R 旋转 / Delete 删除）。
 * 家具数据存于 HouseModel.furniture，参与撤销与保存。
 */
export class FurnitureSystem {
  group = new THREE.Group();
  /** 家具碰撞（供第一人称与拾取） */
  colliders = new Map<number, Collider>();
  /** 家具放置基底高度（室内地板） */
  private raycaster = new THREE.Raycaster();
  private ghost: THREE.Group | null = null;
  private ghostValid = false;
  private ghostPos = new THREE.Vector3();
  private pending: CatalogEntry | null = null;
  private selectedId: number | null = null;
  private dragging = false;
  private handlers: Array<() => void> = [];

  constructor(
    private model: HouseModel,
    private assets: AssetManager,
    private input: Input,
    private camera: THREE.PerspectiveCamera,
    private terrain: Terrain,
  ) {
    this.input.onPointer((e) => this.onPointer(e));
    this.handlers.push(input.onKey('KeyR', () => this.rotateSelected()));
    this.handlers.push(input.onKey('Delete', () => this.deleteSelected()));
    this.handlers.push(input.onKey('Backspace', () => this.deleteSelected()));
  }

  dispose() { for (const off of this.handlers) off(); }

  /** 从目录开始放置一件家具 */
  beginPlace(entry: CatalogEntry) {
    this.cancelPending();
    this.selectedId = null;
    this.pending = entry;
    const inst = this.assets.instance(entry.name);
    if (!inst) return;
    inst.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) { mesh.castShadow = false; mesh.material = GHOST_OK; }
    });
    inst.visible = false;
    this.ghost = inst;
    this.group.add(inst);
  }

  cancelPending() {
    this.pending = null;
    if (this.ghost) { this.ghost.removeFromParent(); this.ghost = null; }
  }

  get isPlacing() { return this.pending !== null; }

  // ---- 拾取 ----

  private ndc() {
    return new THREE.Vector2(this.input.mouse.ndcX, this.input.mouse.ndcY);
  }

  private rayGroundFloor(): THREE.Vector3 | null {
    this.raycaster.setFromCamera(this.ndc(), this.camera);
    const hits = this.raycaster.intersectObject(this.terrain.mesh, false);
    if (hits.length) return hits[0].point.clone();
    // 室内：射线打到地板
    const floorMeshes = this.model.data.floors.map((f) => ({ id: f.id, y: f.y }));
    // 地板由 HouseBuilder 网格渲染，这里用 userData 匹配
    const houseGroup = this.group.parent; // scene
    const hits2 = this.raycaster.intersectObjects(this.floorMeshes(), false);
    if (hits2.length) return hits2[0].point.clone();
    void houseGroup;
    return null;
  }

  private _floorMeshes: THREE.Mesh[] | null = null;
  private floorMeshes(): THREE.Mesh[] {
    if (!this._floorMeshes) {
      this._floorMeshes = [];
      this.group.parent?.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o.userData.houseKind === 'floor') {
          this._floorMeshes!.push(o as THREE.Mesh);
        }
      });
    }
    return this._floorMeshes;
  }
  invalidateFloorCache() { this._floorMeshes = null; }

  private ndcFrom(e?: MouseEvent): THREE.Vector2 {
    if (e && typeof e.clientX === 'number') {
      const r = this.input.canvas.getBoundingClientRect();
      return new THREE.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        -((e.clientY - r.top) / r.height) * 2 + 1,
      );
    }
    return this.ndc();
  }

  private rayFurniture(e?: MouseEvent): number | null {
    this.raycaster.setFromCamera(this.ndcFrom(e), this.camera);
    const hits = this.raycaster.intersectObjects(this.group.children, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && o.parent !== this.group) o = o.parent;
      if (o && o.userData.furnitureId !== undefined) return o.userData.furnitureId as number;
    }
    return null;
  }

  /** 在删除模式下直接点击删除已摆放的装修家具 */
  deleteAtPointer(e?: MouseEvent): boolean {
    const fid = this.rayFurniture(e);
    if (fid === null) return false;
    this.model.removeFurniture(fid);
    if (this.selectedId === fid) this.selectedId = null;
    return true;
  }

  private checkValid(p: THREE.Vector3, radius: number): boolean {
    if (Math.hypot(p.x, p.z) > 140) return false;
    for (const c of this.wallColliders) {
      const dx = p.x - c.cx, dz = p.z - c.cz;
      const cθ = Math.cos(c.rot), sθ = Math.sin(c.rot);
      const lx = dx * cθ - dz * sθ, lz = dx * sθ + dz * cθ;
      const px = Math.abs(lx) - c.hw, pz = Math.abs(lz) - c.hd;
      const dist = Math.hypot(Math.max(px, 0), Math.max(pz, 0));
      if (dist < radius) return false;
    }
    return true;
  }

  wallColliders: Collider[] = [];

  private lastDown = { x: 0, y: 0, onCanvas: false };

  private onPointer(e: MouseEvent) {
    if (e.type === 'pointerdown' && e.button === 0) {
      this.lastDown = { x: e.clientX, y: e.clientY, onCanvas: true };
      if (!this.pending) {
        const fid = this.rayFurniture(e);
        if (fid !== null) {
          this.select(fid);
          this.dragging = true;
        }
      }
      return;
    }
    if (e.type === 'pointerup' && e.button === 0) {
      const moved = Math.hypot(e.clientX - this.lastDown.x, e.clientY - this.lastDown.y);
      if (this.lastDown.onCanvas && moved < 5) this.onClick(e);
      this.dragging = false;
      this.lastDown.onCanvas = false;
      return;
    }
    if (e.type === 'pointermove') {
      if (this.dragging && this.selectedId !== null && !this.pending && this.input.mouse.down) {
        const hit = this.rayGroundFloor();
        if (hit) {
          const x = snap(hit.x, GRID.step), z = snap(hit.z, GRID.step);
          if (this.checkValid(hit, this.selectedRadius())) {
            this.model.updateFurniture(this.selectedId, { x, z }, false);
            this.rebuild();
            this.select(this.selectedId);
          }
        }
      }
    }
  }

  private selectedRadius(): number {
    const f = this.model.data.furniture.find((f) => f.id === this.selectedId);
    return f ? (CATALOG.find((c) => c.name === f.name)?.radius ?? 0.3) : 0.3;
  }

  private onClick(e?: MouseEvent) {
    if (this.pending) {
      const hit = this.rayGroundFloor();
      if (!hit || !this.ghostValid || !this.ghost || !this.pending) return;
      const id = this.model.addFurniture({
        name: this.pending.name, category: this.pending.category,
        x: snap(hit.x, GRID.step), z: snap(hit.z, GRID.step),
        rotY: this.ghost.rotation.y, scale: this.pending.scale,
      });
      this.beginPlace(this.pending);
      this.select(id);
      return;
    }
    const fid = this.rayFurniture(e);
    this.select(fid);
  }

  select(id: number | null) {
    this.selectedId = id;
    for (const child of this.group.children) {
      if (child === this.ghost) continue;
      child.userData.selected = child.userData.furnitureId === id;
    }
  }

  private rotateSelected() {
    if (this.selectedId === null) return;
    const f = this.model.data.furniture.find((f) => f.id === this.selectedId);
    if (f) this.model.updateFurniture(f.id, { rotY: f.rotY + Math.PI / 8 });
  }

  private deleteSelected() {
    if (this.selectedId !== null && !this.pending) {
      this.model.removeFurniture(this.selectedId);
      this.selectedId = null;
    }
  }

  // ---- 每帧 ----

  update() {
    if (this.pending && this.ghost) {
      const hit = this.rayGroundFloor();
      if (hit) {
        this.ghost.visible = true;
        this.ghostPos.set(snap(hit.x, GRID.step), hit.y, snap(hit.z, GRID.step));
        this.ghost.position.copy(this.ghostPos);
        this.ghostValid = this.checkValid(this.ghostPos, this.pending.radius);
        this.ghost.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh) mesh.material = this.ghostValid ? GHOST_OK : GHOST_BAD;
        });
      } else {
        this.ghost.visible = false;
      }
    }
    // 选中高亮：放一个环形标记
    this.updateSelectionRing();
  }

  private ring: THREE.Mesh | null = null;

  private updateSelectionRing() {
    if (this.selectedId !== null && !this.ring) {
      this.ring = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.62, 32),
        SELECT_MAT,
      );
      this.ring.rotation.x = -Math.PI / 2;
      this.group.add(this.ring);
    }
    if (this.ring) {
      const f = this.selectedId !== null
        ? this.model.data.furniture.find((f) => f.id === this.selectedId) : null;
      if (!f) {
        this.ring.visible = false;
        return;
      }
      this.ring.visible = true;
      this.ring.position.set(f.x, 0.16, f.z);
      this.ring.scale.setScalar(Math.max(f.scale, 0.5));
    }
  }

  /** HouseModel 数据变更后同步网格（整组重建，简单可靠） */
  rebuild() {
    this.group.clear();
    this.ghost = null; // 幽灵由 beginPlace 重建
    this.colliders.clear();
    this.ring = null;
    for (const f of this.model.data.furniture) {
      const inst = this.assets.instance(f.name);
      if (!inst) continue;
      inst.position.set(f.x, this.terrain.groundAt(f.x, f.z) + 0.12, f.z);
      inst.rotation.y = f.rotY;
      inst.scale.setScalar(f.scale);
      inst.userData.furnitureId = f.id;
      this.group.add(inst);
      this.colliders.set(f.id, { cx: f.x, cz: f.z, hw: 0.3, hd: 0.3, rot: f.rotY });
    }
    this.invalidateFloorCache();
  }
}
