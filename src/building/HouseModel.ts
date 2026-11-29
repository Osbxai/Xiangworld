/**
 * HouseModel — 统一房屋数据模型（单一数据源）。
 * 世界坐标 Y 向上，1 单位 = 1 米。所有墙体/地板/门窗/屋顶/碰撞均由此驱动。
 * 内置撤销/重做（快照栈）与 localStorage 保存。
 */

export interface Vec2 { x: number; z: number }

export type WallMaterial = 'plaster' | 'plasterOld' | 'stoneBase';
export type FloorMaterial = 'floorWood' | 'cobble' | 'stoneBase';

export interface Wall {
  id: number;
  a: Vec2;          // 起点端点
  b: Vec2;          // 终点端点
  height: number;   // 默认 2.8
  thickness: number; // 默认 0.18
  material: WallMaterial;
}

export interface Floor {
  id: number;
  poly: Vec2[];     // 顺时针或逆时针平面多边形（>=3 点）
  y: number;        // 地板面高度（默认 0.12）
  material: FloorMaterial;
}

export type OpeningKind = 'door' | 'window';

export interface Opening {
  id: number;
  wallId: number;
  /** 沿墙体方向的中心偏移（米，自 a 端起算） */
  offset: number;
  width: number;   // 洞宽
  /** 窗台高度（窗）；门为 0 */
  sill: number;
  height: number;  // 洞高
  kind: OpeningKind;
}

export interface RoofSpec {
  /** 出檐 */
  eave: number;       // 默认 0.45
  pitchDeg: number;   // 默认 32
  material: 'roofTile';
}

export type FurnitureCategory = 'living' | 'bedroom' | 'kitchen' | 'outdoor';

export interface FurnitureItem {
  id: number;
  /** 资产名（public/models/<name>/） */
  name: string;
  category: FurnitureCategory;
  x: number;
  z: number;
  rotY: number;
  scale: number;
}

export interface HouseData {
  walls: Wall[];
  floors: Floor[];
  openings: Opening[];
  roof: RoofSpec | null;
  furniture: FurnitureItem[];
}

export const GRID = { step: 0.25, fine: 0.05 };
export const WALL_H = 3.1;
export const WALL_T = 0.18;

const SAVE_KEY = 'cottage_villa_house_v3';

let nextId = 1;

export class HouseModel {
  data: HouseData = { walls: [], floors: [], openings: [], roof: null, furniture: [] };
  private undoStack: HouseData[] = [];
  private redoStack: HouseData[] = [];
  private listeners: Array<() => void> = [];

  onChange(fn: () => void) {
    this.listeners.push(fn);
    return () => {
      const i = this.listeners.indexOf(fn);
      if (i >= 0) this.listeners.splice(i, 1);
    };
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  private clone(): HouseData {
    return JSON.parse(JSON.stringify(this.data));
  }

  /** 任何修改须经 commit：先压撤销栈再执行 */
  commit(mutator: (d: HouseData) => void) {
    this.undoStack.push(this.clone());
    if (this.undoStack.length > 100) this.undoStack.shift();
    this.redoStack.length = 0;
    mutator(this.data);
    this.emit();
  }

  undo() {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.redoStack.push(this.clone());
    this.data = prev;
    this.emit();
    return true;
  }

  redo() {
    const next = this.redoStack.pop();
    if (!next) return false;
    this.undoStack.push(this.clone());
    this.data = next;
    this.emit();
    return true;
  }

  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }

  // ---- CRUD helpers ----

  addWall(a: Vec2, b: Vec2, material: WallMaterial = 'plaster'): number {
    const id = nextId++;
    this.commit((d) => {
      d.walls.push({ id, a, b, height: WALL_H, thickness: WALL_T, material });
    });
    return id;
  }

  deleteWall(id: number) {
    this.commit((d) => {
      d.walls = d.walls.filter((w) => w.id !== id);
      d.openings = d.openings.filter((o) => o.wallId !== id);
    });
  }

  addFloor(poly: Vec2[], material: FloorMaterial = 'floorWood'): number {
    const id = nextId++;
    this.commit((d) => {
      d.floors.push({ id, poly: poly.map((p) => ({ ...p })), y: 0.12, material });
    });
    return id;
  }

  deleteFloor(id: number) {
    this.commit((d) => { d.floors = d.floors.filter((f) => f.id !== id); });
  }

  addOpening(wallId: number, offset: number, kind: OpeningKind): number | null {
    const wall = this.data.walls.find((w) => w.id === wallId);
    if (!wall) return null;
    const width = kind === 'door' ? 1.0 : 1.2;
    const height = kind === 'door' ? 2.1 : 1.25;
    const sill = kind === 'door' ? 0 : 0.95;
    // 洞口必须完整落在墙段范围内
    const len = wallLen(wall);
    if (offset - width / 2 < 0.15 || offset + width / 2 > len - 0.15) return null;
    const id = nextId++;
    this.commit((d) => {
      d.openings.push({ id, wallId, offset, width, sill, height, kind });
    });
    return id;
  }

  deleteOpening(id: number) {
    this.commit((d) => { d.openings = d.openings.filter((o) => o.id !== id); });
  }

  setRoof(spec: RoofSpec | null) {
    this.commit((d) => { d.roof = spec ? { ...spec } : null; });
  }

  setWallMaterial(id: number, material: WallMaterial) {
    this.commit((d) => {
      const w = d.walls.find((w) => w.id === id);
      if (w) w.material = material;
    });
  }

  setFloorMaterial(id: number, material: FloorMaterial) {
    this.commit((d) => {
      const f = d.floors.find((f) => f.id === id);
      if (f) f.material = material;
    });
  }

  wall(id: number) { return this.data.walls.find((w) => w.id === id); }
  openingWall(o: Opening) { return this.data.walls.find((w) => w.id === o.wallId); }

  // ---- 家具 ----

  addFurniture(item: Omit<FurnitureItem, 'id'>): number {
    const id = nextId++;
    this.commit((d) => { d.furniture.push({ ...item, id }); });
    return id;
  }

  removeFurniture(id: number) {
    this.commit((d) => { d.furniture = d.furniture.filter((f) => f.id !== id); });
  }

  updateFurniture(id: number, patch: Partial<Omit<FurnitureItem, 'id'>>, commitUndo = true) {
    const apply = (d: HouseData) => {
      const f = d.furniture.find((f) => f.id === id);
      if (f) Object.assign(f, patch);
    };
    if (commitUndo) this.commit(apply);
    else apply(this.data);
  }

  // ---- 保存 ----

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...this.data, _nextId: nextId }));
      return true;
    } catch { return false; }
  }

  load(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as HouseData & { _nextId?: number };
      this.data = {
        walls: parsed.walls ?? [], floors: parsed.floors ?? [],
        openings: parsed.openings ?? [], roof: parsed.roof ?? null,
        furniture: parsed.furniture ?? [],
      };
      if (parsed._nextId) nextId = Math.max(nextId, parsed._nextId);
      this.emit();
      return true;
    } catch { return false; }
  }
}

// ---- 几何工具 ----

export function wallLen(w: Wall): number {
  return Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
}

export function wallDir(w: Wall): Vec2 {
  const l = wallLen(w) || 1;
  return { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
}

/** 世界坐标 → 墙体局部（沿墙长度方向 offset、垂直方向 side ±） */
export function wallPointAt(w: Wall, offset: number): Vec2 {
  const d = wallDir(w);
  return { x: w.a.x + d.x * offset, z: w.a.z + d.z * offset };
}

export function snap(v: number, step: number): number {
  return Math.round(v / step) * step;
}
