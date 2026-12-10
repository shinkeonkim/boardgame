import type { State } from '@bg/hex-engine';
import { Board } from './Game';

/** 표지: 실제 판 — 위아래를 이은 주황 길과 막으려던 파랑 */
export function Cover() {
  const size = 7;
  const cells = Array(size * size).fill(-1);
  const path = [3, 9, 16, 22, 29, 35, 42].map((i) => i);
  path.forEach((i) => (cells[i] = 0));
  [10, 17, 23, 30, 15, 28, 36].forEach((i) => (cells[i] = 1));
  const state = { config: { size }, cells, path } as unknown as State;
  return <div className="hex-cover"><Board state={state} enabled={false} onPlace={() => {}} /></div>;
}
