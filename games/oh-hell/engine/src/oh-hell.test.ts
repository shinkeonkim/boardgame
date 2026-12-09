import { expect, test } from 'vitest';
import { game, trickWinner, type Card } from './index';

function random(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
}

test.each([3, 4])('%i seats run the full deal schedule, enforcing bids and calculating cumulative scores', (players) => {
  const rng = random(93);
  const state = game.newMatch({ rounds: 5, turnTimerSec: 0 }, players, rng);
  const totals = Array(players).fill(0);
  for (const size of [1, 2, 3, 2, 1]) {
    expect(state.hands.map((hand) => hand.length)).toEqual(Array(players).fill(size));
    expect(new Set([...state.hands.flat(), state.indicator].map((card) => card.id)).size).toBe(size * players + 1);
    expect(game.viewFor(state, -1)).not.toHaveProperty('hands');
    expect(game.viewFor(state, -1).hand).toEqual([]);
    expect(game.viewFor(state, -1).legalBids).toEqual([]);
    const first = (state.dealer + 1) % players;
    expect(state.turn).toBe(first);
    expect(() => game.applyMove(state, state.dealer, { type: 'bid', bid: 0 })).toThrow();
    for (let i = 1; i < players; i++) game.applyMove(state, state.turn, { type: 'bid', bid: 0 });
    expect(state.turn).toBe(state.dealer);
    expect(() => game.applyMove(state, state.dealer, { type: 'bid', bid: size })).toThrow();
    game.applyMove(state, state.dealer, { type: 'bid', bid: 0 });
    expect(state.turn).toBe(first);
    for (let i = 0; i < players * size; i++) {
      const seat = state.turn;
      game.applyMove(state, seat, game.autoMove!(state, seat));
      if (state.trick.length === 0) expect(state.turn).toBe(state.lastTrick?.winner);
    }
    const result = state.results.at(-1)!;
    expect(result.taken.reduce((sum, count) => sum + count, 0)).toBe(size);
    expect(result.points).toEqual(result.taken.map((count) => count === 0 ? 10 : 0));
    result.points.forEach((points, i) => { totals[i] += points; });
    expect(game.totals(state)).toEqual(totals);
    if (state.round < 5) {
      const dealer = state.dealer;
      expect(game.status(state)).toBe('round-over');
      game.startNextRound(state, rng);
      expect(state.dealer).toBe((dealer + 1) % players);
    }
  }
  expect(game.status(state)).toBe('match-over');
});

test('following suit takes priority, and winner uses trump then lead with ace high', () => {
  const state = game.newMatch({ rounds: 3, turnTimerSec: 0 }, 3, random(17));
  const card = (suit: Card['suit'], rank: number) => ({ id: `${suit}-${rank}`, suit, rank });
  const lead = { seat: 0, card: card(1, 9) };
  state.phase = 'play';
  state.turn = 1;
  state.trick = [lead];
  const follow = card(1, 1);
  const trump = card(3, 2);
  state.hands[1] = [follow, trump];
  expect(game.viewFor(state, 1).legal).toEqual([follow.id]);
  expect(() => game.applyMove(state, 1, { type: 'play', card: trump.id })).toThrow();
  expect(trickWinner([lead, { seat: 1, card: follow }, { seat: 2, card: card(2, 13) }], 3)).toBe(1);
  expect(trickWinner([lead, { seat: 1, card: follow }, { seat: 2, card: trump }], 3)).toBe(2);
});
