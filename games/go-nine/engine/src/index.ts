import { RuleError, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';

export const EXTRA_EMOTES: EmoteDef[] = [];
export const SIZE = 9;
export const KOMI = 7.5;
const AREA = SIZE * SIZE;
type Stone = 0 | 1 | 2;
type Seat = 0 | 1;
export type Config = Record<string, never>;
export type Move =
  | { type: 'place' | 'mark'; point: number; revision: number }
  | { type: 'pass' | 'confirm' | 'resume'; revision: number };
type Score = { stones: number[]; territory: number[]; owner: Stone[]; totals: number[] };
type State = {
  board: Stone[]; turn: Seat; passes: number; phase: 'play' | 'score' | 'done';
  history: string[]; last: number | null; captures: number[]; dead: number[];
  confirmed: boolean[]; revision: number; score: Score | null;
};
export type View = Omit<State, 'history'> & { legal: number[] };

const neighbors = Array.from({ length: AREA }, (_, point) => {
  const col = point % SIZE;
  return [col > 0 ? point - 1 : -1, col < SIZE - 1 ? point + 1 : -1, point - SIZE, point + SIZE]
    .filter((i) => i >= 0 && i < AREA);
});
const keyOf = (board: Stone[]) => board.join('');
const other = (seat: Seat): Seat => seat === 0 ? 1 : 0;
const stoneOf = (seat: Seat): Stone => seat === 0 ? 1 : 2;
const isPoint = (point: unknown): point is number =>
  typeof point === 'number' && Number.isInteger(point) && point >= 0 && point < AREA;

function group(board: Stone[], start: number) {
  const cells = new Set([start]);
  const borders = new Set<number>();
  for (const point of cells) {
    for (const adj of neighbors[point]) {
      if (board[adj] === board[start]) cells.add(adj);
      else borders.add(adj);
    }
  }
  return { cells, borders };
}

function place(board: Stone[], point: number, color: Stone) {
  if (!isPoint(point) || board[point] !== 0) return { error: '빈 교차점을 골라 주세요' } as const;
  const copy = [...board];
  copy[point] = color;
  let captured = 0;
  for (const adj of neighbors[point]) {
    if (copy[adj] === 0 || copy[adj] === color) continue;
    const opponent = group(copy, adj);
    if ([...opponent.borders].some((cell) => copy[cell] === 0)) continue;
    for (const cell of opponent.cells) copy[cell] = 0;
    captured += opponent.cells.size;
  }
  if (![...group(copy, point).borders].some((cell) => copy[cell] === 0)) {
    return { error: '활로가 없는 곳에는 놓을 수 없어요' } as const;
  }
  return { board: copy, captured, key: keyOf(copy) };
}

export function areaScore(board: Stone[], dead: number[]): Score {
  const live = [...board];
  for (const point of dead) live[point] = 0;
  const owner: Stone[] = live.map(() => 0);
  const stones = [0, 0];
  const territory = [0, 0];
  const seen = new Set<number>();
  live.forEach((color, point) => {
    if (color) {
      stones[color - 1]++;
    } else if (!seen.has(point)) {
      const { cells, borders } = group(live, point);
      for (const cell of cells) seen.add(cell);
      const colors = new Set([...borders].map((adj) => live[adj]));
      if (colors.size === 1) {
        const border = live[[...borders][0]];
        for (const cell of cells) owner[cell] = border;
        territory[border - 1] += cells.size;
      }
    }
  });
  return { stones, territory, owner, totals: stones.map((count, seat) => count + territory[seat] + (seat === 1 ? KOMI : 0)) };
}

function applyMove(state: State, seat: number, move: Move) {
  if (seat !== 0 && seat !== 1 || state.phase === 'done' || state.revision !== move.revision) {
    throw new RuleError('판이 바뀌었어요. 현재 화면에서 다시 골라 주세요');
  }
  if (state.phase === 'play') {
    if (seat !== state.turn || move.type !== 'place' && move.type !== 'pass') throw new RuleError('내 차례에 돌을 놓거나 넘겨 주세요');
    if (move.type === 'place') {
      const next = place(state.board, move.point, stoneOf(seat));
      if ('error' in next) throw new RuleError(next.error);
      if (state.history.includes(next.key)) throw new RuleError('앞서 나온 판과 같아지는 수는 둘 수 없어요');
      state.board = next.board;
      state.captures[seat] += next.captured;
      state.history.push(next.key);
      state.last = move.point;
      state.passes = 0;
    } else {
      state.passes++;
      if (state.passes === 2) {
        state.phase = 'score';
        state.score = areaScore(state.board, []);
      }
    }
    state.turn = other(seat);
  } else if (move.type === 'mark') {
    if (!isPoint(move.point) || !state.board[move.point]) throw new RuleError('제거 표시할 돌을 골라 주세요');
    const { cells } = group(state.board, move.point);
    const dead = new Set(state.dead);
    const restore = dead.has(move.point);
    for (const point of cells) restore ? dead.delete(point) : dead.add(point);
    state.dead = [...dead];
    state.confirmed = [false, false];
    state.score = areaScore(state.board, state.dead);
  } else if (move.type === 'confirm') {
    if (state.confirmed[seat]) throw new RuleError('이미 이 계가를 확인했어요');
    state.confirmed[seat] = true;
    if (state.confirmed.every(Boolean)) state.phase = 'done';
    return;
  } else if (move.type === 'resume') {
    state.phase = 'play';
    state.passes = 0;
    state.dead = [];
    state.confirmed = [false, false];
    state.score = null;
  } else {
    throw new RuleError('계가 중에는 돌을 놓을 수 없어요');
  }
  state.revision++;
}

export const game: GameModule<Config, State, Move, View> = {
  id: 'go-nine', players: { min: 2, max: 2 }, defaultConfig: {},
  sanitizeConfig: () => ({}),
  validateConfig: (_, count) => count === 2 ? [] : ['바둑은 두 명이 해요'],
  lobbySummary: () => ({ text: '9×9 · 백 덤 7.5점 · 면적 계가', warnings: [], info: {} }),
  turnTimerSec: () => 0,
  phaseKey: (s) => s.phase,
  newMatch(_, count) {
    if (count !== 2) throw new RuleError('바둑은 두 명이 해요');
    const board: Stone[] = Array(AREA).fill(0);
    return { board, turn: 0, passes: 0, phase: 'play', history: [keyOf(board)], last: null,
      captures: [0, 0], dead: [], confirmed: [false, false], revision: 0, score: null };
  },
  // 계가 중에는 아직 확인하지 않은 사람만 둘 차례다. 대신 진행·봇·시간 초과가 확인으로 끝나게 한다.
  actors: (s) => s.phase === 'score' ? ([0, 1] as const).filter((seat) => !s.confirmed[seat]) : [s.turn],
  isMove(m): m is Move {
    if (!m || typeof m !== 'object' || !('type' in m) || !('revision' in m) || !Number.isInteger(m.revision)) return false;
    return m.type === 'place' || m.type === 'mark' ? 'point' in m && isPoint(m.point) :
      m.type === 'pass' || m.type === 'confirm' || m.type === 'resume';
  },
  applyMove,
  autoMove: (s) => ({ type: s.phase === 'score' ? 'confirm' : 'pass', revision: s.revision }),
  viewFor(s, seat) {
    const { history, ...visible } = s;
    const legal = s.phase === 'play' && seat === s.turn ? s.board.flatMap((_, point) => {
      const next = place(s.board, point, stoneOf(s.turn));
      return next.key !== undefined && !history.includes(next.key) ? [point] : [];
    }) : [];
    return { ...visible, legal };
  },
  config: () => ({}), turn: (s) => s.turn, round: () => 1,
  status: (s): MatchStatus => s.phase === 'done' ? 'match-over' : 'playing',
  totals: (s) => s.phase === 'done' ? s.score!.totals : [0, 0],
  startNextRound: () => {}, continueMatch: (s) => s, roundsDone: (s) => Number(s.phase === 'done'),
};
