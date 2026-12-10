import { RuleError, searchBot, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';

export const EXTRA_EMOTES: EmoteDef[] = [];
export const LIMITS = { rounds: [1, 5], turnTimerSec: [0, 120] } as const;
export interface Config { size: 7 | 9 | 11; rounds: number; turnTimerSec: number }
const defaults: Config = { size: 7, rounds: 1, turnTimerSec: 0 };
export type Color = 0 | 1;
export type Move = { type: 'place'; cell: number } | { type: 'swap' };
export interface State {
  config: Config;
  starter: number;
  verticalSeat: number;
  turn: number;
  round: number;
  status: MatchStatus;
  cells: number[];
  moves: number;
  path: number[];
  winners: number[];
}

const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
const other = (seat: number) => 1 - seat;
export const colorOf = (s: State, seat: number): Color => seat === s.verticalSeat ? 0 : 1;
export const canSwap = (s: State) => s.status === 'playing' && s.moves === 1 && s.turn !== s.starter && s.verticalSeat === s.starter;

export function winningPath(cells: readonly number[], size: number, color: Color): number[] {
  const parents = Array<number>(cells.length).fill(-2);
  const queue: number[] = [];
  function visit(cell: number, parent: number) {
    if (cells[cell] !== color || parents[cell] !== -2) return;
    parents[cell] = parent;
    queue.push(cell);
  }
  for (let i = 0; i < size; i++) visit(color === 0 ? i : i * size, -1);
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    const x = cell % size;
    const y = Math.floor(cell / size);
    if ((color === 0 ? y : x) === size - 1) {
      const path: number[] = [];
      for (let at = cell; at >= 0; at = parents[at]) path.push(at);
      return path.reverse();
    }
    for (const [dx, dy] of directions) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < size && ny >= 0 && ny < size) visit(ny * size + nx, cell);
    }
  }
  return [];
}

function board(config: Config, starter: number, winners: number[] = []): State {
  return { config, starter, verticalSeat: starter, turn: starter, round: winners.length + 1,
    status: 'playing', cells: Array(config.size ** 2).fill(-1), moves: 0, path: [], winners };
}

function clamp(value: unknown, [min, max]: readonly [number, number], fallback: number) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

export const game: GameModule<Config, State, Move, State> = {
  id: 'hex',
  players: { min: 2, max: 2 },
  defaultConfig: defaults,
  sanitizeConfig: (c) => ({
    size: c.size === 9 || c.size === 11 ? c.size : defaults.size,
    rounds: clamp(c.rounds, LIMITS.rounds, defaults.rounds),
    turnTimerSec: clamp(c.turnTimerSec, LIMITS.turnTimerSec, defaults.turnTimerSec),
  }),
  validateConfig: (_, seats) => seats === 2 ? [] : ['헥스는 2명이 해요'],
  lobbySummary: (c) => ({ text: `${c.size}×${c.size} 칸 · ${c.rounds}판 · 첫 수 뒤 진영 교환`, warnings: [], info: {} }),
  turnTimerSec: (c) => c.turnTimerSec,
  animMs: () => 220,
  newMatch(c, seats, rng) {
    if (seats !== 2) throw new RuleError('헥스는 2명이 해요');
    return board(c, rng() < 0.5 ? 0 : 1);
  },
  isMove: (m): m is Move => !!m && typeof m === 'object' && 'type' in m &&
    (m.type === 'swap' || (m.type === 'place' && 'cell' in m && Number.isInteger(m.cell))),
  applyMove(s, seat, m) {
    if (s.status !== 'playing' || seat !== s.turn) throw new RuleError('지금은 둘 수 없어요');
    if (m.type === 'swap') {
      if (!canSwap(s)) throw new RuleError('첫 돌을 놓은 직후에만 진영을 바꿀 수 있어요');
      s.verticalSeat = seat;
      s.turn = other(seat);
      return;
    }
    if (!Number.isInteger(m.cell) || m.cell < 0 || m.cell >= s.cells.length) throw new RuleError('판 안의 칸을 골라 주세요');
    if (s.cells[m.cell] !== -1) throw new RuleError('이미 돌이 있는 칸이에요');
    const color = colorOf(s, seat);
    s.cells[m.cell] = color;
    s.moves++;
    s.path = winningPath(s.cells, s.config.size, color);
    if (s.path.length) {
      s.winners.push(seat);
      s.status = s.round === s.config.rounds ? 'match-over' : 'round-over';
    } else {
      s.turn = other(seat);
    }
  },
  autoMove(s, seat) {
    const size = s.config.size;
    const center = (size - 1) / 2;
    const distance = (cell: number) => Math.abs(cell % size - center) + Math.abs(Math.floor(cell / size) - center);
    if (canSwap(s) && distance(s.cells.indexOf(0)) <= 1) return { type: 'swap' };
    const cells = [...s.cells];
    const empty = cells.flatMap((value, i) => value === -1 ? [i] : []);
    const color = colorOf(s, seat);
    for (const side of [color, (1 - color) as Color]) {
      for (const cell of empty) {
        cells[cell] = side;
        const wins = winningPath(cells, size, side).length > 0;
        cells[cell] = -1;
        if (wins) return { type: 'place', cell };
      }
    }
    empty.sort((a, b) => distance(a) - distance(b));
    return { type: 'place', cell: empty[0] };
  },
  viewFor: (s) => s,
  status: (s) => s.status,
  turn: (s) => s.turn,
  round: (s) => s.round,
  config: (s) => s.config,
  totals: (s) => [0, 1].map((seat) => s.winners.filter((winner) => winner === seat).length),
  roundsDone: (s) => s.winners.length,
  startNextRound: (s) => Object.assign(s, board(s.config, other(s.starter), s.winners)),
  continueMatch: (s, c) => board(c, s.status === 'playing' ? s.starter : other(s.starter), [...s.winners]),
};

