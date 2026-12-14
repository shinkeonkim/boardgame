import { RuleError, pickByLevel, type Bot, type EmoteDef, type GameModule, type MatchStatus, type Scored } from '@bg/core';
import {
  TAB, blockReason, canOnFound, cardOf, dealBoard, foundTotal, foundationCandidates, locate, newDeck, solvable, targetsFor,
  type BoardView, type Card, type Move, type TabCard, type Target,
} from './board';

export * from './board';

export class MoveError extends RuleError {}

export const EXTRA_EMOTES: EmoteDef[] = [
  { id: 'sl-king', text: 'K 나와라 👑' },
  { id: 'sl-stuck', text: '막혔어… 😵' },
];

/** draw: 한 번에 넘기는 장수 · unlimited: 더미를 몇 번이든 다시 넘김 · redeals: 아니면 다시 넘기는 횟수 */
export type Config = { rounds: number; turnTimerSec: number; draw: '1' | '3'; unlimited: boolean; redeals: number };
export const LIMITS = { rounds: [1, 5], turnTimerSec: [0, 0], redeals: [0, 3] } as const;
export const CLASSIC: Config = { rounds: 1, turnTimerSec: 0, draw: '3', unlimited: true, redeals: 2 };
const defaults: Config = { rounds: 1, turnTimerSec: 0, draw: '1', unlimited: true, redeals: 2 };
export const PRESETS: { id: string; label: string; description: string; config: Config }[] = [
  { id: 'easy', label: '한 장씩 (기본)', description: '한 장씩 넘기고, 더미는 몇 번이든 다시 넘겨요', config: defaults },
  { id: 'classic', label: '세 장씩 (클래식)', description: '세 장씩 넘기고 맨 위 카드만 써요. 더미는 몇 번이든 다시 넘겨요', config: CLASSIC },
  { id: 'hard', label: '한 바퀴만', description: '한 장씩 넘기고, 더미를 다시 넘길 수 없어요', config: { ...defaults, unlimited: false, redeals: 0 } },
];

/** 한 사람의 판 (모두 같은 순서로 섞은 카드를 받는다) */
type Player = {
  tab: TabCard[][]; stock: Card[]; waste: Card[]; found: number[];
  moves: number; recycles: number;
  /** 진전 없이 더미를 다시 넘긴 횟수 (자동 진행·봇이 무한히 넘기지 않게) */
  idle: number;
  done: boolean; cleared: boolean;
  last: Last | null;
};
/** 소리·안내용 마지막 동작 */
export type Last = { type: 'draw' | 'recycle' | 'tab' | 'found' | 'flip' | 'auto' | 'finish' | 'clear'; n: number };
type State = {
  config: Config; players: number; round: number; status: MatchStatus;
  boards: Player[];
  /** 끝난 판마다 좌석별 올린 장수 */
  history: number[][];
  /** 이번 판에 다 올린 좌석 (먼저 올린 순) */
  clearedBy: number[];
};

export type Rival = { found: number[]; total: number; moves: number; done: boolean; cleared: boolean };
export type View = {
  config: Config; players: number; round: number; status: MatchStatus; me: number;
  /** 내 판 (관전자면 null) */
  board: BoardView | null;
  /** 관전자는 모든 판을 본다 (뒤집힌 카드는 가림) */
  boards: BoardView[] | null;
  rivals: Rival[];
  history: number[][];
  clearedBy: number[];
  moves: number; recycles: number; idle: number; done: boolean; last: Last | null;
  /** 지금 더미를 넘길 수 있는지 · 남은 다시 넘기기 횟수(null = 무제한) */
  canDraw: boolean; redealsLeft: number | null;
  /** 움직일 수 있는 카드 → 놓을 수 있는 곳 */
  targets: Record<string, Target[]>;
  /** 기초 더미로 바로 올릴 수 있는 카드가 있는지 · 남은 카드를 모두 자동으로 올릴 수 있는지 */
  canAuto: boolean; solvable: boolean;
};

