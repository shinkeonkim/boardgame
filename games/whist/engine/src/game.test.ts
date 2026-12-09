import { expect, it } from 'vitest';
import { game, legalCards, teamOf, trickWinner, viewFor, type Card, type Suit } from './index';

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
const card = (suit: Suit, rank: number): Card => ({ id: `${suit}-${rank}`, suit, rank });

it('deals 52 distinct cards and shows only their own hand and the dealer’s last card', () => {
  const s = game.newMatch(game.defaultConfig, 4, seeded(9));
  expect(s.hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
  expect(new Set(s.hands.flat().map((c) => c.id)).size).toBe(52);
  expect(s.hands[s.dealer].at(-1)).toEqual(s.indicator);
  expect(s.trump).toBe(s.indicator!.suit);
  expect(viewFor(s, -1).hand).toEqual([]);
  for (let i = 0; i < 4; i++) {
    expect(viewFor(s, i).hand).toEqual(s.hands[i]);
    expect(viewFor(s, i)).not.toHaveProperty('hands');
  }
  expect(() => game.applyMove(s, s.dealer, game.autoMove(s, s.turn))).toThrow();
  for (let i = 0; i < 4; i++) {
    expect(s.indicator).not.toBeNull();
    game.applyMove(s, s.turn, game.autoMove(s, s.turn));
  }
  expect(s.indicator).toBeNull();
  expect(s.turn).toBe(s.lastTrick!.winner);
});

it('requires following suit and compares trump, lead suit, and ace in the correct order', () => {
  const s = game.newMatch(game.defaultConfig, 4, seeded(9));
  s.turn = 1;
  s.trick = [{ seat: 0, card: card(0, 1) }];
  s.hands[1] = [card(0, 2), card(1, 2)];
  expect(legalCards(s, 1)).toEqual([card(0, 2)]);
  expect(() => game.applyMove(s, 1, { type: 'play', card: '1-2' })).toThrow();
  const plays = [{ seat: 0, card: card(0, 1) }, { seat: 1, card: card(0, 13) }, { seat: 2, card: card(1, 2) }, { seat: 3, card: card(2, 1) }];
  expect(trickWinner(plays, 1)).toBe(2);
  expect(trickWinner(plays, 3)).toBe(0);
});

it('awards only tricks beyond six and rotates the dealer until a team reaches the target', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const rng = seeded(seed);
    const s = game.newMatch(game.defaultConfig, 4, rng);
    for (let round = 0; round < 10 && s.status !== 'match-over'; round++) {
      const before = [...s.scores];
      for (let i = 0; i < 52; i++) game.applyMove(s, s.turn, game.autoMove(s, s.turn));
      expect(s.taken[0] + s.taken[1]).toBe(13);
      expect(s.hands.every((h) => !h.length)).toBe(true);
      expect(s.scores).toEqual(s.taken.map((n, team) => before[team] + Math.max(0, n - 6)));
      expect(game.totals(s)).toEqual([0, 1, 2, 3].map((seat) => s.scores[teamOf(seat)]));
      if (s.status === 'round-over') {
        const dealer = s.dealer;
        game.startNextRound(s, rng);
        expect(s.dealer).toBe((dealer + 1) % 4);
      }
    }
    expect(s.status).toBe('match-over');
  }
});
