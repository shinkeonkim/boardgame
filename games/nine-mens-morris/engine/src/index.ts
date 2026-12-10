import { RuleError, searchBot, type EmoteDef, type GameModule } from '@bg/core';

export const EXTRA_EMOTES: EmoteDef[] = [];
type Seat = 0 | 1;
type Stone = 0 | 1 | 2;
export type Config = Record<string, never>;
type Action = { type: 'place' | 'capture'; to: number } | { type: 'slide'; from: number; to: number };
export type Move = Action & { revision: number };
type Stage = 'place' | 'slide' | 'capture' | 'done';
type State = {
  board: Stone[]; reserves: number[]; turn: Seat; stage: Stage;
  revision: number; last: number | null; winner: Seat | null; reason: 'stones' | 'blocked' | 'repeat' | 'limit' | null;
  quiet: number; positions: Record<string, number>;
};
export type View = Omit<State, 'positions'> & { legal: Move[] };

const ringPoints = [[0, 0], [3, 0], [6, 0], [6, 3], [6, 6], [3, 6], [0, 6], [0, 3]];
export const POINTS = [0, 1, 2].flatMap((inset) =>
  ringPoints.map(([x, y]) => [x === 3 ? 3 : x === 0 ? inset : 6 - inset, y === 3 ? 3 : y === 0 ? inset : 6 - inset]));
const lines = [0, 8, 16].flatMap((offset) => [0, 2, 4, 6].map((i) =>
  [offset + i, offset + i + 1, offset + (i + 2) % 8]));
for (const axis of [1, 3, 5, 7]) lines.push([axis, axis + 8, axis + 16]);

const links = POINTS.map((_, point) => {
  const ring = Math.floor(point / 8) * 8;
  const step = point % 8;
  const around = [ring + (step + 7) % 8, ring + (step + 1) % 8];
  return step % 2 === 0 ? around : [...around, ...[point - 8, point + 8].filter((i) => i >= 0 && i < 24)];
});
const opposite = (seat: Seat): Seat => seat === 0 ? 1 : 0;
const color = (seat: Seat): Stone => seat === 0 ? 1 : 2;
const isPoint = (point: unknown): point is number =>
  typeof point === 'number' && Number.isInteger(point) && point >= 0 && point < POINTS.length;
const millsAt = (board: Stone[], at: number) => board[at] === 0 ? [] :
  lines.filter((line) => line.includes(at) && line.every((point) => board[point] === board[at]));

function moves(s: State): Action[] {
  if (s.stage === 'done') return [];
  const mine = color(s.turn);
  const empty = s.board.flatMap((stone, i) => stone === 0 ? [i] : []);
  if (s.stage === 'place') return empty.map((to) => ({ type: 'place', to }));
  if (s.stage === 'capture') {
    const theirs = s.board.flatMap((stone, i) => stone !== 0 && stone !== mine ? [i] : []);
    const exposed = theirs.filter((i) => !millsAt(s.board, i).length);
    return (exposed.length ? exposed : theirs).map((to) => ({ type: 'capture', to }));
  }
  const pieces = s.board.flatMap((stone, i) => stone === mine ? [i] : []);
  return pieces.flatMap((from) => (pieces.length === 3 ? empty : links[from].filter((i) => s.board[i] === 0))
    .map((to) => ({ type: 'slide', from, to })));
}

function finish(s: State, winner: Seat | null, reason: NonNullable<State['reason']>) {
  s.stage = 'done';
  s.winner = winner;
  s.reason = reason;
}

function nextTurn(s: State) {
  const previous = s.turn;
  s.turn = opposite(previous);
  s.stage = s.reserves.some(Boolean) ? 'place' : 'slide';
  if (s.stage === 'place') return;
  const count = s.board.filter((stone) => stone === color(s.turn)).length;
  if (count < 3) return finish(s, previous, 'stones');
  if (s.board.filter((stone) => stone === color(previous)).length < 3) return finish(s, s.turn, 'stones');
  if (!moves(s).length) return finish(s, previous, 'blocked');
  const key = `${s.turn}:${s.board.join('')}`;
  s.positions[key] = (s.positions[key] ?? 0) + 1;
  if (s.positions[key] >= 3) finish(s, null, 'repeat');
  else if (s.quiet >= 100) finish(s, null, 'limit');
}

function applyMove(s: State, seat: number, move: Move) {
  if (s.stage === 'done' || seat !== s.turn || move.revision !== s.revision) throw new RuleError('현재 차례에서 다시 골라 주세요');
  const valid = moves(s).some((candidate) => candidate.type === move.type && candidate.to === move.to &&
    (candidate.type !== 'slide' || move.type === 'slide' && candidate.from === move.from));
  if (!valid) throw new RuleError('표시된 교차점을 골라 주세요');
  s.revision++;
  if (move.type === 'capture') {
    s.board[move.to] = 0;
    s.quiet = 0;
    nextTurn(s);
    return;
  }
  if (move.type === 'place') s.reserves[s.turn]--;
  else if (move.type === 'slide') {
    s.board[move.from] = 0;
    s.quiet++;
  }
  s.board[move.to] = color(s.turn);
  s.last = move.to;
  if (millsAt(s.board, move.to).length && s.board.includes(color(opposite(s.turn)))) s.stage = 'capture';
  else nextTurn(s);
}