const clamp = (v: unknown, [lo, hi]: readonly [number, number], fb: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fb;

function deal(config: Config, players: number, rng: () => number, history: number[][]): State {
  const deck = newDeck(rng);
  const boards = Array.from({ length: players }, (): Player => ({
    ...dealBoard(deck), moves: 0, recycles: 0, idle: 0, done: false, cleared: false, last: null,
  }));
  return { config, players, round: history.length + 1, status: 'playing', boards, history, clearedBy: [] };
}

const boardView = (p: Player): BoardView => ({
  tab: p.tab.map((pile, i) => pile.map((c, k) => (c.up ? c : { id: `d${i}-${k}`, suit: -1, rank: 0, up: false }))),
  waste: p.waste, found: p.found, stock: p.stock.length,
});
const fullView = (p: Player): BoardView => ({ tab: p.tab, waste: p.waste, found: p.found, stock: p.stock.length });

const recycleAllowed = (c: Config, p: Player) => c.unlimited || p.recycles < c.redeals;
const canDraw = (c: Config, p: Player) => p.stock.length > 0 || (p.waste.length > 0 && recycleAllowed(c, p));

export const actors = (s: State) => (s.status === 'playing' ? s.boards.flatMap((b, i) => (b.done ? [] : [i])) : []);

/** 앞면이 드러나면 뒤집는다 */
function flipTop(pile: TabCard[]): boolean {
  const top = pile.at(-1);
  if (top && !top.up) {
    top.up = true;
    return true;
  }
  return false;
}

function moveCard(p: Player, id: string, to: Target): Last['type'] {
  const b = fullView(p);
  const reason = blockReason(b, id, to);
  if (reason) throw new MoveError(reason);
  const where = locate(b, id)!;
  let cards: Card[];
  if (where.from === 'waste') cards = [p.waste.pop()!];
  else if (where.from === 'found') {
    const c = cardOf(id);
    p.found[c.suit]--;
    cards = [c];
  } else cards = p.tab[where.pile].splice(where.index);
  let flipped = false;
  if (where.from === 'tab') flipped = flipTop(p.tab[where.pile]);
  if (to === 'f') p.found[cards[0].suit] = cards[0].rank;
  else p.tab[Number(to.slice(1))].push(...cards.map((c) => ({ id: c.id, suit: c.suit, rank: c.rank, up: true })));
  // 진전: 기초 더미가 늘거나, 뒤집힌 카드가 드러나거나, 버린 더미가 줄었다
  if (to === 'f' || flipped || where.from === 'waste') p.idle = 0;
  return flipped ? 'flip' : to === 'f' ? 'found' : 'tab';
}

function endCheck(s: State, seat: number) {
  const p = s.boards[seat];
  if (foundTotal(p.found) === 52 && !p.cleared) {
    p.cleared = true;
    p.done = true;
    p.last = { type: 'clear', n: p.moves };
    s.clearedBy.push(seat);
  }
  // 누군가 다 올리면 그 판은 바로 끝 (경주). 아니면 모두 끝냈을 때
  if (s.clearedBy.length || s.boards.every((b) => b.done)) {
    for (const b of s.boards) b.done = true;
    s.history.push(s.boards.map((b) => foundTotal(b.found)));
    s.status = s.history.length >= s.config.rounds ? 'match-over' : 'round-over';
  }
}

export function applyMove(s: State, seat: number, move: Move) {
  if (s.status !== 'playing') throw new MoveError('지금은 판이 끝났어요');
  const p = s.boards[seat];
  if (!p) throw new MoveError('관전 중에는 둘 수 없어요');
  if (p.done) throw new MoveError('이미 이번 판을 끝냈어요. 다른 사람을 기다려요');
  const c = s.config;
  if (move.type === 'draw') {
    if (p.stock.length) {
      const n = Math.min(Number(c.draw), p.stock.length);
      for (let i = 0; i < n; i++) p.waste.push(p.stock.pop()!);
      p.last = { type: 'draw', n };
    } else if (!p.waste.length) throw new MoveError('넘길 카드가 없어요');
    else if (!recycleAllowed(c, p)) throw new MoveError(c.redeals ? `더미는 ${c.redeals}번까지만 다시 넘길 수 있어요` : '이 설정에서는 더미를 다시 넘길 수 없어요');
    else {
      p.stock = p.waste.reverse();
      p.waste = [];
      p.recycles++;
      p.idle++;
      p.last = { type: 'recycle', n: p.recycles };
    }
  } else if (move.type === 'move') {
    p.last = { type: moveCard(p, move.card, move.to), n: 1 };
  } else if (move.type === 'auto') {
    let n = 0;
    for (let ids = foundationCandidates(fullView(p)); ids.length; ids = foundationCandidates(fullView(p))) {
      moveCard(p, ids[0], 'f');
      n++;
    }
    if (!n) throw new MoveError('기초 더미로 올릴 카드가 없어요');
    p.last = { type: 'auto', n };
  } else {
    p.done = true;
    p.last = { type: 'finish', n: foundTotal(p.found) };
  }
  p.moves++;
  endCheck(s, seat);
}

/** 할 수 있는 모든 수 (봇·자동 진행이 고른다). 줄 사이 옮기기는 뒤집힌 카드를 드러낼 때만 (빙빙 돌지 않게) */
export type MoveKind = 'found' | 'reveal' | 'unblock' | 'waste' | 'draw';
export function usefulMoves(b: BoardView, drawable: boolean, unblock = false): { move: Move; kind: MoveKind }[] {
  const out: { move: Move; kind: MoveKind }[] = [];
  for (const id of foundationCandidates(b)) out.push({ move: { type: 'move', card: id, to: 'f' }, kind: 'found' });
  for (let p = 0; p < TAB; p++) {
    const pile = b.tab[p];
    const base = pile.findIndex((c) => c.up);
    if (base < 0) continue;
    // 맨 아래 앞면 카드부터 통째로 옮겨 뒤집힌 카드(또는 K 아래 빈 줄)를 드러낸다
    if (base === 0 && pile[0].rank === 13) continue;
    for (const to of targetsFor(b, pile[base].id)) if (to !== 'f') out.push({ move: { type: 'move', card: pile[base].id, to }, kind: 'reveal' });
    // 줄 중간을 떼어 옮겨, 그 아래 카드를 기초 더미로 올릴 수 있게 한다 (봇 어려움만)
    if (unblock) for (let j = base + 1; j < pile.length; j++) {
      if (!canOnFound(pile[j - 1], b.found)) continue;
      for (const to of targetsFor(b, pile[j].id)) if (to !== 'f') out.push({ move: { type: 'move', card: pile[j].id, to }, kind: 'unblock' });
    }
  }
  const top = b.waste.at(-1);
  if (top) for (const to of targetsFor(b, top.id)) if (to !== 'f') out.push({ move: { type: 'move', card: top.id, to }, kind: 'waste' });
  if (drawable) out.push({ move: { type: 'draw' }, kind: 'draw' });
  return out;
}

/** 시간 초과·대신 진행·봇이 틀렸을 때: 늘 합법이고, 진전이 없으면 끝내기로 판이 반드시 끝난다 */
export function autoMove(s: State, seat: number): Move {
  const p = s.boards[seat];
  if (!p || p.done || s.status !== 'playing') return { type: 'finish' };
  const moves = usefulMoves(fullView(p), canDraw(s.config, p) && p.idle < 2);
  const order = ['found', 'reveal', 'waste', 'draw'] as const;
  for (const k of order) {
    const m = moves.find((x) => x.kind === k);
    if (m) return m.move;
  }
  return { type: 'finish' };
}

export function viewFor(s: State, seat: number): View {
  const p = s.boards[seat];
  const board = p ? boardView(p) : null;
  const targets: Record<string, Target[]> = {};
  if (board && !p.done && s.status === 'playing') {
    const ids = [board.waste.at(-1)?.id, ...board.tab.flatMap((pile) => pile.filter((c) => c.up).map((c) => c.id)),
      ...board.found.flatMap((r, suit) => (r ? [`${suit}-${r}`] : []))];
    for (const id of ids) if (id) {
      const t = targetsFor(board, id);
      if (t.length) targets[id] = t;
    }
  }
  return {
    config: s.config, players: s.players, round: s.round, status: s.status, me: p ? seat : -1,
    board, boards: p ? null : s.boards.map(boardView),
    rivals: s.boards.map((b) => ({ found: [...b.found], total: foundTotal(b.found), moves: b.moves, done: b.done, cleared: b.cleared })),
    history: s.history, clearedBy: s.clearedBy,
    moves: p?.moves ?? 0, recycles: p?.recycles ?? 0, idle: p?.idle ?? 0, done: p?.done ?? true, last: p?.last ?? null,
    canDraw: !!p && !p.done && canDraw(s.config, p),
    redealsLeft: s.config.unlimited ? null : Math.max(0, s.config.redeals - (p?.recycles ?? 0)),
    targets,
    canAuto: !!board && !p.done && foundationCandidates(board).length > 0,
    solvable: !!board && !p.done && solvable(board),
  };
}

const totalsOf = (s: State) => Array.from({ length: s.players }, (_, i) => s.history.reduce((a, r) => a + (r[i] ?? 0), 0));

function sanitize(c: Partial<Config>): Config {
  return {
    rounds: clamp(c.rounds, LIMITS.rounds, defaults.rounds),
    turnTimerSec: 0,
    draw: c.draw === '3' ? '3' : '1',
    unlimited: typeof c.unlimited === 'boolean' ? c.unlimited : defaults.unlimited,
    redeals: clamp(c.redeals, LIMITS.redeals, defaults.redeals),
  };
}

const ruleText = (c: Config) => `${c.draw}장씩 넘기기 · ${c.unlimited ? '더미 무제한' : c.redeals ? `다시 넘기기 ${c.redeals}번` : '다시 넘기기 없음'}`;

export const game: GameModule<Config, State, Move, View> = {
  id: 'solitaire', players: { min: 1, max: 4 }, defaultConfig: defaults,
  sanitizeConfig: sanitize,
  validateConfig: (_, players) => (players >= 1 && players <= 4 ? [] : ['솔리테어는 1~4명이 해요']),
  lobbySummary: (c, players) => ({
    text: `${players === 1 ? '혼자' : `${players}명이 같은 패로 겨루기`} · ${c.rounds}판 · ${ruleText(c)}`, warnings: [], info: {},
  }),
  turnTimerSec: () => 0,
  animMs: () => 200,
  botPaceMs: () => [900, 1800],
  newMatch(c, players, rng) {
    if (players < 1 || players > 4) throw new MoveError('솔리테어는 1~4명이 해요');
    return deal(c, players, rng, []);
  },
  isMove(m): m is Move {
    if (!m || typeof m !== 'object' || !('type' in m)) return false;
    const x = m as Record<string, unknown>;
    if (x.type === 'draw' || x.type === 'auto' || x.type === 'finish') return true;
    return x.type === 'move' && typeof x.card === 'string' && typeof x.to === 'string' && /^(f|t[0-6])$/.test(x.to);
  },
  applyMove, autoMove, viewFor, actors,
  status: (s) => s.status, turn: (s) => actors(s)[0] ?? 0, round: (s) => s.round, config: (s) => s.config,
  totals: totalsOf,
  startNextRound: (s, rng) => Object.assign(s, deal(s.config, s.players, rng, s.history)),
  continueMatch: (s, c, rng) => deal(c, s.players, rng, [...s.history]),
  roundsDone: (s) => s.history.length,
};

/**
 * 봇: 자기 판의 뷰만 보고 둔다.
 *  - 어려움: 뒤집힌 카드가 많은 줄부터 드러내고, 상대 색 기초 더미가 따라오지 못한 카드는 기초 더미에 아껴 둔다(줄에 받침으로 씀)
 *  - 쉬움·보통: 같은 수 목록을 흐리게 고른다 (pickByLevel)
 */
export const bot: Bot<View, Move> = {
  thinkMs: [700, 1400],
  choose({ view: v, level, rng }) {
    const b = v.board;
    if (!b || v.done) return { type: 'finish' };
    if (v.solvable) return { type: 'auto' };
    const smart = level === 'hard' || level === 'expert';
    const moves = usefulMoves(b, v.canDraw && v.idle < 2, smart);
    if (!moves.length) return { type: 'finish' };
    const hidden = (p: number) => b.tab[p].filter((c) => !c.up).length;
    const scored: Scored<Move>[] = moves.map(({ move, kind }) => {
      if (kind === 'draw') return { move, score: 1 };
      const m = move as Extract<Move, { type: 'move' }>;
      const card = cardOf(m.card);
      if (kind === 'found') {
        if (!smart) return { move, score: 40 };
        // 상대 색 두 무늬가 rank-1 이상 올라가 있으면 이 카드는 더 이상 받침으로 필요 없다
        const opp = card.suit === 0 || card.suit === 3 ? [1, 2] : [0, 3];
        const safe = card.rank <= 2 || opp.every((s) => b.found[s] >= card.rank - 1);
        const fromPile = b.tab.findIndex((pile) => pile.at(-1)?.id === m.card);
        const reveals = fromPile >= 0 && hidden(fromPile) > 0 && b.tab[fromPile].length - hidden(fromPile) === 1;
        return { move, score: safe || reveals ? 60 + (reveals ? hidden(fromPile) * 4 : 0) : 38 };
      }
      // 기초 더미로 가는 수(38 이상)보다 낮게 두어, 뗀 다음에는 꼭 올리고 같은 줄을 되돌리지 않는다
      if (kind === 'unblock') return { move, score: 34 };
      if (kind === 'reveal') {
        const from = b.tab.findIndex((pile) => pile.some((c) => c.id === m.card));
        const to = Number(m.to.slice(1));
        const emptyTarget = b.tab[to].length === 0;
        if (!smart) return { move, score: 30 };
        // K를 빈 줄로 옮기는 것도 아래가 뒤집혀 있을 때만 의미가 있다
        return { move, score: 45 + hidden(from) * 5 - (emptyTarget && hidden(from) === 0 ? 40 : 0) };
      }
      // 버린 더미 → 줄
      return { move, score: smart ? 28 + (card.rank === 13 ? -6 : 0) : 25 };
    });
    return pickByLevel(scored, level, rng);
  },
};
game.bot = bot;
