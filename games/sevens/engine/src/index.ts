import { RuleError, pickByLevel, type Bot, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';

export const EXTRA_EMOTES: EmoteDef[] = [];
export const LIMITS = { rounds: [1, 5], turnTimerSec: [0, 120] } as const;
export type Config = { rounds: number; turnTimerSec: number };
export type Card = { id: string; suit: number; rank: number };
export type Move = { type: 'play'; card: string } | { type: 'pass' };
export type Span = { low: number; high: number };
type Event = { type: 'play'; seat: number; card: Card } | { type: 'pass'; seat: number };
type PublicState = {
  config: Config; players: number; dealer: number; turn: number; round: number; status: MatchStatus;
  spans: (Span | null)[]; winners: number[]; last: Event | null;
};
type State = PublicState & { hands: Card[][] };
export type View = PublicState & { hand: Card[]; counts: number[]; legal: string[] };

export const sequence = (rank: number) => rank === 1 ? 14 : rank;
const defaults: Config = { rounds: 1, turnTimerSec: 0 };
const next = (seat: number, players: number) => (seat + 1) % players;

export function canPlay(card: Card, span: Span | null): boolean {
  const value = sequence(card.rank);
  return span === null ? value === 7 : value === span.low - 1 || value === span.high + 1;
}

function deal(config: Config, players: number, dealer: number, rng: () => number, winners: number[] = []): State {
  const deck = Array.from({ length: 52 }, (_, i) => {
    const suit = Math.floor(i / 13);
    const rank = i % 13 + 1;
    return { id: `${suit}-${rank}`, suit, rank };
  });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const turn = next(dealer, players);
  const hands = Array.from({ length: players }, (): Card[] => []);
  deck.forEach((card, i) => hands[(turn + i) % players].push(card));
  return { config, players, dealer, turn, round: winners.length + 1, status: 'playing', spans: [null, null, null, null], winners, last: null, hands };
}

function legal(s: State, seat: number): Card[] {
  if (s.status !== 'playing' || seat !== s.turn) return [];
  return s.hands[seat].filter((card) => canPlay(card, s.spans[card.suit]));
}

function applyMove(s: State, seat: number, move: Move) {
  if (s.status !== 'playing' || seat !== s.turn) throw new RuleError('지금은 내 차례가 아니에요');
  const available = legal(s, seat);
  if (move.type === 'pass') {
    if (available.length) throw new RuleError('놓을 수 있는 카드가 있어요');
    s.last = { type: 'pass', seat };
  } else {
    const card = available.find((item) => item.id === move.card);
    if (!card) throw new RuleError('7을 놓거나 같은 무늬의 줄 끝에 이어 주세요');
    const value = sequence(card.rank);
    const span = s.spans[card.suit];
    s.spans[card.suit] = span ? { low: Math.min(span.low, value), high: Math.max(span.high, value) } : { low: 7, high: 7 };
    s.hands[seat] = s.hands[seat].filter((item) => item.id !== card.id);
    s.last = { type: 'play', seat, card };
    if (!s.hands[seat].length) {
      s.winners.push(seat);
      s.status = s.round >= s.config.rounds ? 'match-over' : 'round-over';
      return;
    }
  }
  s.turn = next(seat, s.players);
}

export function viewFor(s: State, seat: number): View {
  const { hands, ...visible } = s;
  return { ...visible, hand: hands[seat] ?? [], counts: hands.map((hand) => hand.length), legal: legal(s, seat).map((card) => card.id) };
}

function autoMove(s: State, seat: number): Move {
  const available = legal(s, seat);
  if (!available.length) return { type: 'pass' };
  // Prioritize distant cards when their sequence is open, then start suits held by this seat.
  const weight = (card: Card) => Math.abs(sequence(card.rank) - 7) * 2 +
    s.hands[seat].filter((item) => item.suit === card.suit).length;
  available.sort((a, b) => weight(b) - weight(a));
  return { type: 'play', card: available[0].id };
}

function clamp(value: unknown, [min, max]: readonly [number, number], fallback: number) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

export const game: GameModule<Config, State, Move, View> = {
  id: 'sevens', players: { min: 3, max: 4 }, defaultConfig: defaults,
  sanitizeConfig: (c) => ({
    rounds: clamp(c.rounds, LIMITS.rounds, defaults.rounds),
    turnTimerSec: clamp(c.turnTimerSec, LIMITS.turnTimerSec, defaults.turnTimerSec),
  }),
  validateConfig: (_, players) => players === 3 || players === 4 ? [] : ['세븐스는 3~4명이 해요'],
  lobbySummary: (c, players) => ({ text: `${players}명 · ${c.rounds}판 · 7부터 같은 무늬 잇기`, warnings: [], info: {} }),
  turnTimerSec: (c) => c.turnTimerSec,
  animMs: () => 250,
  newMatch(c, players, rng) {
    if (players !== 3 && players !== 4) throw new RuleError('세븐스는 3~4명이 해요');
    return deal(c, players, Math.floor(rng() * players), rng);
  },
  isMove(m): m is Move {
    return !!m && typeof m === 'object' && 'type' in m &&
      (m.type === 'pass' || (m.type === 'play' && 'card' in m && typeof m.card === 'string'));
  },
  applyMove, autoMove, viewFor,
  status: (s) => s.status, turn: (s) => s.turn, round: (s) => s.round, config: (s) => s.config,
  totals: (s) => s.hands.map((_, seat) => s.winners.filter((winner) => winner === seat).length),
  startNextRound: (s, rng) => Object.assign(s, deal(s.config, s.players, next(s.dealer, s.players), rng, s.winners)),
  continueMatch: (s, c, rng) => deal(c, s.players, s.status === 'playing' ? s.dealer : next(s.dealer, s.players), rng, [...s.winners]),
  roundsDone: (s) => s.winners.length,
};

/**
 * 어려움 점수: 이 카드를 놓으면 줄이 그 방향으로 열린다.
 *  - 그 방향에 내 카드가 더 있으면 좋음 (곧 또 낼 수 있고, 남을 막을 일도 없음)
 *  - 내 다음 카드까지 사이에 있는 남의 카드 수만큼 나쁨 (남에게 길을 열어 줌)
 *  - 그 방향에 내 카드가 하나도 없으면 아껴 둠 (남을 막는 카드)
 */
function openingScore(card: Card, hand: Card[], span: Span | null): number {
  const v = sequence(card.rank);
  const mine = new Set(hand.filter((c) => c.suit === card.suit).map((c) => sequence(c.rank)));
  const dirs = span === null ? [-1, 1] : [v < span.low ? -1 : 1];
  let score = 0;
  for (const d of dirs) {
    let gap = 0;
    let found = false;
    let chain = 0;
    for (let x = v + d; x >= 2 && x <= 14; x += d) {
      if (mine.has(x)) {
        if (!found && gap === 0) chain++;
        found = true;
        if (gap > 0) break;
      } else if (found) break;
      else gap++;
    }
    const further = [...mine].filter((x) => (x - v) * d > 0).length;
    if (!further) score -= 6;
    else score += chain * 3 + further * 2 - gap * 1.5;
  }
  return score;
}

/** 세븐스 봇: 쉬움·보통은 끝에 가까운 카드부터, 어려움은 내 카드로 이어질 줄만 열고 남을 막는 카드는 아낌 */
export const bot: Bot<View, Move> = {
  thinkMs: [500, 1200],
  choose({ view: v, level, rng }) {
    const legalCards = v.hand.filter((c) => v.legal.includes(c.id));
    if (!legalCards.length) return { type: 'pass' };
    const smart = level === 'hard' || level === 'expert';
    const scored = legalCards.map((card) => ({
      move: { type: 'play' as const, card: card.id },
      score: smart ? openingScore(card, v.hand, v.spans[card.suit])
        : Math.abs(sequence(card.rank) - 7) * 2 + v.hand.filter((c) => c.suit === card.suit).length,
    }));
    return pickByLevel(scored, level, rng);
  },
};
game.bot = bot;
