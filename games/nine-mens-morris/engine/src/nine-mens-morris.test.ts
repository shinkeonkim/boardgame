import { expect, test } from 'vitest';
import { game, POINTS, type Move } from './index';

const fresh = () => game.newMatch({}, 2, Math.random);
type State = ReturnType<typeof fresh>;
const seedBoard = (s: State, black: number[], white: number[]) => {
  for (const i of black) s.board[i] = 1;
  for (const i of white) s.board[i] = 2;
};
const capture = (s: State, to: number) => game.applyMove(s, s.turn, { type: 'capture', to, revision: s.revision });
const slide = (s: State, from: number, to: number) => game.applyMove(s, s.turn, { type: 'slide', from, to, revision: s.revision });

test('double mills grant one capture, prioritizing stones outside mills', () => {
  const s = fresh();
  expect(new Set(POINTS.map(String)).size).toBe(24);
  seedBoard(s, [0, 2, 9, 17], [8, 15, 14, 20]);
  game.applyMove(s, 0, { type: 'place', to: 1, revision: 0 });
  expect(s.stage).toBe('capture');
  expect(game.viewFor(s, 0).legal.map((move) => move.to)).toEqual([20]);
  expect(game.viewFor(s, -1).legal).toEqual([]);
  expect(() => capture(s, 8)).toThrow();
  capture(s, 20);
  expect(s.stage).toBe('place');
  expect(s.turn).toBe(1);
  expect(() => capture(s, 8)).toThrow();
  s.stage = 'capture';
  s.turn = 0;
  expect(game.viewFor(s, 0).legal.map((move) => move.to)).toEqual([8, 14, 15]);
});

test('three stones can fly and four must follow a line', () => {
  const s = fresh();
  seedBoard(s, [0, 8, 16], [2, 6, 10, 20]);
  s.reserves = [0, 0];
  s.stage = 'slide';
  const flying: Move = { type: 'slide', from: 0, to: 4, revision: 0 };
  expect(game.viewFor(s, 0).legal).toContainEqual(flying);
  s.board[14] = 1;
  expect(() => game.applyMove(s, 0, flying)).toThrow();
  s.board[14] = 0;
  game.applyMove(s, 0, flying);
  expect(s.board[4]).toBe(1);
  expect(s.board[0]).toBe(0);
});

test('blocked player loses and repeat positions end in a draw', () => {
  const s = fresh();
  seedBoard(s, [1, 3, 5, 7, 8], [0, 2, 4, 6]);
  s.reserves = [0, 0];
  s.stage = 'slide';
  slide(s, 8, 9);
  expect(s).toMatchObject({ winner: 0, stage: 'done', reason: 'blocked' });

  const repeat = fresh();
  seedBoard(repeat, [0, 4, 8, 12], [2, 6, 16, 20]);
  repeat.reserves = [0, 0];
  repeat.stage = 'slide';
  repeat.positions[`0:${repeat.board.join('')}`] = 1;
  for (let i = 0; i < 2; i++) {
    for (const [from, to] of [[0, 1], [2, 3], [1, 0], [3, 2]]) slide(repeat, from, to);
  }
  expect(repeat).toMatchObject({ winner: null, stage: 'done', reason: 'repeat' });
});
