import { describe, expect, it } from 'vitest';
import type { BoardView, Card } from '@bg/solitaire-engine';
import { tapTarget } from './tap';

const c = (suit: number, rank: number, up = true) => ({ id: `${suit}-${rank}`, suit, rank, up });
const board = (tab: ReturnType<typeof c>[][], waste: Card[] = []): BoardView => ({ tab, waste, found: [0, 0, 0, 0], stock: 0 });

describe('한 번 누르기로 갈 곳', () => {
  it('기초 더미로 갈 수 있으면 기초 더미가 먼저', () => {
    expect(tapTarget(board([[c(0, 1)], [c(1, 2)]]), { id: '0-1', from: 'tab', pile: 0, index: 0 }, ['t1', 'f'])).toBe('f');
  });
  it('카드가 있는 줄이 빈 줄보다 먼저 (왼쪽부터)', () => {
    const b = board([[], [c(1, 9)], [c(3, 9)], [c(2, 6, false), c(0, 8)]]);
    expect(tapTarget(b, { id: '0-8', from: 'tab', pile: 3, index: 1 }, ['t0', 't1', 't2'])).toBe('t1');
  });
  it('밑에 뒤집힌 카드가 있는 K는 빈 줄로 간다', () => {
    const b = board([[], [c(2, 4, false), c(0, 13)]]);
    expect(tapTarget(b, { id: '0-13', from: 'tab', pile: 1, index: 1 }, ['t0'])).toBe('t0');
  });
  it('버린 더미의 K도 빈 줄로 간다', () => {
    expect(tapTarget(board([[]], [{ id: '0-13', suit: 0, rank: 13 }]), { id: '0-13', from: 'waste' }, ['t0'])).toBe('t0');
  });
  it('이미 줄 맨 아래에 있는 K는 다른 빈 줄로 옮기지 않는다', () => {
    const b = board([[], [c(0, 13), c(1, 12)]]);
    expect(tapTarget(b, { id: '0-13', from: 'tab', pile: 1, index: 0 }, ['t0'])).toBeNull();
  });
  it('놓을 곳이 없으면 null', () => {
    expect(tapTarget(board([[c(0, 5)]]), { id: '0-5', from: 'tab', pile: 0, index: 0 }, [])).toBeNull();
  });
});
