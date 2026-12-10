import { RuleError, pickByLevel, trickCardScores, type Bot, type BotLevel, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';

export const EXTRA_EMOTES: EmoteDef[] = [];
export const LIMITS = { turnTimerSec: [0, 120] } as const;
export type Config = { target: 3 | 5; turnTimerSec: number };
export type Suit = 0 | 1 | 2 | 3;
export type Card = { id: string; suit: Suit; rank: number };
export type Play = { seat: number; card: Card };
export type Move = { type: 'play'; card: string };
type Trick = { plays: Play[]; winner: number };
type ViewState = {
  config: Config; dealer: number; round: number; turn: number; status: MatchStatus;
  trump: Suit; indicator: Card | null; trick: Play[]; lastTrick: Trick | null;
  taken: number[]; scores: number[]; results: number[][];
};
export type State = ViewState & { hands: Card[][] };
export type View = ViewState & { hand: Card[]; counts: number[]; legal: string[] };

const next = (seat: number) => (seat + 1) % 4;
export const teamOf = (seat: number) => seat % 2;
const rank = (card: Card) => card.rank === 1 ? 14 : card.rank;

export function trickWinner(plays: Play[], trump: Suit): number {
  const lead = plays[0].card.suit;
  const power = (card: Card) => (card.suit === trump ? 32 : card.suit === lead ? 16 : 0) + rank(card);
  return plays.reduce((best, play) => power(play.card) > power(best.card) ? play : best).seat;
}

function deal(config: Config, dealer: number, rng: () => number, scores = [0, 0], results: number[][] = []): State {
  const deck = ([0, 1, 2, 3] as const).flatMap((suit) => Array.from({ length: 13 }, (_, n) => ({ id: `${suit}-${n + 1}`, suit, rank: n + 1 })));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const hands: Card[][] = [[], [], [], []];
  deck.forEach((card, i) => hands[(dealer + 1 + i) % 4].push(card));
  const indicator = deck[51];
  return {
    config, dealer, round: results.length + 1, turn: next(dealer), status: 'playing',
    trump: indicator.suit, indicator, trick: [], lastTrick: null, hands, taken: [0, 0], scores, results,
  };
}

export function legalCards(s: State, seat: number): Card[] {
  if (s.status !== 'playing' || s.turn !== seat) return [];
  const hand = s.hands[seat];
  const lead = s.trick[0]?.card.suit;
  const same = hand.filter((card) => card.suit === lead);
  return same.length ? same : hand;
}

export function viewFor(s: State, seat: number): View {
  const { hands, ...publicState } = s;
  return { ...publicState, hand: hands[seat] ?? [], counts: hands.map((hand) => hand.length), legal: legalCards(s, seat).map((card) => card.id) };
}

function applyMove(s: State, seat: number, move: Move) {
  if (s.status !== 'playing' || s.turn !== seat) throw new RuleError('지금은 카드를 낼 수 없어요');
  const card = legalCards(s, seat).find((c) => c.id === move.card);
  if (!card) throw new RuleError('먼저 나온 무늬가 있으면 그 무늬를 내야 해요');
  s.hands[seat] = s.hands[seat].filter((c) => c.id !== card.id);
  if (seat === s.dealer) s.indicator = null;
  s.trick.push({ seat, card });
  if (s.trick.length < 4) {
    s.turn = next(seat);
    return;
  }
  const winner = trickWinner(s.trick, s.trump);
  s.lastTrick = { plays: s.trick, winner };
  s.trick = [];
  s.turn = winner;
  s.taken[teamOf(winner)]++;
  if (s.taken[0] + s.taken[1] < 13) return;
  const earned = s.taken.map((count) => Math.max(0, count - 6));
  s.results.push(earned);
  s.scores = s.scores.map((score, team) => score + earned[team]);
  s.status = s.scores.some((score) => score >= s.config.target) ? 'match-over' : 'round-over';
}

function autoMove(s: State, seat: number): Move {
  const v = viewFor(s, seat);
  const candidates = v.hand.filter((card) => v.legal.includes(card.id));
  const cost = (card: Card) => (card.suit === v.trump ? 16 : 0) + rank(card);
  candidates.sort((a, b) => cost(a) - cost(b));
  const allyWinning = v.trick.length > 0 && teamOf(trickWinner(v.trick, v.trump)) === teamOf(seat);
  const winner = v.trick.length > 0 && !allyWinning
    ? candidates.find((card) => trickWinner([...v.trick, { seat, card }], v.trump) === seat)
    : undefined;
  return { type: 'play', card: (winner ?? candidates[0]).id };
}

export const game: GameModule<Config, State, Move, View> = {
  id: 'whist', players: { min: 4, max: 4 }, defaultConfig: { target: 5, turnTimerSec: 0 },
  sanitizeConfig: (c) => ({
    target: c.target === 3 ? 3 : 5,
    turnTimerSec: typeof c.turnTimerSec === 'number' && Number.isFinite(c.turnTimerSec) ? Math.min(120, Math.max(0, Math.round(c.turnTimerSec))) : 0,
  }),
  validateConfig: (_, seats) => seats === 4 ? [] : ['휘스트는 4명이 해요'],
  lobbySummary: (c) => ({ text: `4명 · 맞은편과 팀 · 먼저 ${c.target}점을 얻으면 이겨요`, warnings: [], info: {} }),
  turnTimerSec: (c) => c.turnTimerSec,
  animMs: (s) => s.trick.length ? 220 : 650,
  newMatch(c, seats, rng) {
    if (seats !== 4) throw new RuleError('휘스트는 4명이 해요');
    return deal(c, Math.floor(rng() * 4), rng);
  },
  isMove(m): m is Move {
    return !!m && typeof m === 'object' && 'type' in m && m.type === 'play' && 'card' in m && typeof m.card === 'string';
  },
  applyMove, autoMove, viewFor,
  status: (s) => s.status, turn: (s) => s.turn, round: (s) => s.round, config: (s) => s.config,
  totals: (s) => [0, 1, 0, 1].map((team) => s.scores[team]),
  startNextRound: (s, rng) => Object.assign(s, deal(s.config, next(s.dealer), rng, s.scores, s.results)),
  continueMatch: (s, c, rng) => deal(c, s.status === 'playing' ? s.dealer : next(s.dealer), rng, [...s.scores], [...s.results]),
  roundsDone: (s) => s.results.length,
};

const smart = (level: BotLevel) => level === 'hard' || level === 'expert';
/** 휘스트 봇: 같은 편이 이기고 있으면 낮게, 아니면 가장 싸게 이기기 — 어려움은 둘째 자리 낮게·으뜸패 많으면 먼저 */
export const bot: Bot<View, Move> = {
  thinkMs: [500, 1200],
  choose({ view: v, seat, level, rng }) {
    const legal = v.hand.filter((c) => v.legal.includes(c.id));
    const scored = trickCardScores({
      seat, players: 4, hand: v.hand, legal, trick: v.trick, want: 'win', smart: smart(level),
      winnerOf: (plays) => trickWinner(plays, v.trump),
      strength: (c) => (c.suit === v.trump ? 32 : 0) + rank(c),
      isTrump: (c) => c.suit === v.trump,
      partner: (other) => teamOf(other) === teamOf(seat),
    });
    return pickByLevel(scored.map(({ card, score }) => ({ move: { type: 'play' as const, card: card.id }, score })), level, rng);
  },
};
game.bot = bot;
