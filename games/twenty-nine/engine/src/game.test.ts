import { expect, it } from 'vitest';
import { game, legalCards, trickWinner, viewFor, type Card, type Suit } from './index';

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
const card = (suit: Suit, rank: number): Card => ({ id: `${suit}-${rank}`, suit, rank });
const fresh = () => game.newMatch(game.defaultConfig, 4, seeded(1));

it('forces dealer to 15 after the opening passes and redacts the stock, trump and other hands', () => {
  const s = fresh();
  expect(s.hands.map((hand) => hand.length)).toEqual([4, 4, 4, 4]);
  for (let i = 0; i < 3; i++) game.applyMove(s, s.turn, { type: 'pass' });
  expect(s.turn).toBe(s.dealer);
  expect(s.bid).toBe(15);
  game.applyMove(s, s.turn, { type: 'trump', suit: 2 });
  expect(s.hands.map((hand) => hand.length)).toEqual([8, 8, 8, 8]);
  expect(viewFor(s, s.bidder).trump).toBe(2);
  for (const seat of [-1, 0, 1, 2, 3].filter((i) => i !== s.bidder)) {
    const view = viewFor(s, seat);
    expect(view.trump).toBeNull();
    expect(view.hand).toEqual(s.hands[seat] ?? []);
    expect(view).not.toHaveProperty('hands');
    expect(view).not.toHaveProperty('stock');
  }
});

it('rejects wrong suits, requires a reveal on the first void, and applies trump in the revealing trick', () => {
  const s = fresh();
  const turn = s.turn;
  expect(() => game.applyMove(s, turn, { type: 'bid', points: 30 })).toThrow();
  game.applyMove(s, turn, { type: 'bid', points: 16 });
  expect(() => game.applyMove(s, s.turn, { type: 'bid', points: 16 })).toThrow();
  for (let i = 0; i < 3; i++) game.applyMove(s, s.turn, { type: 'pass' });
  game.applyMove(s, s.turn, { type: 'trump', suit: 2 });
  s.turn = 0;
  s.hands = [[card(0, 9)], [card(0, 7), card(2, 11)], [card(2, 7)], [card(0, 11)]];
  game.applyMove(s, 0, { type: 'play', card: '0-9' });
  expect(() => game.applyMove(s, 1, { type: 'reveal' })).toThrow();
  expect(() => game.applyMove(s, 1, { type: 'play', card: '2-11' })).toThrow();
  game.applyMove(s, 1, { type: 'play', card: '0-7' });
  expect(legalCards(s, 2)).toEqual([]);
  expect(() => game.applyMove(s, 2, { type: 'play', card: '2-7' })).toThrow();
  game.applyMove(s, 2, { type: 'reveal' });
  expect(viewFor(s, -1).trump).toBe(2);
  game.applyMove(s, 2, { type: 'play', card: '2-7' });
  game.applyMove(s, 3, { type: 'play', card: '0-11' });
  expect(s.turn).toBe(2);
  expect(trickWinner(s.lastTrick!.plays, null)).toBe(3);
});

it('awards 29 points per round, changes only the contract team, and terminates at the target', () => {
  const results = new Set<number>();
  for (let seed = 1; seed <= 15; seed++) {
    const rng = seeded(seed);
    const s = game.newMatch({ target: 3, turnTimerSec: 0 }, 4, rng);
    for (let i = 0; i < 256 && s.status !== 'match-over'; i++) {
      const before = [...s.scores];
      const dealer = s.dealer;
      for (let j = 0; j < 80 && s.status === 'playing'; j++) game.applyMove(s, s.turn, game.autoMove(s, s.turn));
      expect(s.tricks).toBe(8);
      expect(s.points[0] + s.points[1]).toBe(29);
      const contract = s.bidder % 2;
      const delta = s.points[contract] >= s.bid ? 1 : -1;
      expect(s.scores[contract]).toBe(before[contract] + delta);
      expect(s.scores[1 - contract]).toBe(before[1 - contract]);
      results.add(delta);
      if (s.status === 'round-over') {
        game.startNextRound(s, rng);
        expect(s.dealer).toBe((dealer + 1) % 4);
      }
    }
    expect(s.status).toBe('match-over');
    expect(s.scores.some((score) => Math.abs(score) === 3)).toBe(true);
  }
  expect([...results].sort()).toEqual([-1, 1]);
});
