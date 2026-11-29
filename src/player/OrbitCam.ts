import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import type { Input } from '../core/Input';

/**
 * 顺滑阻尼轨道相机（支持免长按键盘环绕 + 轻轻滑动鼠标滚轮缩放 + 一键平滑飞入视角）。
 * - 左键轻拖旋转 / 右键平移 / 滚轮缩放
 * - 免长按：直接按 WASD 或 方向键 即可丝滑环绕视角，Q/E 调节高低，F 键复位
 */
export class OrbitCam {
  target = new THREE.Vector3(0.0, 1.7, 5.2);
  radius = 17.8;
  theta = Math.PI * 0.13;
  phi = Math.PI * 0.2;

  private goalTarget = new THREE.Vector3(0.0, 1.7, 5.2);
  private goalRadius = 17.8;
  private goalTheta = Math.PI * 0.13;
  private goalPhi = Math.PI * 0.2;

  minPhi = 0.08;
  maxPhi = Math.PI / 2 - 0.06;
  minR = 2.5;
  maxR = 95;
  enabled = true;

  private drag: { btn: number; x: number; y: number } | null = null;
  private offFns: Array<() => void> = [];

  constructor(private engine: Engine, private input: Input) {
    const canvas = engine.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.button === 0 || e.button === 1 || e.button === 2) {
        this.drag = { btn: e.button, x: e.clientX, y: e.clientY };
      }
    });
    window.addEventListener('pointerup', () => { this.drag = null; });
    window.addEventListener('pointermove', (e) => {
      if (!this.enabled || !this.drag) return;
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      this.drag.x = e.clientX; this.drag.y = e.clientY;
      if (this.drag.btn === 0) {
        this.goalTheta -= dx * 0.0085;
        this.goalPhi = THREE.MathUtils.clamp(this.goalPhi - dy * 0.0078, this.minPhi, this.maxPhi);
      } else {
        const s = this.goalRadius * 0.0022;
        const fwd = new THREE.Vector3(Math.sin(this.goalTheta), 0, Math.cos(this.goalTheta));
        const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), fwd).negate();
        this.goalTarget.addScaledVector(right, dx * s);
        this.goalTarget.y = Math.max(0.2, this.goalTarget.y + dy * s * 0.9);
      }
    });
    canvas.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.goalRadius = THREE.MathUtils.clamp(
        this.goalRadius * (1 + Math.sign(e.deltaY) * 0.14),
        this.minR,
        this.maxR,
      );
    }, { passive: false });
    this.offFns.push(input.onKey('KeyF', () => {
      if (this.enabled) this.flyTo(new THREE.Vector3(0.2, 1.5, 4.2), 14.5, Math.PI * 0.14, Math.PI * 0.21);
    }));
  }

  /** 平滑飞入指定机位 */
  flyTo(target: THREE.Vector3, radius: number, theta: number, phi: number) {
    this.goalTarget.copy(target);
    this.goalRadius = radius;
    this.goalTheta = theta;
    this.goalPhi = THREE.MathUtils.clamp(phi, this.minPhi, this.maxPhi);
  }

  update(dt = 0.016) {
    if (!this.enabled) return;

    // 灵敏跟手的键盘环绕（WASD / 方向键 / Q E）
    const rotSpeed = 1.85 * dt;
    if (this.input.isDown('ArrowLeft') || this.input.isDown('KeyA')) this.goalTheta -= rotSpeed;
    if (this.input.isDown('ArrowRight') || this.input.isDown('KeyD')) this.goalTheta += rotSpeed;
    if (this.input.isDown('ArrowUp') || this.input.isDown('KeyW')) {
      this.goalRadius = Math.max(this.minR, this.goalRadius - 15 * dt);
    }
    if (this.input.isDown('ArrowDown') || this.input.isDown('KeyS')) {
      this.goalRadius = Math.min(this.maxR, this.goalRadius + 15 * dt);
    }
    if (this.input.isDown('KeyQ')) this.goalPhi = Math.min(this.maxPhi, this.goalPhi + 1.15 * dt);
    if (this.input.isDown('KeyE')) this.goalPhi = Math.max(this.minPhi, this.goalPhi - 1.15 * dt);

    // 轻快顺滑的高响应阻尼
    const k = 1 - Math.exp(-15 * dt);
    this.target.lerp(this.goalTarget, k);
    this.radius += (this.goalRadius - this.radius) * k;
    this.theta += (this.goalTheta - this.theta) * k;
    this.phi += (this.goalPhi - this.phi) * k;

    const y = this.target.y + this.radius * Math.sin(this.phi);
    const r = this.radius * Math.cos(this.phi);
    this.engine.camera.position.set(
      this.target.x + r * Math.sin(this.theta),
      y,
      this.target.z + r * Math.cos(this.theta),
    );
    this.engine.camera.lookAt(this.target);
  }
}
