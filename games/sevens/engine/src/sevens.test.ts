import { expect, test } from 'vitest';
import { game } from './index';

function random(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
}

test.each([3, 4])('%i seats deal the full deck privately and finish two rounds', (players) => {
  const rng = random(42);
  const state = game.newMatch({ rounds: 2, turnTimerSec: 0 }, players, rng);
  expect(state.hands.flat()).toHaveLength(52);
  expect(new Set(state.hands.flat().map(({ id }) => id)).size).toBe(52);
  expect(state.hands.map((hand) => hand.length).sort()).toEqual(players === 3 ? [17, 17, 18] : [13, 13, 13, 13]);
  expect(game.viewFor(state, -1)).not.toHaveProperty('hands');
  expect(game.viewFor(state, -1).hand).toEqual([]);
  expect(game.viewFor(state, -1).legal).toEqual([]);
  expect(state.turn).toBe((state.dealer + 1) % players);
  let passes = 0;
  for (let round = 1; round <= 2; round++) {
    for (let i = 0; state.status === 'playing' && i < 52 * players; i++) {
      const seat = state.turn;
      const move = game.autoMove!(state, seat);
      if (move.type === 'play') {
        expect(() => game.applyMove(state, seat, { type: 'pass' })).toThrow();
        expect(() => game.applyMove(state, (seat + 1) % players, move)).toThrow();
      } else {
        passes++;
        expect(game.viewFor(state, seat).legal).toEqual([]);
      }
      game.applyMove(state, seat, move);
      if (state.status === 'playing') expect(state.turn).toBe((seat + 1) % players);
    }
    expect(state.status).toBe(round === 1 ? 'round-over' : 'match-over');
    expect(state.hands[state.winners[round - 1]]).toEqual([]);
    expect(state.winners).toHaveLength(round);
    if (round === 1) {
      const dealer = state.dealer;
      game.startNextRound(state, rng);
      expect(state.dealer).toBe((dealer + 1) % players);
      expect(state.spans).toEqual([null, null, null, null]);
    }
  }
  expect(passes).toBeGreaterThan(0);
});
