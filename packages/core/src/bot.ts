/**
 * 봇 공통 모듈.
 *
 * 게임은 GameModule.bot에 Bot을 하나 꽂기만 하면 된다. 플랫폼(Rooms)이 차례가 된 봇 좌석마다
 * 그 좌석의 뷰(viewFor — 사람과 같은 정보만, 몰래 보기 없음)를 넘겨 choose를 부르고, 생각하는 시간을 둔 뒤 둔다.
 * 봇이 고른 수가 규칙에 어긋나면 autoMove로 대신 둔다 (게임이 멈추지 않게).
 *
 * 만드는 방법 (쉬운 것부터):
 *   1) 아무것도 안 함 → autoMove로 두는 "기본 봇"
 *   2) scoredBot({ legal, score }) → 할 수 있는 수를 모두 나열하고 점수를 매기면, 난이도별 고르기는 여기서 처리
 *   3) Bot.choose를 직접 구현 → 블러핑·추리처럼 상태가 필요한 게임
 * 난이도 차이는 "얼마나 자주 최선을 고르는가(pickByLevel)" + "점수 계산이 얼마나 깊은가(ctx.level을 score에서 사용)"로 낸다.
 */
import type { Rng } from './module';

export type BotLevel = 'easy' | 'normal' | 'hard' | 'expert';

export const BOT_LEVELS: { id: BotLevel; label: string; hint: string }[] = [
  { id: 'easy', label: '쉬움', hint: '자주 실수해요. 처음 해 보는 사람과 함께하기 좋아요' },
  { id: 'normal', label: '보통', hint: '무난하게 둬요' },
  { id: 'hard', label: '어려움', hint: '수를 꼼꼼히 따져요' },
  { id: 'expert', label: '아주 어려움', hint: '여러 수 앞을 끝까지 읽어요. 이기기 쉽지 않아요' },
];
/** 모든 게임이 내는 난이도. 「아주 어려움」은 깊이 읽을 수 있는 게임만 GameModule.botLevels로 연다 */
export const BASE_BOT_LEVELS: BotLevel[] = ['easy', 'normal', 'hard'];

export const isBotLevel = (x: unknown): x is BotLevel => x === 'easy' || x === 'normal' || x === 'hard' || x === 'expert';
/** 그 게임이 열어 둔 난이도로 맞춘다 (열지 않은 「아주 어려움」은 「어려움」) */
export const clampBotLevel = (level: BotLevel, levels: readonly BotLevel[] = BASE_BOT_LEVELS): BotLevel =>
  levels.includes(level) ? level : level === 'expert' ? 'hard' : 'normal';
export const botLevelLabel = (l: BotLevel) => BOT_LEVELS.find((b) => b.id === l)?.label ?? l;

export interface BotContext<View> {
  /** 이 봇 좌석에게 보이는 뷰 (사람과 똑같은 정보) */
  view: View;
  seat: number;
  level: BotLevel;
  rng: Rng;
}

export interface Bot<View, Move> {
  /** 두기 전 기다리는 시간 [최소, 최대] ms (기본 [700, 1600]) — 사람이 따라갈 수 있게 */
  thinkMs?: [number, number];
  /**
   * 같은 때에 둘 수 있는 사람(봇 아닌 좌석)이 함께 있으면 봇은 기다린다.
   * (예: 단어 맞히기에서 같은 팀 사람들이 의논하는 동안 봇이 먼저 찍지 않게. 사람끼리 정하면 봇은 안 둔다)
   */
  deferToHumans?: boolean;
  choose(ctx: BotContext<View>): Move;
}

export interface Scored<Move> {
  move: Move;
  score: number;
}

/**
 * 난이도별 고르기.
 *  - 어려움: 최고점 (동점이면 무작위)
 *  - 보통: 대부분 최고점, 가끔 상위 3개 중 하나
 *  - 쉬움: 점수를 흐리게(온도 높은 소프트맥스) 보고 고르고, 가끔은 아무거나
 */
export function pickByLevel<Move>(scored: Scored<Move>[], level: BotLevel, rng: Rng): Move {
  if (!scored.length) throw new Error('pickByLevel: 고를 수 있는 수가 없음');
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const best = sorted.filter((s) => s.score === sorted[0].score);
  const pickBest = () => best[Math.floor(rng() * best.length)].move;
  if (level === 'hard' || level === 'expert' || sorted.length === 1) return pickBest();
  if (level === 'normal') {
    if (rng() < 0.8) return pickBest();
    const top = sorted.slice(0, 3);
    return top[Math.floor(rng() * top.length)].move;
  }
  if (rng() < 0.25) return sorted[Math.floor(rng() * sorted.length)].move;
  return softmax(sorted, rng, spread(sorted) / 2 || 1);
}

function spread<Move>(s: Scored<Move>[]) {
  return s[0].score - s[s.length - 1].score;
}

/** 점수가 높을수록 잘 뽑히는 무작위 (temp가 클수록 고르게) */
export function softmax<Move>(scored: Scored<Move>[], rng: Rng, temp = 1): Move {
  const max = Math.max(...scored.map((s) => s.score));
  const w = scored.map((s) => Math.exp((s.score - max) / Math.max(1e-6, temp)));
  let r = rng() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < scored.length; i++) {
    r -= w[i];
    if (r <= 0) return scored[i].move;
  }
  return scored[scored.length - 1].move;
}

