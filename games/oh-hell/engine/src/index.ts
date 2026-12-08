import { RuleError, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';

export const EXTRA_EMOTES: EmoteDef[] = [];

export const LIMITS = { rounds: [3, 13], turnTimerSec: [0, 120] } as const;
export type Config = { rounds: number; turnTimerSec: number };
export type Suit = 0 | 1 | 2 | 3;
export type Card = { id: string; suit: Suit; rank: number };
type Play = { seat: number; card: Card };
export type Move = { type: 'bid'; bid: number } | { type: 'play'; card: string };
type RoundResult = { bids: number[]; taken: number[]; points: number[] };
type PublicState = {
  config: Config; dealer: number; round: number; turn: number; status: MatchStatus;
  size: number; phase: 'bid' | 'play'; indicator: Card;
  trick: Play[]; lastTrick: { plays: Play[]; winner: number } | null;
  bids: (number | null)[]; taken: number[]; scores: number[]; results: RoundResult[];
};
type State = PublicState & { hands: Card[][] };
export type View = PublicState & { hand: Card[]; counts: number[]; legal: string[]; legalBids: number[] };

const peak = (c: Config) => (c.rounds + 1) / 2;
const next = (seat: number, players: number) => (seat + 1) % players;
export const rank = (card: Card) => card.rank === 1 ? 14 : card.rank;

function strength(card: Card, trump: Suit, lead: Suit): number {
  return (card.suit === trump ? 32 : card.suit === lead ? 16 : 0) + rank(card);
}

export function trickWinner(plays: Play[], trump: Suit): number {
  const lead = plays[0].card.suit;
  return plays.reduce((best, play) =>
    strength(play.card, trump, lead) > strength(best.card, trump, lead) ? play : best).seat;
}

function deal(config: Config, players: number, dealer: number, rng: () => number, results: RoundResult[] = []): State {
  const round = results.length + 1;
  const size = Math.max(1, Math.min(round, config.rounds + 1 - round));
  const deck = ([0, 1, 2, 3] as const).flatMap((suit) =>
    Array.from({ length: 13 }, (_, n) => ({ id: `${suit}-${n + 1}`, suit, rank: n + 1 })));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const turn = next(dealer, players);
  const hands = Array.from({ length: players }, (): Card[] => []);
  deck.slice(0, size * players).forEach((card, i) => hands[(turn + i) % players].push(card));
  return {
    config, dealer, round, turn, size, status: 'playing', phase: 'bid',
    indicator: deck[size * players], hands, trick: [], lastTrick: null,
    bids: hands.map(() => null), taken: hands.map(() => 0), results,
    scores: hands.map((_, seat) => results.reduce((sum, result) => sum + result.points[seat], 0)),
  };
}

function legalBids(s: State, seat: number): number[] {
  if (s.status !== 'playing' || s.phase !== 'bid' || s.turn !== seat) return [];
  const previous = s.bids.reduce<number>((sum, bid) => sum + (bid ?? 0), 0);
  return Array.from({ length: s.size + 1 }, (_, bid) => bid)
    .filter((bid) => seat !== s.dealer || previous + bid !== s.size);
}

function legalCards(s: State, seat: number): Card[] {
  if (s.status !== 'playing' || s.phase !== 'play' || s.turn !== seat) return [];
  const hand = s.hands[seat];
  const same = hand.filter((card) => card.suit === s.trick[0]?.card.suit);
  return same.length ? same : hand;
}

function applyMove(s: State, seat: number, move: Move) {
  const players = s.hands.length;
  if (s.status !== 'playing' || s.turn !== seat) throw new RuleError('지금은 내 차례가 아니에요');
  if (move.type === 'bid') {
    if (!legalBids(s, seat).includes(move.bid)) throw new RuleError('지금 선택할 수 있는 예측 수를 골라 주세요');
    s.bids[seat] = move.bid;
    s.turn = next(seat, players);
    if (seat === s.dealer) s.phase = 'play';
    return;
  }

  const card = legalCards(s, seat).find((candidate) => candidate.id === move.card);
  if (!card) throw new RuleError('먼저 나온 무늬가 있으면 그 무늬를 내야 해요');
  s.hands[seat] = s.hands[seat].filter((candidate) => candidate.id !== card.id);
  s.trick.push({ seat, card });
  if (s.trick.length < players) {
    s.turn = next(seat, players);
    return;
  }
  const winner = trickWinner(s.trick, s.indicator.suit);
  s.lastTrick = { plays: s.trick, winner };
  s.trick = [];
  s.turn = winner;
  s.taken[winner]++;
  if (s.hands[winner].length) return;
  const bids = s.bids.map((bid) => bid ?? 0);
  const points = s.taken.map((taken, i) => taken === bids[i] ? 10 + taken : 0);
  s.results.push({ bids, taken: [...s.taken], points });
  s.scores = s.scores.map((total, i) => total + points[i]);
  s.status = s.round >= s.config.rounds ? 'match-over' : 'round-over';
}

function autoMove(s: State, seat: number): Move {
  if (s.phase === 'bid') {
    const estimate = Math.round(s.hands[seat].reduce((sum, card) =>
      sum + (card.suit === s.indicator.suit ? rank(card) / 16 : rank(card) >= 13 ? .45 : .05), 0));
    const bids = legalBids(s, seat);
    return { type: 'bid', bid: bids.reduce((best, bid) => Math.abs(bid - estimate) < Math.abs(best - estimate) ? bid : best) };
  }
  const trump = s.indicator.suit;
  const lead = s.trick[0]?.card.suit;
  const cards = [...legalCards(s, seat)];
  const power = (card: Card) => strength(card, trump, lead ?? card.suit);
  cards.sort((a, b) => power(a) - power(b));
  const winning = cards.filter((card) => trickWinner([...s.trick, { seat, card }], trump) === seat);
  const needsTricks = s.taken[seat] < (s.bids[seat] ?? 0);
  const card = needsTricks ? winning.at(-1) ?? cards[0] : cards.find((card) => !winning.includes(card)) ?? cards[0];
  return { type: 'play', card: card.id };
}

function bounded(value: unknown, [min, max]: readonly [number, number], fallback: number) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

const defaults: Config = { rounds: 7, turnTimerSec: 0 };
export const game: GameModule<Config, State, Move, View> = {
  id: 'oh-hell', players: { min: 3, max: 4 }, defaultConfig: defaults,
  sanitizeConfig: (c) => ({
    rounds: 2 * Math.floor(bounded(c.rounds, LIMITS.rounds, defaults.rounds) / 2) + 1,
    turnTimerSec: bounded(c.turnTimerSec, LIMITS.turnTimerSec, defaults.turnTimerSec),
  }),
  validateConfig: (_, players) => players === 3 || players === 4 ? [] : ['오 헬!은 3~4명이 해요'],
  lobbySummary: (c) => ({ text: `${c.rounds}판 · 최대 ${peak(c)}장 · 묶음 수 예측`, warnings: [], info: {} }),
  turnTimerSec: (c) => c.turnTimerSec,
  animMs: (s) => s.phase === 'bid' || s.trick.length ? 220 : 600,
  newMatch(c, players, rng) {
    if (players !== 3 && players !== 4) throw new RuleError('오 헬!은 3~4명이 해요');
    return deal(c, players, Math.floor(rng() * players), rng);
  },
  isMove(m): m is Move {
    return !!m && typeof m === 'object' && 'type' in m &&
      (m.type === 'bid' && 'bid' in m && Number.isInteger(m.bid) ||
        m.type === 'play' && 'card' in m && typeof m.card === 'string');
  },
  applyMove, autoMove,
  viewFor(s, seat) {
    const { hands, ...publicState } = s;
    return { ...publicState, hand: hands[seat] ?? [], counts: hands.map((hand) => hand.length),
      legal: legalCards(s, seat).map((card) => card.id), legalBids: legalBids(s, seat) };
  },
  status: (s) => s.status, turn: (s) => s.turn, round: (s) => s.round, config: (s) => s.config,
  totals: (s) => s.scores,
  startNextRound: (s, rng) => Object.assign(s, deal(s.config, s.hands.length, next(s.dealer, s.hands.length), rng, s.results)),
  continueMatch: (s, c, rng) => deal(c, s.hands.length, s.status === 'playing' ? s.dealer : next(s.dealer, s.hands.length), rng, s.results),
  roundsDone: (s) => s.results.length,
};
