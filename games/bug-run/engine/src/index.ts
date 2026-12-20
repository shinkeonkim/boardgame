import { RuleError, scoredBot, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';
import {
  CORNERS, FACES, LAYOUT, MARK_NAMES, SEAT_CORNERS, crawl, gatesFor, rotated, turnsOf,
  type Bug, type Dir, type Face, type Gate, type Step,
} from './board';

export * from './board';

export class MoveError extends RuleError {}

export const EXTRA_EMOTES: EmoteDef[] = [
  { id: 'br-come', text: '이리 와~ 🪲' },
  { id: 'br-close', text: '아깝다! 😫' },
];

/** steps: 벌레가 한 차례에 기는 칸 수 · target: 판을 끝내는 토큰 수 */
export type Config = { rounds: number; turnTimerSec: number; steps: number; target: number };
export const LIMITS = { rounds: [1, 5], turnTimerSec: [0, 60], steps: [4, 14], target: [3, 7] } as const;
export const CLASSIC: Config = { rounds: 1, turnTimerSec: 0, steps: 10, target: 5 };
export const PRESETS: { id: string; label: string; description: string; config: Config }[] = [
  { id: 'classic', label: '기본', description: '벌레가 10칸씩 기고, 토큰 5개를 먼저 모으면 이겨요', config: CLASSIC },
  { id: 'quick', label: '빠른 게임', description: '벌레가 12칸씩 빨리 기고, 토큰 3개면 이겨요', config: { ...CLASSIC, steps: 12, target: 3 } },
  { id: 'slow', label: '천천히 수 읽기', description: '벌레가 7칸씩 기어서 길을 읽기 쉬워요. 토큰 4개', config: { ...CLASSIC, steps: 7, target: 4 } },
];
/** 한 판에서 한 사람당 이만큼 차례가 지나도 아무도 목표를 못 채우면 판을 끝낸다 */
export const TURNS_PER_SEAT = 30;

export type Move = { type: 'roll' } | { type: 'turn'; gate: number; dir: 1 | -1 };
/** 마지막 일 (화면 안내·움직임용). path 는 벌레가 지나간 칸, captured 는 토큰을 받은 좌석 */
export type Last =
  | { type: 'roll'; seat: number; face: Face; n: number }
  | { type: 'turn'; seat: number; gate: number; dir: 1 | -1; from: Bug; path: Step[]; corner: number | null; captured: number | null; n: number };

export type State = {
  config: Config; players: number; round: number; status: MatchStatus;
  /** 주사위·문 섞기용 난수 상태 (mulberry32) */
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
  /** 바뀔 때마다 1씩 (화면 key · 소리) */
  n: number;
};
/** 모두 공개 정보라 뷰 = 상태 (난수 상태만 뺀다) */
export type View = Omit<State, 'rng'> & { me: number };

function next(s: { rng: number }): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (s: { rng: number }, n: number) => Math.floor(next(s) * n);

/** 문 방향을 섞고 벌레를 가운데 네 칸 중 한 곳에 새 방향으로 놓는다 */
function scatter(s: { rng: number }): { gates: Gate[]; bug: Bug } {
  const gates = LAYOUT.map((g) => ({ ...g, rot: randInt(s, turnsOf(g.shape)) }));
  const [x, y] = [[3, 3], [4, 3], [3, 4], [4, 4]][randInt(s, 4)];
  return { gates, bug: { x, y, d: randInt(s, 4) as Dir, pref: next(s) < 0.5 ? 1 : -1 } };
}

const ownersFor = (players: number) => {
  const owners = [-1, -1, -1, -1];
  SEAT_CORNERS[players].forEach((c, seat) => (owners[c] = seat));
  return owners;
};

function deal(config: Config, players: number, rng: number, history: number[][], first: number): State {
  const s = { rng };
  const { gates, bug } = scatter(s);
  return {
    config, players, round: history.length + 1, status: 'playing', rng: s.rng,
    gates, bug, owners: ownersFor(players), tokens: Array(players).fill(0), history,
    turn: first, phase: 'roll', face: null, turns: 0, last: null, n: 0,
  };
}

const clamp = (v: unknown, [lo, hi]: readonly [number, number], fb: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fb;

function sanitize(c: Partial<Config>): Config {
  return {
    rounds: clamp(c.rounds, LIMITS.rounds, CLASSIC.rounds),
    turnTimerSec: clamp(c.turnTimerSec, LIMITS.turnTimerSec, CLASSIC.turnTimerSec),
    steps: clamp(c.steps, LIMITS.steps, CLASSIC.steps),
    target: clamp(c.target, LIMITS.target, CLASSIC.target),
  };
}

const totalsOf = (s: State) => Array.from({ length: s.players }, (_, i) => s.history.reduce((a, r) => a + (r[i] ?? 0), 0));

function endRound(s: State) {
  s.history = [...s.history, [...s.tokens]];
  s.status = s.history.length >= s.config.rounds ? 'match-over' : 'round-over';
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
  const from = s.bug;
  const c = crawl(s.gates, s.owners, s.bug, s.config.steps);
  const captured = c.corner === null ? null : s.owners[c.corner];
  s.turns++;
  s.n++;
  s.last = { type: 'turn', seat, gate: move.gate, dir: move.dir, from, path: c.path, corner: c.corner, captured, n: s.n };
  s.face = null;
  s.phase = 'roll';
  if (captured !== null && captured >= 0) {
    s.tokens = s.tokens.map((t, i) => (i === captured ? t + 1 : t));
    if (s.tokens[captured] >= s.config.target) return endRound(s);
    // 함정에 빠지면 문을 다시 섞고 벌레를 가운데에 놓는다. 토큰을 받은 사람부터
    const fresh = scatter(s);
    s.gates = fresh.gates;
    s.bug = fresh.bug;
    s.turn = captured;
  } else {
    s.bug = c.bug;
    s.turn = (s.turn + 1) % s.players;
  }
  if (s.turns >= TURNS_PER_SEAT * s.players) endRound(s);
}

/** 이 수를 둔 뒤 벌레가 어디로 가는지 (봇·화면 미리 보기) */
export function outcome(v: Pick<State, 'gates' | 'owners' | 'bug' | 'config'>, gate: number, dir: 1 | -1) {
  const gates = rotated(v.gates, gate, dir);
  const c = crawl(gates, v.owners, v.bug, v.config.steps);
  return { gates, ...c, captured: c.corner === null ? null : v.owners[c.corner] };
}

/**
 * 수의 점수 (seat 입장). 이번 차례에 내 함정에 빠지면 크게 +, 남의 함정이면 크게 −.
 * deep 이면 그 뒤 벌레가 아무도 안 건드릴 때 2차례 더 기어간 길까지 보고, 내 함정까지의 거리도 본다.
 */
export function scoreMove(v: Pick<State, 'gates' | 'owners' | 'bug' | 'config'>, seat: number, gate: number, dir: 1 | -1, deep: boolean): number {
  const o = outcome(v, gate, dir);
  if (o.captured !== null) return o.captured === seat ? 1000 : -1000;
  if (!deep) return 0;
  const later = crawl(o.gates, v.owners, o.bug, v.config.steps * 2);
  let score = 0;
  if (later.corner !== null) score += v.owners[later.corner] === seat ? 300 - later.path.length * 10 : -300 + later.path.length * 10;
  const dist = (c: [number, number]) => Math.abs(c[0] - o.bug.x) + Math.abs(c[1] - o.bug.y);
  const mine = v.owners.indexOf(seat);
  const others = v.owners.flatMap((owner, k) => (owner >= 0 && owner !== seat ? [dist(CORNERS[k])] : []));
  return score - (mine >= 0 ? dist(CORNERS[mine]) * 6 : 0) + (others.length ? Math.min(...others) * 4 : 0);
}

function legalTurns(v: Pick<State, 'gates' | 'face'>): Move[] {
  return gatesFor(v.gates, v.face).flatMap((gate) => [{ type: 'turn' as const, gate, dir: 1 as const }, { type: 'turn' as const, gate, dir: -1 as const }]);
}

/** 시간 초과·대신 진행: 굴리고, 문은 바로 이득이 가장 큰 것으로 (늘 합법) */
export function autoMove(s: State, seat: number): Move {
  if (s.phase === 'roll') return { type: 'roll' };
  const moves = legalTurns(s) as Extract<Move, { type: 'turn' }>[];
  return moves.reduce((best, m) => (scoreMove(s, seat, m.gate, m.dir, true) > scoreMove(s, seat, best.gate, best.dir, true) ? m : best), moves[0]);
}

/** 봇: 쉬움은 이번 차례만 · 보통부터는 그다음 길과 거리까지 본다. 고르기 흐림은 pickByLevel */
export const bot = scoredBot<View, Move>({
  thinkMs: [600, 1300],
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
    text: `${players}명 · 함정 ${players}곳 · 벌레 ${c.steps}칸씩 · 토큰 ${c.target}개 먼저`, warnings: [], info: {},
  }),
  turnTimerSec: (c) => c.turnTimerSec,
  phaseKey: (s) => s.n,
  // 벌레가 기어가는 걸 다 보여 준 뒤 다음 수 (한 칸 0.22초)
  animMs: (s) => (s.last?.type === 'turn' ? 400 + s.last.path.length * 220 : 900),
  botPaceMs: (s) => (s.phase === 'roll' ? [500, 900] : undefined),
  newMatch(c, players, rng) {
    if (players < 2 || players > 4) throw new MoveError('벌레 몰이는 2~4명이 해요');
    return deal(c, players, Math.floor(rng() * 4294967296) >>> 0, [], 0);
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
  continueMatch: (s, c, rng) => deal(c, s.players, Math.floor(rng() * 4294967296) >>> 0, [...s.history], 0),
  roundsDone: (s) => s.history.length,
};
