import { expect, test } from 'vitest';
import { areaScore, game, type Move } from './index';

const fresh = () => game.newMatch({}, 2, Math.random);
type State = ReturnType<typeof fresh>;
function put(s: State, point: number) {
  game.applyMove(s, s.turn, { type: 'place', point, revision: s.revision });
}
function act(s: State, seat: number, type: 'pass' | 'confirm' | 'resume') {
  game.applyMove(s, seat, { type, revision: s.revision });
}

test('capture, immediate ko, and earlier whole-board positions remain illegal after play resumes', () => {
  const s = fresh();
  for (const point of [1, 18, 9, 20, 11, 28, 70, 10, 19]) put(s, point);
  expect(s.board[10]).toBe(0);
  expect(s.captures).toEqual([1, 0]);
  expect(() => put(s, 10)).toThrow('앞서 나온 판');
  expect(game.viewFor(s, 1).legal).not.toContain(10);
  act(s, 1, 'pass');
  act(s, 0, 'pass');
  expect(s.phase).toBe('score');
  act(s, 1, 'resume');
  expect(s.turn).toBe(1);
  expect(() => put(s, 10)).toThrow('앞서 나온 판');
  expect(game.viewFor(s, -1)).not.toHaveProperty('history');
});

test('self-capture and occupied points are rejected, and placing breaks the pass streak', () => {
  const s = fresh();
  put(s, 1);
  put(s, 80);
  put(s, 9);
  expect(() => put(s, 0)).toThrow('활로');
  expect(() => put(s, 1)).toThrow('빈 교차점');
  act(s, 1, 'pass');
  put(s, 20);
  act(s, 1, 'pass');
  expect(s.phase).toBe('play');
});

test('area scoring counts the corner, neutral region and komi; dead groups reset confirmation', () => {
  const s = fresh();
  for (const point of [1, 80, 9, 79]) put(s, point);
  expect(areaScore(s.board, [])).toMatchObject({ stones: [2, 2], territory: [1, 0], totals: [3, 9.5] });
  act(s, 0, 'pass');
  act(s, 1, 'pass');
  const stale: Move = { type: 'confirm', revision: s.revision };
  act(s, 0, 'confirm');
  expect(s.confirmed).toEqual([true, false]);
  game.applyMove(s, 1, { type: 'mark', point: 80, revision: s.revision });
  expect(s.dead.sort()).toEqual([79, 80]);
  expect(s.confirmed).toEqual([false, false]);
  expect(s.score?.totals).toEqual([81, 7.5]);
  expect(() => game.applyMove(s, 0, stale)).toThrow();
  game.applyMove(s, 0, { type: 'mark', point: 79, revision: s.revision });
  expect(s.dead).toEqual([]);
  act(s, 1, 'confirm');
  act(s, 0, 'confirm');
  expect(game.status(s)).toBe('match-over');
  expect(game.totals(s)).toEqual([3, 9.5]);
});

test('stand-in moves finish the count instead of resuming play', () => {
  const s = fresh();
  for (const point of [1, 80, 9, 79]) put(s, point);
  act(s, 0, 'pass');
  act(s, 1, 'pass');
  expect(game.actors!(s)).toEqual([0, 1]);
  game.applyMove(s, 0, { type: 'mark', point: 80, revision: s.revision });
  act(s, 1, 'confirm');
  expect(game.actors!(s)).toEqual([0]);
  // 접속이 끊긴 흑을 대신 진행: 계가를 확인하고 끝난다 (계속 두기로 되돌리지 않는다)
  game.applyMove(s, 0, game.autoMove(s, 0));
  expect(game.status(s)).toBe('match-over');
  expect(game.totals(s)).toEqual([81, 7.5]);
});

test('two default bots reach the end of the match', () => {
  const s = fresh();
  for (let guard = 0; guard < 10 && game.status(s) === 'playing'; guard++) {
    for (const seat of game.actors!(s)) game.applyMove(s, seat, game.autoMove(s, seat));
  }
  expect(game.status(s)).toBe('match-over');
});
