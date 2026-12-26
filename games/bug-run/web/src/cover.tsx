import { LAYOUT, type Gate } from '@bg/bug-run-engine';
import { Board } from './Board';

/** 표지: 실제 판 — 돌아다니던 벌레가 오른쪽 아래 함정 가까이 */
export function Cover() {
  const rots = [1, 0, 2, 3, 1, 0, 1, 0, 1, 0, 1, 0, 2, 3, 1, 0];
  const gates: Gate[] = LAYOUT.map((g, i) => ({ ...g, rot: rots[i] }));
  return <div className="br-cover wood-board">
    <Board gates={gates} bug={{ x: 5, y: 5, d: 1 }} bugAngle={30} owners={[0, 1, 2, 3]} tokens={[2, 1, 2, 0]} label="벌레 몰이 표지" />
  </div>;
}