function autoMove(s: State): Move {
  const legal = moves(s);
  const weight = (move: Action) => {
    if (move.type === 'capture') return links[move.to].length;
    const board = [...s.board];
    if (move.type === 'slide') board[move.from] = 0;
    board[move.to] = color(s.turn);
    return millsAt(board, move.to).length * 10 + links[move.to].length;
  };
  const top = Math.max(...legal.map(weight));
  const best = legal.filter((move) => weight(move) === top);
  return { ...best[0], revision: s.revision };
}

const clone = (s: State): State => ({ ...s, board: [...s.board], reserves: [...s.reserves], positions: { ...s.positions } });

/** seat 입장 판 점수: 남은 돌(판+손) · 밀 하나 남은 줄 · 움직일 수 있는 곳 */
function evaluate(s: State, seat: number) {
  const me = seat as Seat;
  if (s.stage === 'done') return s.winner === null ? 0 : (s.winner === me ? 10000 : -10000) - s.revision;
  const mine = color(me);
  const theirs = color(opposite(me));
  const count = (c: Stone) => s.board.filter((x) => x === c).length;
  const material = (count(mine) + s.reserves[me]) - (count(theirs) + s.reserves[opposite(me)]);
  // 두 개가 놓이고 한 칸이 빈 줄 = 다음에 밀이 될 수 있는 줄
  let open = 0;
  for (const line of lines) {
    const stones = line.map((p) => s.board[p]);
    const empty = stones.filter((x) => x === 0).length;
    if (empty === 1 && stones.filter((x) => x === mine).length === 2) open++;
    if (empty === 1 && stones.filter((x) => x === theirs).length === 2) open--;
  }
  const mobility = (c: Stone) => s.board.reduce<number>((a, x, i) => a + (x === c ? links[i].filter((j) => s.board[j] === 0).length : 0), 0);
  const capturing = s.stage === 'capture' ? (s.turn === me ? 1 : -1) : 0;
  return material * 30 + open * 6 + (mobility(mine) - mobility(theirs)) + capturing * 25;
}

/** 봇: 알파베타 (포획은 같은 사람이 이어서 두는 수). 쉬움 1수 · 보통 2수 · 어려움 4수 · 아주 어려움 6수 */
export const bot = searchBot<View, State, Move>({
  state: (v) => ({ ...v, positions: {} } as State),
  moves: (s) => moves(s).map((m) => ({ ...m, revision: s.revision })),
  play: (s, m) => { const n = clone(s); applyMove(n, n.turn, { ...m, revision: n.revision }); return n; },
  turn: (s) => s.turn,
  done: (s) => s.stage === 'done',
  evaluate,
  // 포획 · 밀을 만드는 수부터
  order: (s, ms) => [...ms].sort((a, b) => score(s, b) - score(s, a)),
  depth: { easy: 1, normal: 2, hard: 4, expert: 6 },
  budget: { hard: 40000, expert: 70000 },
});
function score(s: State, m: Action) {
  if (m.type === 'capture') return 50;
  const board = [...s.board];
  if (m.type === 'slide') board[m.from] = 0;
  board[m.to] = color(s.turn);
  return millsAt(board, m.to).length * 10;
}

export const game: GameModule<Config, State, Move, View> = {
  id: 'nine-mens-morris', players: { min: 2, max: 2 }, defaultConfig: {},
  bot, botLevels: ['easy', 'normal', 'hard', 'expert'],
  sanitizeConfig: () => ({}),
  validateConfig: (_, n) => n === 2 ? [] : ['나인 멘스 모리스는 두 명이 해요'],
  lobbySummary: () => ({ text: '2명 · 돌 9개씩 · 세 돌을 이으면 포획', warnings: [], info: {} }),
  turnTimerSec: () => 0,
  phaseKey: (s) => s.stage,
  newMatch(_, n) {
    if (n !== 2) throw new RuleError('나인 멘스 모리스는 두 명이 해요');
    return { board: Array(24).fill(0), reserves: [9, 9], turn: 0, stage: 'place', revision: 0,
      last: null, winner: null, reason: null, quiet: 0, positions: {} };
  },
  isMove(m): m is Move {
    if (!m || typeof m !== 'object' || !('type' in m) || !('to' in m) || !isPoint(m.to) ||
      !('revision' in m) || !Number.isInteger(m.revision)) return false;
    return m.type === 'place' || m.type === 'capture' || m.type === 'slide' && 'from' in m && isPoint(m.from);
  },
  applyMove,
  autoMove,
  viewFor(s, seat) {
    const { positions, ...visible } = s;
    return { ...visible, legal: seat === s.turn ? moves(s).map((move) => ({ ...move, revision: s.revision })) : [] };
  },
  turn: (s) => s.turn, round: () => 1, config: () => ({}),
  status: (s) => s.stage === 'done' ? 'match-over' : 'playing',
  totals: (s) => [Number(s.winner === 0), Number(s.winner === 1)],
  startNextRound: () => {}, continueMatch: (s) => s, roundsDone: (s) => Number(s.stage === 'done'),
};
