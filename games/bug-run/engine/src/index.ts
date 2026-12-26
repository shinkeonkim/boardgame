import { RuleError, scoredBot, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';
import {
  FACES, LAYOUT, MARK_NAMES, SEAT_CORNERS, gatesFor, opener, rotated, stepBug, turnsOf,
  type Bug, type Dir, type Face, type Gate,
} from './board';

export * from './board';

export class MoveError extends RuleError {}

export const EXTRA_EMOTES: EmoteDef[] = [
  { id: 'br-come', text: '이리 와~ 🐞' },
  { id: 'br-close', text: '아깝다! 😫' },
];

/**
 * 벌레는 실시간으로 돌아다닌다 (서버 tick). speed: 1 느릿느릿 · 2 보통 · 3 재빨리 — 한 칸 가는 시간
 * target: 판을 끝내는 토큰 수 · turnTimerSec: 한 차례 제한시간 (실시간이라 기본으로 둔다)
 */
export type Config = { rounds: number; turnTimerSec: number; speed: number; target: number };
export const LIMITS = { rounds: [1, 5], turnTimerSec: [0, 60], speed: [1, 3], target: [2, 7] } as const;
export const CLASSIC: Config = { rounds: 1, turnTimerSec: 12, speed: 2, target: 3 };
export const SPEED_NAMES = ['', '느릿느릿', '보통', '재빨리'] as const;
/** 벌레가 한 칸 가는 시간 (ms) */
export const TICK_MS = [0, 800, 560, 400] as const;
export const PRESETS: { id: string; label: string; description: string; config: Config }[] = [
  { id: 'classic', label: '기본', description: '벌레가 보통 빠르기로 돌아다니고, 토큰 3개를 먼저 모으면 이겨요', config: CLASSIC },
  { id: 'quick', label: '정신없이', description: '벌레가 재빨리 돌아다니고, 토큰 2개면 이겨요', config: { ...CLASSIC, speed: 3, target: 2 } },
  { id: 'slow', label: '느긋하게', description: '벌레가 느릿느릿 다녀서 손이 따라가기 쉬워요. 토큰 2개', config: { ...CLASSIC, speed: 1, target: 2, turnTimerSec: 20 } },
];
/** 함정에 빠진 벌레가 가운데로 돌아오기까지 (tick) */
export const FALL_TICKS = 3;
/** 한 판이 이만큼(초) 지나도 아무도 목표를 못 채우면 판을 끝낸다 */
export const ROUND_SECONDS = 360;
export const tickMs = (c: Pick<Config, 'speed'>) => TICK_MS[c.speed] ?? TICK_MS[2];
export const maxTicks = (c: Pick<Config, 'speed'>) => Math.round((ROUND_SECONDS * 1000) / tickMs(c));

export type Move = { type: 'roll' } | { type: 'turn'; gate: number; dir: 1 | -1 };
/** 마지막으로 사람이 한 일 (화면 안내·소리용) */
export type Last =
  | { type: 'roll'; seat: number; face: Face; n: number }
  | { type: 'turn'; seat: number; gate: number; dir: 1 | -1; n: number };
/** 벌레가 함정에 빠진 일 (clock = 그때의 시계) */
export type Fall = { corner: number; seat: number; clock: number };

export type State = {
  config: Config; players: number; round: number; status: MatchStatus;
  /** 주사위·문 섞기·벌레 걸음용 난수 상태 (mulberry32) */
  rng: number;
  gates: Gate[]; bug: Bug;
  /** 귀퉁이별 함정 주인 좌석 (-1 = 막힌 칸) */
  owners: number[];
  tokens: number[];
  history: number[][];
  turn: number; phase: 'roll' | 'turn'; face: Face | null;
  /** 이번 판에 지난 차례 수 */
  turns: number;
  last: Last | null;
  /** 사람이 둘 때마다 1씩 (단계 표시 · 타이머) — 벌레 걸음으로는 바뀌지 않는다 */
  n: number;
  /** 이번 판 벌레 시계: tick 마다 1씩 */
  clock: number;
  /** 함정에 빠진 벌레가 가운데로 돌아오기까지 남은 tick (0 = 돌아다니는 중) */
  pause: number;
  fall: Fall | null;
};
/** 모두 공개 정보라 뷰 = 상태 (난수 상태만 뺀다 — 벌레가 어디로 갈지는 아무도 모른다) */
export type View = Omit<State, 'rng'> & { me: number };

function next(s: { rng: number }): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (s: { rng: number }, n: number) => Math.floor(next(s) * n);
export const CENTER: [number, number][] = [[3, 3], [4, 3], [3, 4], [4, 4]];

/** 벌레를 가운데 네 칸 중 한 곳에 아무 방향으로 */
function centerBug(s: { rng: number }): Bug {
  const [x, y] = CENTER[randInt(s, 4)];
  return { x, y, d: randInt(s, 4) as Dir };
}

const ownersFor = (players: number) => {
  const owners = [-1, -1, -1, -1];
  SEAT_CORNERS[players].forEach((c, seat) => (owners[c] = seat));
  return owners;
};

function deal(config: Config, players: number, rng: number, history: number[][], first: number): State {
  const s = { rng };
  const gates = LAYOUT.map((g) => ({ ...g, rot: randInt(s, turnsOf(g.shape)) }));
  const bug = centerBug(s);
  return {
    config, players, round: history.length + 1, status: 'playing', rng: s.rng,
    gates, bug, owners: ownersFor(players), tokens: Array(players).fill(0), history,
    turn: first, phase: 'roll', face: null, turns: 0, last: null, n: 0, clock: 0, pause: 0, fall: null,
  };
}

const clamp = (v: unknown, [lo, hi]: readonly [number, number], fb: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fb;

function sanitize(c: Partial<Config>): Config {
  return {
    rounds: clamp(c.rounds, LIMITS.rounds, CLASSIC.rounds),
    turnTimerSec: clamp(c.turnTimerSec, LIMITS.turnTimerSec, CLASSIC.turnTimerSec),
    speed: clamp(c.speed, LIMITS.speed, CLASSIC.speed),
    target: clamp(c.target, LIMITS.target, CLASSIC.target),
  };
}

const totalsOf = (s: State) => Array.from({ length: s.players }, (_, i) => s.history.reduce((a, r) => a + (r[i] ?? 0), 0));

function endRound(s: State) {
  s.history = [...s.history, [...s.tokens]];
  s.status = s.history.length >= s.config.rounds ? 'match-over' : 'round-over';
}

/** 시간이 흐름 (서버가 tickMs 마다): 벌레가 한 걸음. 함정에 빠지면 주인이 토큰 +1, 잠시 뒤 가운데에서 다시 */
export function tick(s: State) {
  if (s.status !== 'playing') return;
  s.clock++;
  if (s.pause > 0) {
    s.pause--;
    if (s.pause === 0) s.bug = centerBug(s);
  } else {
    const step = stepBug(opener(s.gates, s.owners), s.bug, () => next(s));
    s.bug = step.bug;
    if (step.corner !== null) {
      const seat = s.owners[step.corner];
      s.tokens = s.tokens.map((t, i) => (i === seat ? t + 1 : t));
      s.fall = { corner: step.corner, seat, clock: s.clock };
      s.pause = FALL_TICKS;
      if (s.tokens[seat] >= s.config.target) return endRound(s);
    }
  }
  if (s.clock >= maxTicks(s.config)) endRound(s);
}

export function applyMove(s: State, seat: number, move: Move) {
  if (s.status !== 'playing') throw new MoveError('이번 판은 끝났어요');
  if (seat !== s.turn) throw new MoveError('지금은 다른 사람 차례예요');
  if (move.type === 'roll') {
    if (s.phase !== 'roll') throw new MoveError('주사위는 이미 굴렸어요. 돌릴 문을 골라요');
    s.face = FACES[randInt(s, FACES.length)];
    s.phase = 'turn';
    s.n++;
    s.last = { type: 'roll', seat, face: s.face, n: s.n };
    return;
  }
  if (s.phase !== 'turn') throw new MoveError('먼저 주사위를 굴려요');
  const gate = s.gates[move.gate];
  if (!gate) throw new MoveError('그런 문은 없어요');
  if (!gatesFor(s.gates, s.face).includes(move.gate)) throw new MoveError(`이번에는 ${MARK_NAMES[s.face as keyof typeof MARK_NAMES]} 문만 돌릴 수 있어요`);
  if (move.dir !== 1 && move.dir !== -1) throw new MoveError('문은 시계 방향이나 반시계 방향으로 돌려요');
  s.gates = rotated(s.gates, move.gate, move.dir);
  s.turns++;
  s.n++;
  s.last = { type: 'turn', seat, gate: move.gate, dir: move.dir, n: s.n };
  s.face = null;
  s.phase = 'roll';
  s.turn = (s.turn + 1) % s.players;
}

/** 작은 난수 (봇이 벌레 걸음을 여러 번 그려 볼 때 — 진짜 난수 상태는 건드리지 않음) */
function sim(seed: number) {
  const s = { rng: seed >>> 0 };
  return () => next(s);
}

/**
 * 이 문 배치에서 벌레가 앞으로 어디에 빠질지 여러 번 그려 본 값 (seat 입장, -1~1):
 * 내 함정에 빠지면 +, 남의 함정이면 −, 빨리 빠질수록 크게.
 */
export function trapOdds(v: Pick<State, 'owners' | 'bug' | 'pause' | 'clock'>, gates: readonly Gate[], seat: number, sims: number, horizon: number, salt = 0): number {
  const open = opener(gates, v.owners);
  const r = sim(v.clock * 7919 + salt * 104729 + 17);
  let total = 0;
  for (let k = 0; k < sims; k++) {
    let bug: Bug = v.pause > 0 ? { x: CENTER[k % 4][0], y: CENTER[k % 4][1], d: (k % 4) as Dir } : v.bug;
    for (let t = 0; t < horizon; t++) {
      const step = stepBug(open, bug, r);
      bug = step.bug;
      if (step.corner !== null) {
        const w = 1 - t / (horizon * 1.6);
        total += v.owners[step.corner] === seat ? w : -w;
        break;
      }
    }
  }
  return total / sims;
}

/** 수의 점수 (seat 입장): 돌린 뒤의 판에서 벌레가 내 함정으로 올 가능성 − 남의 함정으로 갈 가능성 */
export function scoreMove(v: Pick<State, 'gates' | 'owners' | 'bug' | 'pause' | 'clock'>, seat: number, gate: number, dir: 1 | -1, deep: boolean): number {
  const gates = rotated(v.gates, gate, dir);
  const salt = gate * 2 + (dir > 0 ? 1 : 0);
  return 1000 * (deep ? trapOdds(v, gates, seat, 40, 18, salt) : trapOdds(v, gates, seat, 6, 8, salt));
}

function legalTurns(v: Pick<State, 'gates' | 'face'>): Move[] {
  return gatesFor(v.gates, v.face).flatMap((gate) => [{ type: 'turn' as const, gate, dir: 1 as const }, { type: 'turn' as const, gate, dir: -1 as const }]);
}

/** 시간 초과·대신 진행: 굴리고, 문은 가장 이득인 것으로 (늘 합법) */
export function autoMove(s: State, seat: number): Move {
  if (s.phase === 'roll') return { type: 'roll' };
  const moves = legalTurns(s) as Extract<Move, { type: 'turn' }>[];
  let best = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    const sc = scoreMove(s, seat, m.gate, m.dir, true);
    if (sc > bestScore) [best, bestScore] = [m, sc];
  }
  return best;
}

/** 봇: 쉬움은 몇 번만 짧게 그려 보고 · 보통부터는 여러 번 길게 그려 본다. 고르기 흐림은 pickByLevel */
export const bot = scoredBot<View, Move>({
  thinkMs: [500, 1100],
  legal: (v) => (v.phase === 'roll' ? [{ type: 'roll' }] : legalTurns(v)),
  score: (m, { view: v, seat, level }) => (m.type === 'roll' ? 0 : scoreMove(v, seat, m.gate, m.dir, level !== 'easy')),
});

export const viewFor = (s: State, seat: number): View => {
  const { rng: _rng, ...rest } = s;
  return { ...rest, me: seat < s.players ? seat : -1 };
};

export const game: GameModule<Config, State, Move, View> = {
  id: 'bug-run', players: { min: 2, max: 4 }, defaultConfig: CLASSIC,
  bot,
  sanitizeConfig: sanitize,
  validateConfig: (_, players) => (players >= 2 && players <= 4 ? [] : ['벌레 몰이는 2~4명이 해요']),
  lobbySummary: (c, players) => ({
    text: `${players}명 · 함정 ${players}곳 · 벌레 ${SPEED_NAMES[c.speed]} · 토큰 ${c.target}개 먼저`, warnings: [], info: {},
  }),
  turnTimerSec: (c) => c.turnTimerSec,
  phaseKey: (s) => s.n,
  // 벌레는 쉬지 않으니 봇도 오래 끌지 않는다 (주사위 구르는 것만 보여 주고)
  animMs: (s) => (s.last?.type === 'roll' ? 700 : 350),
  botPaceMs: (s) => (s.phase === 'roll' ? [300, 700] : [600, 1300]),
  tickMs: (s) => (s.status === 'playing' ? tickMs(s.config) : 0),
  tick,
  newMatch(c, players, rng) {
    if (players < 2 || players > 4) throw new MoveError('벌레 몰이는 2~4명이 해요');
    // 먼저 두는 사람이 조금 유리하다(봇 300판, 차례 순서별 97/81/80) → 늘 방장(0번)이 먼저 두지 않게 고른다
    const seed = Math.floor(rng() * 4294967296) >>> 0;
    return deal(c, players, seed, [], Math.floor(rng() * players));
  },
  isMove(m): m is Move {
    if (!m || typeof m !== 'object' || !('type' in m)) return false;
    const x = m as Record<string, unknown>;
    if (x.type === 'roll') return true;
    return x.type === 'turn' && Number.isInteger(x.gate) && (x.dir === 1 || x.dir === -1);
  },
  applyMove, autoMove, viewFor,
  status: (s) => s.status, turn: (s) => s.turn, round: (s) => s.round, config: (s) => s.config,
  totals: totalsOf,
  // 다음 판은 지난 판 꼴찌(같으면 앞 좌석)부터
  startNextRound: (s, rng) => {
    const last = s.history.at(-1) ?? [];
    const first = last.indexOf(Math.min(...last));
    Object.assign(s, deal(s.config, s.players, Math.floor(rng() * 4294967296) >>> 0, s.history, Math.max(0, first)));
  },
  continueMatch: (s, c, rng) => {
    const seed = Math.floor(rng() * 4294967296) >>> 0;
    return deal(c, s.players, seed, [...s.history], Math.floor(rng() * s.players));
  },
  roundsDone: (s) => s.history.length,
};
