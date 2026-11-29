import * as THREE from 'three';
import { Input } from '../core/Input';
import {
  HouseModel, snap, GRID, wallLen, wallDir, wallPointAt,
  type Vec2, type OpeningKind, type WallMaterial, type FloorMaterial,
} from './HouseModel';
import type { HouseBuilder } from './HouseBuilder';
import type { Terrain } from '../world/Terrain';

export type EditorMode =
  | 'select' | 'wall' | 'floor' | 'door' | 'window' | 'delete' | 'furniture'
  | 'material-plaster' | 'material-plasterOld' | 'material-stoneBase'
  | 'material-floorWood' | 'material-cobble';

const GHOST_OK = new THREE.MeshStandardMaterial({
  color: 0x9fd8a0, transparent: true, opacity: 0.45, depthWrite: false,
});
const GHOST_BAD = new THREE.MeshStandardMaterial({
  color: 0xd88a8a, transparent: true, opacity: 0.45, depthWrite: false,
});

/** 建造编辑器：墙体绘制 / 地板多边形 / 门窗放置 / 删除 / 换材质，全带幽灵预览与吸附 */
export class BuildEditor {
  mode: EditorMode = 'select';
  private ghost = new THREE.Group();
  private pendingPoly: Vec2[] = [];      // floor 模式：已确认顶点
  private wallStart: Vec2 | null = null; // wall 模式：起点
  private grid: THREE.GridHelper;
  private offFns: Array<() => void> = [];
  onDeleteFurniture?: (e?: MouseEvent) => boolean;

  constructor(
    private model: HouseModel,
    private builder: HouseBuilder,
    private input: Input,
    private camera: THREE.PerspectiveCamera,
    private terrain: Terrain,
  ) {
    this.grid = new THREE.GridHelper(80, 320, 0x888888, 0xbbbbbb);
    this.grid.position.y = 0.02;
    this.grid.visible = false;
    this.terrain.mesh.parent?.add(this.grid);

    this.input.onPointer((e) => this.onPointerEvent(e));
    this.offFns.push(this.input.onKey('Escape', () => this.cancelPending()));
    this.offFns.push(this.input.onKey('KeyU', () => this.model.undo()));
    this.offFns.push(this.input.onKey('KeyI', () => this.model.redo()));
    this.offFns.push(this.input.onKey('KeyG', () => { this.grid.visible = !this.grid.visible; }));
  }

  dispose() {
    for (const off of this.offFns) off();
  }

  setMode(m: EditorMode) {
    this.cancelPending();
    this.mode = m;
    this.ghost.clear();
    this.grid.visible = m !== 'select';
  }

  cancelPending() {
    this.wallStart = null;
    this.pendingPoly = [];
    this.ghost.clear();
  }

  // ---- 拾取工具 ----

