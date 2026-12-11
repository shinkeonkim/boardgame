import type { View } from '@bg/nine-mens-morris-engine';
import { Board } from './Game';

/** 표지: 실제 판 — 한 줄 세 개(밀)를 막 만든 초록 */
export function Cover() {
  const board = Array(24).fill(0);
  [0, 1, 2, 9, 20].forEach((p) => (board[p] = 1));
  [4, 7, 13, 18, 22].forEach((p) => (board[p] = 2));
  const g = { board, stage: 'slide', revision: 0, turn: 0, last: 2 } as unknown as View;
  return <div className="mm-cover"><Board g={g} legal={[]} submit={() => {}} /></div>;
}
