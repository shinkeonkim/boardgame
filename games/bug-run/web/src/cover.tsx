import { LAYOUT, crawl, type Gate } from '@bg/bug-run-engine';
import { Board } from './Board';

/** 표지: 실제 판 — 벌레가 오른쪽 아래 함정 쪽으로 가는 길 */
export function Cover() {
  const rots = [1, 0, 2, 3, 1, 0, 1, 0, 1, 0, 1, 0, 2, 3, 1, 0];
  const gates: Gate[] = LAYOUT.map((g, i) => ({ ...g, rot: rots[i] }));
  const owners = [0, 1, 2, 3];
  const bug = { x: 4, y: 3, d: 2 as const, pref: 1 as const };
  const c = crawl(gates, owners, bug, 10);
  return <div className="br-cover wood-board"><Board gates={gates} bug={bug} owners={owners} tokens={[2, 1, 3, 0]} path={c.path} pathTone="strong" label="벌레 몰이 표지" /></div>;
}
