import { expect, it } from 'vitest';
import { boxEdges, game, roundScores } from './index';

it('awards both adjacent boxes and keeps the turn after a shared edge', () => {
  const s = game.newMatch(game.defaultConfig, 2, () => 0);
  const left = boxEdges(4, 0);
  const right = boxEdges(4, 1);
  const shared = left.find((edge) => right.includes(edge))!;
  for (const edge of new Set([...left, ...right])) if (edge !== shared) {
    game.applyMove(s, s.turn, { edge });
  }
  const seat = s.turn;
  game.applyMove(s, seat, { edge: shared });
  expect(roundScores(s)[seat]).toBe(2);
  expect(s.turn).toBe(seat);
  expect(() => game.applyMove(s, seat, { edge: shared })).toThrow();
});

it('finishes each board size using legal moves and preserves totals into the next round', () => {
  for (const size of [3, 4] as const) {
    const s = game.newMatch({ ...game.defaultConfig, rounds: 2, size }, 2, () => 0);
    for (let i = 0; i < s.edges.length; i++) game.applyMove(s, s.turn, game.autoMove(s, s.turn));
    expect(s.status).toBe('round-over');
    expect(game.totals(s).reduce((a, b) => a + b)).toBe(size * size);
    game.startNextRound(s, () => 0);
    expect(s.turn).toBe(1);
    expect(s.boxes.every((owner) => owner === -1)).toBe(true);
    for (let i = 0; i < s.edges.length; i++) game.applyMove(s, s.turn, game.autoMove(s, s.turn));
    expect(s.status).toBe('match-over');
    expect(game.totals(s).reduce((a, b) => a + b)).toBe(2 * size * size);
  }
});
