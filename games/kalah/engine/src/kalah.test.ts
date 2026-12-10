import { expect, test } from 'vitest';
import { game, pits, store, type State } from './index';

const fresh = () => game.newMatch({}, 2, Math.random);
function move(s: State, pit: number) {
  game.applyMove(s, s.turn, { type: 'sow', pit, revision: s.revision });
}

test('seeds are conserved, an own store landing retains the turn, and stale moves are rejected', () => {
  const s = fresh();
  expect(s.board).toEqual([4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0]);
  expect(() => move(s, 7)).toThrow();
  move(s, 2);
  expect(s.turn).toBe(0);
  expect(s.event).toMatchObject({ extra: true, last: 6 });
  expect(s.board[6]).toBe(1);
  expect(() => game.applyMove(s, 0, { type: 'sow', pit: 3, revision: 0 })).toThrow();
  expect(() => move(s, 2)).toThrow();
  move(s, 5);
  expect(s.turn).toBe(1);
  expect(s.board[13]).toBe(0);
});

test.each([0, 4])('capture requires seeds in the opposite pit (%i)', (opposite) => {
  const s = fresh();
  s.board = [1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, opposite, 0, 0];
  move(s, 0);
  expect(s.event?.captured).toBe(opposite ? opposite + 1 : 0);
  expect(s.board[6]).toBe(opposite ? opposite + 1 : 0);
  expect(s.board[1]).toBe(opposite ? 0 : 1);
  expect(s.board[11]).toBe(0);
});

test('passing around the board skips the opponent store; the emptied side ends a bonus move', () => {
  const s = fresh();
  s.board = [0, 0, 0, 0, 0, 10, 0, 0, 0, 0, 0, 0, 3, 5];
  move(s, 5);
  expect(s.board[13]).toBe(5);
  expect(s.board[0]).toBe(1);
  s.board = [0, 0, 0, 0, 0, 1, 23, 2, 0, 0, 0, 0, 0, 22];
  s.turn = 0;
  move(s, 5);
  expect(s.over).toBe(true);
  expect(s.event).toMatchObject({ extra: false, swept: [0, 2] });
  expect(game.totals(s)).toEqual([24, 24]);
});

test('two bots finish with all 48 seeds in the stores', () => {
  const s = fresh();
  for (let i = 0; i < 400 && !s.over; i++) {
    game.applyMove(s, s.turn, game.autoMove(s, s.turn));
    expect(s.board.reduce((sum, n) => sum + n, 0)).toBe(48);
  }
  expect(s.over).toBe(true);
  expect([0, 1].flatMap(pits).every((i) => s.board[i] === 0)).toBe(true);
  expect(s.board[store(0)] + s.board[store(1)]).toBe(48);
});