  private raycaster = new THREE.Raycaster();
  private ndcFrom(e?: MouseEvent): THREE.Vector2 {
    if (e && typeof e.clientX === 'number') {
      const r = this.input.canvas.getBoundingClientRect();
      return new THREE.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        -((e.clientY - r.top) / r.height) * 2 + 1,
      );
    }
    return new THREE.Vector2(this.input.mouse.ndcX, this.input.mouse.ndcY);
  }
  private rayGround(e?: MouseEvent): THREE.Vector3 | null {
    this.raycaster.setFromCamera(this.ndcFrom(e), this.camera);
    const hits = this.raycaster.intersectObject(this.terrain.mesh, false);
    if (hits.length === 0) return null;
    return hits[0].point.clone();
  }

  private rayHouse(e?: MouseEvent): { point: THREE.Vector3; kind: 'wall' | 'floor' | 'frame'; wallId?: number; floorId?: number; openingId?: number } | null {
    this.raycaster.setFromCamera(this.ndcFrom(e), this.camera);
    const hits = this.raycaster.intersectObjects(this.builder.group.children, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.houseKind) o = o.parent;
      if (o) {
        return { point: h.point, kind: o.userData.houseKind, wallId: o.userData.wallId, floorId: o.userData.floorId, openingId: o.userData.openingId };
      }
    }
    return null;
  }

  /** 交点沿墙轴投影为 offset */
  private wallOffsetFromPoint(wallId: number, p: THREE.Vector3): number | null {
    const wall = this.model.wall(wallId);
    if (!wall) return null;
    const dir = wallDir(wall);
    return (p.x - wall.a.x) * dir.x + (p.z - wall.a.z) * dir.z;
  }

  /** 最近墙体端点吸附（连接墙体用） */
  private snapPoint(p: THREE.Vector3, step: number): { x: number; z: number; snappedEndpoint: Vec2 | null } {
    let best: Vec2 | null = null;
    let bestD = 0.45;
    for (const w of this.model.data.walls) {
      for (const e of [w.a, w.b]) {
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d < bestD) { bestD = d; best = e; }
      }
    }
    if (best) return { x: best.x, z: best.z, snappedEndpoint: best };
    return { x: snap(p.x, step), z: snap(p.z, step), snappedEndpoint: null };
  }

  // ---- 交互主入口 ----

  private lastDownPos = { x: 0, y: 0 };

  private onPointerEvent(e: MouseEvent) {
    if (e.type === 'pointerdown') {
      this.lastDownPos = { x: e.clientX, y: e.clientY };
      return;
    }
    if (e.type === 'pointerup' && e.button === 0) {
      // 点击（非拖拽）才触发工具
      const moved = Math.hypot(e.clientX - this.lastDownPos.x, e.clientY - this.lastDownPos.y);
      if (moved < 5) this.onClick(e);
      return;
    }
    if (e.type === 'pointermove') this.updateGhost();
  }

  private onClick(e?: MouseEvent) {
    const m = this.mode;
    if (m === 'select') {
      return; // 选中高亮由 Phase2 后续扩展，本阶段以删除模式替代
    }
    if (m === 'wall') {
      const hit = this.rayGround(e);
      if (!hit) return;
      const p = this.snapPoint(hit, GRID.step);
      if (!this.wallStart) {
        this.wallStart = { x: p.x, z: p.z };
      } else {
        const len = Math.hypot(p.x - this.wallStart.x, p.z - this.wallStart.z);
        if (len >= 0.5) {
          this.model.addWall(this.wallStart, { x: p.x, z: p.z });
          this.wallStart = { x: p.x, z: p.z }; // 链式绘制
        }
        this.ghost.clear();
      }
      return;
    }
    if (m === 'floor') {
      const hit = this.rayGround(e);
      if (!hit) return;
      const p = this.snapPoint(hit, GRID.step);
      // 点击首个顶点附近且已有 >=3 点 → 闭合
      if (this.pendingPoly.length >= 3) {
        const first = this.pendingPoly[0];
        if (Math.hypot(first.x - p.x, first.z - p.z) < 0.5) {
          this.model.addFloor(this.pendingPoly);
          this.pendingPoly = [];
          this.ghost.clear();
          return;
        }
      }
      this.pendingPoly.push({ x: p.x, z: p.z });
      return;
    }
    if (m === 'door' || m === 'window') {
      const hit = this.rayHouse(e);
      if (!hit || hit.kind !== 'wall' || hit.wallId === undefined) return;
      const off = this.wallOffsetFromPoint(hit.wallId, hit.point);
      if (off === null) return;
      const placed = this.model.addOpening(hit.wallId, snap(off, GRID.step), m as OpeningKind);
      if (placed === null) console.warn('洞口超出墙体范围，取消放置');
      return;
    }
    if (m === 'delete') {
      if (this.onDeleteFurniture && this.onDeleteFurniture(e)) return;
      const hit = this.rayHouse(e);
      if (!hit) return;
      if (hit.kind === 'wall' && hit.wallId !== undefined) this.model.deleteWall(hit.wallId);
      else if (hit.kind === 'floor' && hit.floorId !== undefined) this.model.deleteFloor(hit.floorId);
      else if (hit.kind === 'frame' && hit.openingId !== undefined) this.model.deleteOpening(hit.openingId);
      return;
    }
    if (m.startsWith('material-')) {
      const hit = this.rayHouse(e);
      if (!hit) return;
      const matName = m.slice('material-'.length);
      if (hit.kind === 'wall' && hit.wallId !== undefined) {
        this.model.setWallMaterial(hit.wallId, matName as WallMaterial);
      } else if (hit.kind === 'floor' && hit.floorId !== undefined) {
        this.model.setFloorMaterial(hit.floorId, matName as FloorMaterial);
      }
    }
  }

  // ---- 幽灵预览 ----

  private ghostWallMesh: THREE.Mesh | null = null;
  private ghostWallLen = 0;

  private updateGhost() {
    this.ghost.clear();
    if (this.mode === 'wall') {
      const hit = this.rayGround(); // 幽灵用最后一次 move 的坐标
      if (!hit) return;
      const p = this.snapPoint(hit, GRID.step);
      if (this.wallStart) {
        const dx = p.x - this.wallStart.x, dz = p.z - this.wallStart.z;
        const len = Math.hypot(dx, dz);
        if (len > 0.05) {
          const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 2.8, len),
            len >= 0.5 ? GHOST_OK : GHOST_BAD,
          );
          mesh.position.set((p.x + this.wallStart.x) / 2, 1.4, (p.z + this.wallStart.z) / 2);
          mesh.rotation.y = Math.atan2(dx, dz);
          this.ghost.add(mesh);
        }
      } else {
        const marker = new THREE.Mesh(new THREE.SphereGeometry(0.15), GHOST_OK);
        marker.position.set(p.x, this.terrain.groundAt(p.x, p.z) + 1.4, p.z);
        this.ghost.add(marker);
      }
    } else if (this.mode === 'floor' && this.pendingPoly.length >= 1) {
      const hit = this.rayGround();
      if (!hit) return;
      const p = this.snapPoint(hit, GRID.step);
      const pts = [...this.pendingPoly, { x: p.x, z: p.z }];
      const shape = new THREE.Shape(pts.map((q) => new THREE.Vector2(q.x, q.z)));
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, GHOST_OK);
      mesh.position.y = 0.12;
      this.ghost.add(mesh);
    } else if ((this.mode === 'door' || this.mode === 'window') ) {
      const hit = this.rayHouse();
      if (!hit || hit.kind !== 'wall' || hit.wallId === undefined) return;
      const wall = this.model.wall(hit.wallId);
      if (!wall) return;
      const dir = wallDir(wall);
      const off = this.wallOffsetFromPoint(hit.wallId, hit.point) ?? 0;
      const isDoor = this.mode === 'door';
      const w = isDoor ? 1.0 : 1.2, h = isDoor ? 2.1 : 1.25, sill = isDoor ? 0 : 0.95;
      const len = wallLen(wall);
      const valid = off - w / 2 >= 0.15 && off + w / 2 <= len - 0.15;
      const pt = wallPointAt(wall, Math.min(Math.max(off, w / 2), len - w / 2));
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, wall.thickness + 0.05),
        valid ? GHOST_OK : GHOST_BAD,
      );
      mesh.position.set(pt.x, sill + h / 2, pt.z);
      mesh.rotation.y = Math.atan2(dir.x, dir.z);
      this.ghost.add(mesh);
    }
    if (this.ghost.children.length && !this.ghost.parent) {
      this.terrain.mesh.parent?.add(this.ghost);
    }
  }

  update() {
    this.updateGhost();
  }
}
