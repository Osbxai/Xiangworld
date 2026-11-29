export class Input {
  keys = new Set<string>();
  mouse = { x: 0, y: 0, ndcX: 0, ndcY: 0, down: false, rightDown: false };
  /** true 当本次事件未被 UI 消费（点在 canvas 上） */
  private handlers: Array<(e: MouseEvent) => void> = [];
  /** pointerdown 是否发生在 canvas 上（过滤 UI 按钮误触发） */
  downOnCanvas = false;

  constructor(public canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      this.mouse.ndcX = (this.mouse.x / r.width) * 2 - 1;
      this.mouse.ndcY = -((this.mouse.y / r.height) * 2 - 1);
      for (const h of this.handlers) h(e);
    });
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 0) this.mouse.down = true;
      if (e.button === 2) this.mouse.rightDown = true;
      this.downOnCanvas = true;
      for (const h of this.handlers) h(e);
    });
    window.addEventListener('pointerup', (e) => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.rightDown = false;
      if (!this.downOnCanvas) return;
      this.downOnCanvas = false;
      // pointerup 可能在 canvas 外结束，也要通知编辑器等监听者
      for (const h of this.handlers) h(e);
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas = canvas;
  }

  onPointer(fn: (e: MouseEvent) => void) {
    this.handlers.push(fn);
  }

  isDown(code: string) {
    return this.keys.has(code);
  }

  /** 仅在 keydown 一次性触发 */
  onKey(code: string, fn: () => void): () => void {
    const h = (e: KeyboardEvent) => {
      if (e.code === code && !e.repeat) fn();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }
}
