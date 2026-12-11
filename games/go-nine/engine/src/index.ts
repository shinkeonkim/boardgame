import { RuleError, pickByLevel, type Bot, type BotLevel, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';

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

/**
 * 영역 어림: 빈 점마다 거리 3 안에서 더 가까운(같으면 수가 많은) 쪽 것으로 본다.
 * 끝난 판의 면적 계가와 같은 방향이라, 한 수가 판을 얼마나 바꾸는지 재는 데 쓴다.
 */
function influence(board: Stone[], color: Stone): number {
  let mine = 0;
  for (let p = 0; p < AREA; p++) {
    if (board[p] === color) { mine++; continue; }
    if (board[p] !== 0) { mine--; continue; }
    const px = p % SIZE;
    const py = Math.floor(p / SIZE);
    let a = 0;
    let b = 0;
    for (let q = 0; q < AREA; q++) {
      if (!board[q]) continue;
      const d = Math.abs((q % SIZE) - px) + Math.abs(Math.floor(q / SIZE) - py);
      if (d > 3) continue;
      const w = 4 - d;
      if (board[q] === color) a += w; else b += w;
    }
    if (a > b) mine++;
    else if (b > a) mine--;
  }
  return mine;
}
const libertiesOf = (board: Stone[], point: number) => [...group(board, point).borders].filter((c) => board[c] === 0).length;
/** 내 돌로만 둘러싸인 빈 점 (메우면 내 눈을 없앰) */
function ownEye(board: Stone[], point: number, color: Stone) {
  if (!neighbors[point].every((n) => board[n] === color)) return false;
  const x = point % SIZE;
  const y = Math.floor(point / SIZE);
  const diag = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < SIZE && b < SIZE);
  const bad = diag.filter(([a, b]) => board[b * SIZE + a] !== color && board[b * SIZE + a] !== 0).length;
  return diag.length === 4 ? bad <= 1 : bad === 0;
}

/** 한 수의 점수 (color 입장): 따냄 · 단수 살리기 · 자충 피하기 · 눈 지키기 · 영역 어림 */
function scorePlace(board: Stone[], point: number, color: Stone): { score: number; next: Stone[] } | null {
  const r = place(board, point, color);
  if ('error' in r) return null;
  const them = (3 - color) as Stone;
  let score = (influence(r.board, color) - influence(board, color)) * 2;
  score += r.captured * 12;
  if (ownEye(board, point, color)) score -= 60;
  const libs = libertiesOf(r.board, point);
  if (libs === 1 && !r.captured) score -= 25 + group(r.board, point).cells.size * 4;
  // 단수였던 내 돌을 이어 살림
  for (const n of neighbors[point]) {
    if (board[n] === color && libertiesOf(board, n) === 1 && libs >= 2) score += 10 + group(board, n).cells.size * 4;
    if (r.board[n] === them && libertiesOf(r.board, n) === 1) score += 5;
  }
  const x = point % SIZE;
  const y = Math.floor(point / SIZE);
  const edge = Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y);
  if (edge === 0 && board.filter(Boolean).length < 20) score -= 3; // 초반 1선은 손해
  return { score, next: r.board };
}

/**
 * 바둑 봇: 쉬움·보통은 한 수만 보고, 어려움은 상대의 가장 좋은 응수를 빼고(2수), 아주 어려움은 후보를 더 넓게 본다.
 * 둘 곳이 영역을 늘리지 못하면(점수 ≤ 0) 넘긴다 → 둘 다 넘기면 계가. 계가에서는 확인.
 */
const goBot: Bot<View, Move> = {
  thinkMs: [600, 1400],
  choose({ view, seat, level, rng }) {
    if (view.phase === 'score') return { type: 'confirm', revision: view.revision };
    const color = stoneOf(seat as Seat);
    const them = (3 - color) as Stone;
    const reply = level === 'hard' || level === 'expert';
    const width = level === 'expert' ? 14 : 8;
    let scored = view.legal.flatMap((point) => {
      const r = scorePlace(view.board, point, color);
      return r ? [{ move: { type: 'place' as const, point, revision: view.revision }, score: r.score, next: r.next }] : [];
    });
    if (reply) {
      scored.sort((a, b) => b.score - a.score);
      scored = scored.slice(0, width).map((c) => {
        let best = 0;
        for (let p = 0; p < AREA; p++) {
          if (c.next[p]) continue;
          const r = scorePlace(c.next, p, them);
          if (r && r.score > best) best = r.score;
        }
        return { ...c, score: c.score - best * 0.6 };
      });
    }
    const pass = { move: { type: 'pass' as const, revision: view.revision }, score: view.passes ? 1 : 0.5 };
    const best = scored.reduce((a, c) => Math.max(a, c.score), -Infinity);
    if (best <= pass.score) return pass.move;
    return pickByLevel([...scored.map(({ move, score }) => ({ move: move as Move, score })), pass], level as BotLevel, rng);
  },
};
game.bot = goBot;
game.botLevels = ['easy', 'normal', 'hard', 'expert'];
