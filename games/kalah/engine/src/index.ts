import { RuleError, searchBot, type EmoteDef, type GameModule } from '@bg/core';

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

export function sow(s: State, pit: number): State {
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

/** 판 점수: 저장고 차이 + 내 쪽에 남은 씨앗(끝나면 내 것이 됨)을 조금. 끝난 판은 승패가 우선 */
function evaluate(s: State, seat: number) {
  const me = s.board[store(seat)];
  const them = s.board[store(1 - seat)];
  if (s.over) return Math.sign(me - them) * 10000 + (me - them);
  const side = (who: number) => pits(who).reduce((a, i) => a + s.board[i], 0);
  return (me - them) * 4 + (side(seat) - side(1 - seat));
}

/** 봇: 알파베타로 몇 수 앞까지 (한 번 더 두는 수도 그대로 이어서 읽음). 쉬움 1수 · 보통 3수 · 어려움 6수 · 아주 어려움 10수 */
export const bot = searchBot<State, State, Move>({
  state: (v) => v,
  moves: (s) => pits(s.turn).filter((i) => s.board[i] > 0).map((pit) => ({ type: 'sow' as const, pit, revision: s.revision })),
  play: (s, m) => sow(s, m.pit),
  turn: (s) => s.turn,
  done: (s) => s.over,
  evaluate,
  // 저장고에 끝나는(한 번 더) 수부터
  order: (s, ms) => [...ms].sort((a, b) => Number((b.pit + s.board[b.pit]) % 13 === store(s.turn)) - Number((a.pit + s.board[a.pit]) % 13 === store(s.turn))),
  depth: { easy: 1, normal: 3, hard: 6, expert: 10 },
  budget: { expert: 150000 },
});

export const game: GameModule<Config, State, Move, State> = {
  id: 'kalah', players: { min: 2, max: 2 }, defaultConfig: {},
  bot, botLevels: ['easy', 'normal', 'hard', 'expert'],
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
