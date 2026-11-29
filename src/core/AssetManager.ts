import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface LoadProgress {
  loaded: number;
  total: number;
}

/** Poly Haven CC0 GLTF 资产加载器。所有模型位于 public/models/<name>/<name>.gltf */
export class AssetManager {
  private loader = new GLTFLoader();
  private prefabs = new Map<string, THREE.Group>();
  /** 归一化后的尺寸（米） */
  sizes = new Map<string, THREE.Vector3>();
  /** glTF 动画剪辑（骨骼/形态键动画资产） */
  animations = new Map<string, THREE.AnimationClip[]>();
  private queue: Array<{ name: string; url: string; scale: number }> = [];

  add(name: string, scale = 1, ext: 'gltf' | 'glb' = 'gltf') {
    this.queue.push({ name, url: `models/${name}/${name}.${ext}`, scale });
    return this;
  }

  loadAll(onProgress?: (p: LoadProgress) => void): Promise<Map<string, THREE.Group>> {
    let done = 0;
    const total = this.queue.length;
    return new Promise((resolve) => {
      if (total === 0) return resolve(this.prefabs);
      for (const item of this.queue) {
        this.loader.load(
          item.url,
          (gltf) => {
            const root = gltf.scene;
            root.scale.setScalar(item.scale);
            root.updateMatrixWorld(true);
            // 归一化：让包围盒底部落在 y=0、中心在原点
            const box = new THREE.Box3().setFromObject(root);
            const center = box.getCenter(new THREE.Vector3());
            root.position.x -= center.x;
            root.position.z -= center.z;
            root.position.y -= box.min.y;
            root.updateMatrixWorld(true);
            this.sizes.set(item.name, box.getSize(new THREE.Vector3()));
            if (gltf.animations?.length) this.animations.set(item.name, gltf.animations);
            this.prefabs.set(item.name, root);
            done++;
            onProgress?.({ loaded: done, total });
            if (done === total) resolve(this.prefabs);
          },
          undefined,
          (err) => {
            console.warn(`[assets] ${item.name} 加载失败:`, err);
            (window as any).__assetErrors = (window as any).__assetErrors ?? [];
            (window as any).__assetErrors.push(`${item.name}: ${String((err as any)?.message ?? err).slice(0, 200)}`);
            done++;
            onProgress?.({ loaded: done, total });
            if (done === total) resolve(this.prefabs);
          },
        );
      }
    });
  }

  /** 克隆实例（共享几何与材质） */
  instance(name: string): THREE.Group | null {
    const prefab = this.prefabs.get(name);
    if (!prefab) return null;
    const clone = prefab.clone(true);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return clone;
  }
}
