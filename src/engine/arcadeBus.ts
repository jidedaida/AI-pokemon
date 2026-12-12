/** 仿真游艺机物理控制台事件总线（串联大圆盘、L/R 三角键、3 条蓝色卡槽与各游戏界面） */
export type ArcadeButtonId = 'LEFT' | 'RIGHT' | 'BTN_A' | 'BTN_B' | 'SLOT_1' | 'SLOT_2' | 'SLOT_3';

type Listener = (btn: ArcadeButtonId) => void;

const listeners = new Set<Listener>();

export function subscribeArcadeButton(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function emitArcadeButton(btn: ArcadeButtonId): void {
  listeners.forEach((fn) => fn(btn));
}
