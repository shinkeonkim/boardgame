import type { View } from '@bg/go-nine-engine';
import { Board } from './Game';

/** 표지: 실제 9×9 판 — 귀에서 집을 다투는 흑백 */
export function Cover() {
  const board = Array(81).fill(0);
  const put = (x: number, y: number, s: 1 | 2) => (board[y * 9 + x] = s);
  [[2, 2], [3, 2], [2, 3], [4, 3], [3, 5], [6, 2], [5, 4], [4, 6], [6, 6]].forEach(([x, y]) => put(x, y, 1));
  [[3, 3], [4, 2], [5, 3], [4, 4], [3, 4], [6, 4], [5, 5], [2, 6]].forEach(([x, y]) => put(x, y, 2));
  const state = { board, phase: 'play', last: 6 * 9 + 6, legal: [], dead: [], score: null } as unknown as View;
  return <div className="go-cover"><Board state={state} placing={false} marking={false} onPoint={() => {}} /></div>;
}
