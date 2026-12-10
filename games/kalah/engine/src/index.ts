import { RuleError, type EmoteDef, type GameModule } from '@bg/core';

export const EXTRA_EMOTES: EmoteDef[] = [];
type Seat = 0 | 1;
export type Config = Record<string, never>;
export type Move = { type: 'sow'; pit: number; revision: number };
type Event = { pit: number; last: number; captured: number; extra: boolean; swept: number[] };
export type State = { board: number[]; turn: Seat; revision: number; over: boolean; event: Event | null };

export const pits = (seat: number) => Array.from({ length: 6 }, (_, i) => seat * 7 + i);
export const store = (seat: number) => seat * 7 + 6;
const other = (seat: Seat): Seat => seat === 0 ? 1 : 0;
const isPit = (i: unknown): i is number => typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < 13 && i !== 6;

function sow(s: State, pit: number): State {
  const seat = s.turn;
  const board = [...s.board];
  const mine = store(seat);
  const theirs = store(other(seat));
  let last = pit;
  const count = board[pit];
  board[pit] = 0;
  for (let i = 0; i < count; i++) {
    last = (last + 1) % board.length;
    if (last === theirs) last = (last + 1) % board.length;
    board[last]++;
  }
  let captured = 0;
  const opposite = 12 - last;
  if (pits(seat).includes(last) && board[last] === 1 && board[opposite] > 0) {
    captured = board[opposite] + 1;
    board[mine] += captured;
    board[last] = board[opposite] = 0;
  }
  const sides = [pits(0), pits(1)];
  const remaining = sides.map((row) => row.reduce((sum, i) => sum + board[i], 0));
  const over = remaining.includes(0);
  const swept = over ? remaining : [0, 0];
  if (over) {
    sides.forEach((row, owner) => {
      board[store(owner)] += swept[owner];
      for (const i of row) board[i] = 0;
    });
  }
  const extra = !over && last === mine;
  return {
    board, turn: extra || over ? seat : other(seat), revision: s.revision + 1, over,
    event: { pit, last, captured, extra, swept },
  };
}

export const game: GameModule<Config, State, Move, State> = {
  id: 'kalah', players: { min: 2, max: 2 }, defaultConfig: {},
  sanitizeConfig: () => ({}),
  validateConfig: (_, players) => players === 2 ? [] : ['칼라는 두 명이 해요'],
  lobbySummary: () => ({ text: '2명 · 구멍 6개씩 · 씨앗 48개', warnings: [], info: {} }),
  turnTimerSec: () => 0,
  newMatch(_, players) {
    if (players !== 2) throw new RuleError('칼라는 두 명이 해요');
    return { board: Array.from({ length: 14 }, (_, i) => i % 7 === 6 ? 0 : 4), turn: 0, revision: 0, over: false, event: null };
  },
  isMove(m): m is Move {
    return !!m && typeof m === 'object' && 'type' in m && m.type === 'sow' &&
      'pit' in m && isPit(m.pit) && 'revision' in m && Number.isInteger(m.revision);
  },
  applyMove(s, seat, move) {
    if (s.over || seat !== s.turn || move.revision !== s.revision) throw new RuleError('현재 내 차례의 구멍을 골라 주세요');
    if (!pits(seat).includes(move.pit) || !s.board[move.pit]) throw new RuleError('내 쪽에서 씨앗이 든 구멍을 골라 주세요');
    Object.assign(s, sow(s, move.pit));
  },
  autoMove(s) {
    const candidates = pits(s.turn).filter((i) => s.board[i] > 0);
    const rank = (i: number) => {
      const next = sow(s, i);
      const margin = next.board[store(s.turn)] - next.board[store(other(s.turn))];
      return next.over ? Math.sign(margin) * 100 + margin : margin + (next.event?.extra ? 3 : 0);
    };
    return { type: 'sow', pit: candidates.reduce((best, pit) => rank(pit) > rank(best) ? pit : best), revision: s.revision };
  },
  viewFor: (s) => s,
  phaseKey: (s) => s.revision,
  turn: (s) => s.turn, round: () => 1, config: () => ({}),
  status: (s) => s.over ? 'match-over' : 'playing',
  totals: (s) => [s.board[store(0)], s.board[store(1)]],
  startNextRound: () => {}, continueMatch: (s) => s, roundsDone: (s) => Number(s.over),
};
