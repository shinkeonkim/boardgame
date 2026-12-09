import { expect, it } from 'vitest';
import { canSwap, colorOf, game, winningPath } from './index';

it('connects only adjacent hexes, in each color’s goal direction', () => {
  const cells = Array<number>(9).fill(-1);
  [2, 4, 6].forEach((i) => cells[i] = 0);
  expect(winningPath(cells, 3, 0)).toEqual([2, 4, 6]);
  expect(winningPath(cells, 3, 1)).toEqual([]);
  cells.fill(-1);
  [0, 4, 8].forEach((i) => cells[i] = 0);
  expect(winningPath(cells, 3, 0)).toEqual([]);
  cells.fill(-1);
  [6, 4, 2].forEach((i) => cells[i] = 1);
  expect(winningPath(cells, 3, 1)).toEqual([6, 4, 2]);
});

it('keeps the opening stone in place when swapping seats exactly once', () => {
  const s = game.newMatch(game.defaultConfig, 2, () => 0);
  expect(() => game.applyMove(s, 0, { type: 'swap' })).toThrow();
  game.applyMove(s, 0, { type: 'place', cell: 18 });
  expect(canSwap(s)).toBe(true);
  game.applyMove(s, 1, { type: 'swap' });
  expect(s.cells[18]).toBe(0);
  expect(s.turn).toBe(0);
  expect(colorOf(s, 0)).toBe(1);
  expect(() => game.applyMove(s, 0, { type: 'swap' })).toThrow();
  expect(() => game.applyMove(s, 0, { type: 'place', cell: 18 })).toThrow();
  game.applyMove(s, 0, { type: 'place', cell: 19 });
  expect(s.cells[19]).toBe(1);
});

it('closes the swap window when the second player places a stone', () => {
  const s = game.newMatch(game.defaultConfig, 2, () => 0);
  expect(() => game.applyMove(s, 1, { type: 'place', cell: 0 })).toThrow();
  game.applyMove(s, 0, { type: 'place', cell: 0 });
  game.applyMove(s, 1, { type: 'place', cell: 1 });
  expect(canSwap(s)).toBe(false);
  expect(colorOf(s, 0)).toBe(0);
  expect(() => game.applyMove(s, 0, { type: 'swap' })).toThrow();
});

it('ends on connection and alternates starting seats across rounds on every size', () => {
  for (const size of [7, 9, 11] as const) {
    const s = game.newMatch({ ...game.defaultConfig, size, rounds: 2 }, 2, () => 0);
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < s.cells.length && s.status === 'playing'; i++) {
        game.applyMove(s, s.turn, game.autoMove(s, s.turn));
      }
      expect(s.path.length).toBeGreaterThanOrEqual(size);
      expect(s.winners).toHaveLength(round + 1);
      expect(s.status).toBe(round === 0 ? 'round-over' : 'match-over');
      expect(() => game.applyMove(s, s.turn, { type: 'place', cell: 0 })).toThrow();
      if (round === 0) {
        game.startNextRound(s, () => 0);
        expect(s.turn).toBe(1);
        expect(s.cells.every((cell) => cell === -1)).toBe(true);
      }
    }
  }
});
