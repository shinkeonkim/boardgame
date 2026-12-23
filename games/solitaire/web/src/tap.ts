import type { BoardView, Target } from '@bg/solitaire-engine';

/** 누른 카드가 어디 있었나 (줄이면 몇 번째 줄의 몇 번째 카드부터) */
export type Pick = { id: string; from: 'waste' | 'tab' | 'found'; pile?: number; index?: number };

/**
 * 카드를 한 번 누르면 갈 곳: 기초 더미 → 카드가 있는 줄(왼쪽부터) → 빈 줄.
 * 빈 줄로는 밑에 무언가를 드러낼 때만 간다 — 이미 줄 맨 아래에 있는 K를 다른 빈 줄로 옮기는 건 아무 뜻이 없다.
 * 놓을 곳이 없으면 null.
 */
export function tapTarget(b: BoardView, p: Pick, options: readonly Target[]): Target | null {
  if (options.includes('f')) return 'f';
  const tabs = options.filter((t): t is `t${number}` => t !== 'f');
  const filled = tabs.find((t) => b.tab[Number(t.slice(1))]?.length);
  if (filled) return filled;
  if (p.from === 'tab' && p.index === 0) return null;
  return tabs[0] ?? null;
}