/** color가 자기 두 가장자리를 잇는 데 더 놓아야 할 돌 수 (내 돌 0 · 빈칸 1 · 상대 돌은 못 지나감) — 0-1 BFS */
export function connectDistance(cells: readonly number[], size: number, color: Color): number {
  const dist = Array<number>(cells.length).fill(Infinity);
  const deque: number[] = [];
  const cost = (c: number) => (cells[c] === color ? 0 : cells[c] === -1 ? 1 : Infinity);
  for (let i = 0; i < size; i++) {
    const c = color === 0 ? i : i * size;
    const w = cost(c);
    if (w < dist[c]) { dist[c] = w; if (w === 0) deque.unshift(c); else deque.push(c); }
  }
  let best = Infinity;
  while (deque.length) {
    const c = deque.shift()!;
    const x = c % size;
    const y = Math.floor(c / size);
    if ((color === 0 ? y : x) === size - 1) best = Math.min(best, dist[c]);
    for (const [dx, dy] of directions) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const n = ny * size + nx;
      const w = cost(n);
      if (w === Infinity || dist[c] + w >= dist[n]) continue;
      dist[n] = dist[c] + w;
      if (w === 0) deque.unshift(n); else deque.push(n);
    }
  }
  return best;
}

const copyState = (s: State): State => ({ ...s, cells: [...s.cells], winners: [...s.winners], path: [] });

function evaluateHex(s: State, seat: number) {
  if (s.status !== 'playing') return s.winners.at(-1) === seat ? 10000 : -10000;
  const size = s.config.size;
  const me = colorOf(s, seat);
  const mine = connectDistance(s.cells, size, me);
  const theirs = connectDistance(s.cells, size, (1 - me) as Color);
  // 내가 둘 차례면 한 수 앞선 셈
  return (theirs - mine) * 10 + (s.turn === seat ? 4 : -4);
}

/** 둘 만한 칸: 놓인 돌 둘레 2칸 안 (판이 비었으면 가운데 쪽). 가지 수를 줄여 더 깊이 읽는다 */
function candidates(s: State): number[] {
  const size = s.config.size;
  const empty = s.cells.flatMap((v, i) => (v === -1 ? [i] : []));
  const stones = s.cells.flatMap((v, i) => (v !== -1 ? [i] : []));
  if (!stones.length) {
    const mid = (size - 1) / 2;
    return empty.filter((c) => Math.abs((c % size) - mid) + Math.abs(Math.floor(c / size) - mid) <= 2);
  }
  const near = new Set<number>();
  for (const c of stones) {
    const x = c % size;
    const y = Math.floor(c / size);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx + dy) > 2) continue; // 육각 거리 2 안
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < size && ny < size && s.cells[ny * size + nx] === -1) near.add(ny * size + nx);
    }
  }
  return [...near];
}

/** 봇: 잇는 거리(내 것 − 상대 것) 차이로 판을 보고 알파베타. 쉬움 1수 · 보통 2수 · 어려움 3수 · 아주 어려움 4수 */
export const bot = searchBot<State, State, Move>({
  state: (v) => copyState(v),
  moves: (s) => [
    ...(canSwap(s) ? [{ type: 'swap' as const }] : []),
    ...candidates(s).map((cell) => ({ type: 'place' as const, cell })),
  ],
  play: (s, m) => { const n = copyState(s); game.applyMove(n, n.turn, m); return n; },
  turn: (s) => s.turn,
  done: (s) => s.status !== 'playing',
  evaluate: evaluateHex,
  // 한 수만 놓아 본 점수로 정렬해 앞의 12개만 (가지치기)
  order: (s, ms) => ms
    .map((m) => { const n = copyState(s); game.applyMove(n, n.turn, m); return { m, v: evaluateHex(n, s.turn) }; })
    .sort((a, b) => b.v - a.v)
    .slice(0, 12)
    .map((x) => x.m),
  depth: { easy: 1, normal: 2, hard: 3, expert: 4 },
  budget: { normal: 4000, hard: 12000, expert: 30000 },
});
game.bot = bot;
game.botLevels = ['easy', 'normal', 'hard', 'expert'];