/** 할 수 있는 수를 나열하고 점수를 매기는 봇 */
export function scoredBot<View, Move>(def: {
  legal(view: View, seat: number): Move[];
  score(move: Move, ctx: BotContext<View>): number;
  thinkMs?: [number, number];
}): Bot<View, Move> {
  return {
    thinkMs: def.thinkMs,
    choose(ctx) {
      const moves = def.legal(ctx.view, ctx.seat);
      if (!moves.length) throw new Error('봇: 둘 수 있는 수가 없음');
      return pickByLevel(
        moves.map((move) => ({ move, score: def.score(move, ctx) })),
        ctx.level,
        ctx.rng,
      );
    },
  };
}

/** 0 이상 정수 무작위 */
export const randInt = (rng: Rng, n: number) => Math.floor(rng() * n);
export const pickOne = <T>(rng: Rng, xs: readonly T[]): T => xs[randInt(rng, xs.length)];

/**
 * 두 사람·정보가 다 보이는 게임용 읽기(알파베타). 한 사람이 이어서 두는 수(칼라의 한 번 더, 점과 상자의 상자 닫기)도
 * turn()으로 처리한다 — 그 자리가 나(seat)면 최대, 아니면 최소.
 * 돌려주는 값: 첫 수마다 「depth 수 앞까지 읽은 점수」 (내 입장). 노드 수를 budget으로 막아 오래 걸리지 않게.
 */
export interface SearchDef<State, Move> {
  moves(s: State): Move[];
  play(s: State, m: Move): State;
  turn(s: State): number;
  done(s: State): boolean;
  /** seat 입장에서 좋은 정도 (끝난 판이면 크게: ±10000 + 차이) */
  evaluate(s: State, seat: number): number;
  /** 좋아 보이는 수를 먼저 (가지치기가 잘 되게, 선택) */
  order?(s: State, moves: Move[]): Move[];
}
export function searchScores<State, Move>(def: SearchDef<State, Move>, root: State, seat: number, depth: number, budget = 60000): Scored<Move>[] {
  // 한 깊이씩 늘려 가며 읽고, 노드 한도를 넘기면 마지막으로 끝까지 읽은 깊이의 결과를 쓴다
  // (중간에 끊긴 깊이를 쓰면 가지마다 읽은 깊이가 달라 점수가 엉뚱해짐)
  let best: Scored<Move>[] | null = null;
  let nodes = 0;
  for (let d = 1; d <= depth; d++) {
    const r = searchDepth(def, root, seat, d, () => ++nodes > budget);
    if (!r) break;
    best = r;
    if (r.every((x) => Math.abs(x.score) >= 10000)) break; // 모든 수의 승패가 이미 정해짐
  }
  return best ?? searchDepth(def, root, seat, 1, () => false)!;
}

function searchDepth<State, Move>(def: SearchDef<State, Move>, root: State, seat: number, depth: number, over: () => boolean): Scored<Move>[] | null {
  let aborted = false;
  const ab = (s: State, d: number, alpha: number, beta: number): number => {
    if (aborted || over()) { aborted = true; return 0; }
    if (d <= 0 || def.done(s)) return def.evaluate(s, seat);
    let ms = def.moves(s);
    if (!ms.length) return def.evaluate(s, seat);
    if (def.order) ms = def.order(s, ms);
    if (def.turn(s) === seat) {
      let v = -Infinity;
      for (const m of ms) {
        v = Math.max(v, ab(def.play(s, m), d - 1, alpha, beta));
        alpha = Math.max(alpha, v);
        if (alpha >= beta) break;
      }
      return v;
    }
    let v = Infinity;
    for (const m of ms) {
      v = Math.min(v, ab(def.play(s, m), d - 1, alpha, beta));
      beta = Math.min(beta, v);
      if (alpha >= beta) break;
    }
    return v;
  };
  let ms = def.moves(root);
  if (def.order) ms = def.order(root, ms);
  // 첫 수는 창을 열어 두고 하나씩 (수마다 정확한 점수가 있어야 난이도별 고르기가 됨)
  const out = ms.map((move) => ({ move, score: ab(def.play(root, move), depth - 1, -Infinity, Infinity) }));
  return aborted ? null : out;
}

/**
 * 읽기 봇: 난이도마다 읽는 깊이가 다르고(depth), 고르기는 pickByLevel.
 * 쉬움은 한 수만 보고 흐리게, 아주 어려움은 가장 깊게.
 */
export function searchBot<View, State, Move>(def: SearchDef<State, Move> & {
  state(view: View): State;
  depth: Record<BotLevel, number>;
  budget?: Partial<Record<BotLevel, number>>;
  thinkMs?: [number, number];
}): Bot<View, Move> {
  return {
    thinkMs: def.thinkMs,
    choose(ctx) {
      const s = def.state(ctx.view);
      const scored = searchScores(def, s, ctx.seat, def.depth[ctx.level], def.budget?.[ctx.level]);
      if (!scored.length) throw new Error('봇: 둘 수 있는 수가 없음');
      return pickByLevel(scored, ctx.level, ctx.rng);
    },
  };
}
