import { expect, test } from 'vitest';
import { game } from './index';

function seeded(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
}

test.each([3, 10, 12])('%i seats finish a full match in order, skipping empty lives', (players) => {
  const rng = seeded(91 + players);
  const state = game.newMatch({}, players, rng);
  for (let round = 1; round <= 3 * players - 1; round++) {
    expect(game.viewFor(state, -1).cards).toEqual(Array(players).fill(null));
    expect(game.viewFor(state, -1)).not.toHaveProperty('deckCard');
    const active = state.lives.flatMap((life, seat) => life ? [seat] : []);
    const dealt = state.cards.filter(Boolean);
    expect(dealt).toHaveLength(active.length);
    expect(new Set([...dealt, state.deckCard].map((card) => JSON.stringify(card))).size).toBe(active.length + 1);
    const turns: number[] = [];
    for (let i = 0; i < active.length; i++) {
      const seat = state.turn;
      turns.push(seat);
      expect(() => game.applyMove(state, seat, { type: 'swap', round: round - 1 })).toThrow();
      game.applyMove(state, seat, game.autoMove!(state, seat));
    }
    expect(turns.at(-1)).toBe(state.dealer);
    expect(turns.slice().sort((a, b) => a - b)).toEqual(active);
    expect(state.lowest).toEqual(active.filter((seat) =>
      state.cards[seat]!.rank === Math.min(...active.map((s) => state.cards[s]!.rank))));
    if (game.status(state) === 'match-over') break;
    const dealer = state.dealer;
    game.startNextRound(state, rng);
    expect(state.lives[state.dealer]).toBeGreaterThan(0);
    expect(state.dealer).not.toBe(dealer);
  }
  expect(game.status(state)).toBe('match-over');
  expect(state.winners).toEqual(state.lives.flatMap((life, seat) => life ? [seat] : []));
});

test('Kings block both types of exchange and only the neighbor King becomes public', () => {
  const state = game.newMatch({}, 3, seeded(9));
  state.dealer = 2;
  state.turn = 0;
  const king = { suit: 1, rank: 13 };
  state.cards = [{ suit: 0, rank: 1 }, king, { suit: 0, rank: 12 }];
  state.deckCard = { suit: 3, rank: 13 };
  game.applyMove(state, 0, { type: 'swap', round: 1 });
  expect(state.latest).toEqual({ type: 'king', seat: 0, target: 1 });
  expect(game.viewFor(state, -1).cards).toEqual([null, king, null]);
  game.applyMove(state, 1, { type: 'swap', round: 1 });
  expect(game.viewFor(state, -1).cards).toEqual([null, null, king]);
  game.applyMove(state, 2, { type: 'swap', round: 1 });
  expect(state.latest).toEqual({ type: 'king', seat: 2, target: null });
  expect(state.cards[2]).toBe(king);
  expect(state.lives).toEqual([2, 3, 3]);
});

test('ties deduct a life from each lowest player, with joint winners on the last life', () => {
  const state = game.newMatch({}, 3, seeded(9));
  state.turn = state.dealer = 2;
  state.cards = [{ suit: 0, rank: 1 }, { suit: 1, rank: 1 }, { suit: 0, rank: 2 }];
  game.applyMove(state, 2, { type: 'keep', round: 1 });
  expect(state.lives).toEqual([2, 2, 3]);
  state.lives = [1, 1, 0];
  state.cards[2] = null;
  state.turn = state.dealer = 1;
  state.status = 'playing';
  game.applyMove(state, 1, { type: 'keep', round: 1 });
  expect(state.status).toBe('match-over');
  expect(state.lives).toEqual([1, 1, 0]);
  expect(state.winners).toEqual([0, 1]);
});
