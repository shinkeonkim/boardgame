import { RuleError, pickByLevel, trickCardScores, type Bot, type BotLevel, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';

export const EXTRA_EMOTES: EmoteDef[] = [];
export const LIMITS = { turnTimerSec: [0, 120] } as const;
export const RANKS = [7, 8, 12, 13, 10, 1, 9, 11];
export const MIN_BID = 15;
export const MAX_BID = 29;
export type Suit = 0 | 1 | 2 | 3;
export type Card = { id: string; suit: Suit; rank: number };
export type Play = { seat: number; card: Card };
export type Phase = 'bid' | 'trump' | 'play';
export type Config = { target: 3 | 6; turnTimerSec: number };
export type Move = { type: 'bid'; points: number } | { type: 'pass' } | { type: 'trump'; suit: Suit } | { type: 'reveal' } | { type: 'play'; card: string };
export interface Result { bidder: number; bid: number; points: number[]; delta: number }
export interface State {
  config: Config; round: number; dealer: number; turn: number; phase: Phase; status: MatchStatus;
  hands: Card[][]; stock: Card[][]; bidder: number; bid: number; passes: number;
  trump: Suit | null; revealed: boolean; trick: Play[]; lastTrick: { plays: Play[]; winner: number } | null;
  tricks: number; points: number[]; scores: number[]; results: Result[];
}
export interface View {
  config: Config; round: number; dealer: number; turn: number; phase: Phase; status: MatchStatus;
  hand: Card[]; counts: number[]; bidder: number; bid: number; trump: Suit | null;
  revealed: boolean; trick: Play[]; lastTrick: State['lastTrick']; tricks: number;
  points: number[]; scores: number[]; results: Result[]; legal: string[]; reveal: boolean;
}

const next = (seat: number) => (seat + 1) % 4;
export const teamOf = (seat: number) => seat % 2;
export const cardPoints = (card: Card) => card.rank === 11 ? 3 : card.rank === 9 ? 2 : card.rank === 1 || card.rank === 10 ? 1 : 0;
const isSuit = (s: unknown): s is Suit => s === 0 || s === 1 || s === 2 || s === 3;

function deal(config: Config, dealer: number, rng: () => number, scores = [0, 0], results: Result[] = []): State {
  const deck = ([0, 1, 2, 3] as const).flatMap((suit) => RANKS.map((rank) => ({ id: `${suit}-${rank}`, suit, rank })));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const packet = (offset: number) => [0, 1, 2, 3].map((seat) => deck.slice(offset + 4 * seat, offset + 4 * (seat + 1)));
  return {
    config, round: results.length + 1, dealer, turn: next(dealer), phase: 'bid', status: 'playing',
    hands: packet(0), stock: packet(16), bidder: -1, bid: 0, passes: 0, trump: null, revealed: false,
    trick: [], lastTrick: null, tricks: 0, points: [0, 0], scores, results,
  };
}

function following(s: State, seat: number): Card[] {
  return s.trick.length ? s.hands[seat].filter((card) => card.suit === s.trick[0].card.suit) : [];
}

export function mustReveal(s: State, seat: number): boolean {
  return s.phase === 'play' && s.turn === seat && s.trick.length > 0 && !s.revealed && following(s, seat).length === 0;
}

export function legalCards(s: State, seat: number): Card[] {
  if (s.status !== 'playing' || s.phase !== 'play' || seat !== s.turn || mustReveal(s, seat)) return [];
  const follow = following(s, seat);
  return follow.length ? follow : s.hands[seat];
}

export function trickWinner(plays: Play[], trump: Suit | null): number {
  const lead = plays[0].card.suit;
  const power = (card: Card) => (
    trump !== null && card.suit === trump ? 16 : card.suit === lead ? 8 : 0
  ) + RANKS.indexOf(card.rank);
  return plays.reduce((best, play) => power(play.card) > power(best.card) ? play : best).seat;
}

function auctionWon(s: State) {
  if (s.bidder === -1) {
    s.bidder = s.dealer;
    s.bid = MIN_BID;
  }
  s.phase = 'trump';
  s.turn = s.bidder;
}

function finishTrick(s: State) {
  const plays = s.trick;
  const winner = trickWinner(plays, s.revealed ? s.trump : null);
  const team = teamOf(winner);
  s.tricks++;
  s.points[team] += plays.reduce((sum, play) => sum + cardPoints(play.card), s.tricks === 8 ? 1 : 0);
  s.lastTrick = { plays, winner };
  s.trick = [];
  s.turn = winner;
  if (s.tricks !== 8) return;
  const contractTeam = teamOf(s.bidder);
  const delta = s.points[contractTeam] >= s.bid ? 1 : -1;
  s.scores[contractTeam] += delta;
  s.results.push({ bidder: s.bidder, bid: s.bid, points: s.points, delta });
  s.status = s.scores.some((score) => Math.abs(score) >= s.config.target) ? 'match-over' : 'round-over';
}

function applyMove(s: State, seat: number, move: Move) {
  if (s.status !== 'playing' || s.turn !== seat) throw new RuleError('지금은 진행할 수 없어요');
  if (s.phase === 'bid') {
    if (move.type === 'bid') {
      if (!Number.isInteger(move.points) || move.points < Math.max(MIN_BID, s.bid + 1) || move.points > MAX_BID) throw new RuleError('이전 입찰보다 높은 점수를 골라 주세요');
      s.bidder = seat;
      s.bid = move.points;
      s.passes = 0;
    } else if (move.type === 'pass') s.passes++;
    else throw new RuleError('입찰하거나 넘겨 주세요');
    if (s.passes === 3) auctionWon(s);
    else s.turn = next(seat);
    return;
  }
  if (s.phase === 'trump') {
    if (move.type !== 'trump' || !isSuit(move.suit)) throw new RuleError('으뜸패 무늬를 골라 주세요');
    s.trump = move.suit;
    s.hands.forEach((hand, index) => hand.push(...s.stock[index]));
    s.stock = [];
    s.phase = 'play';
    s.turn = next(s.dealer);
    return;
  }
  if (move.type === 'reveal') {
    if (!mustReveal(s, seat)) throw new RuleError('지금은 으뜸패를 공개할 수 없어요');
    s.revealed = true;
    return;
  }
  if (move.type !== 'play') throw new RuleError('낼 카드를 골라 주세요');
  if (mustReveal(s, seat)) throw new RuleError('으뜸패를 먼저 공개해 주세요');
  const card = legalCards(s, seat).find((c) => c.id === move.card);
  if (!card) throw new RuleError('먼저 나온 무늬가 있으면 그 무늬를 내야 해요');
  s.hands[seat] = s.hands[seat].filter((c) => c.id !== card.id);
  s.trick.push({ seat, card });
  if (s.trick.length === 4) finishTrick(s);
  else s.turn = next(seat);
}

export function viewFor(s: State, seat: number): View {
  const { config, round, dealer, turn, phase, status, bidder, bid, revealed, trick, lastTrick, tricks, points, scores, results } = s;
  return { config, round, dealer, turn, phase, status, bidder, bid, revealed, trick, lastTrick, tricks, points, scores, results,
    hand: s.hands[seat] ?? [], counts: s.hands.map((hand) => hand.length),
    trump: revealed || status !== 'playing' || seat === bidder ? s.trump : null,
    legal: legalCards(s, seat).map((card) => card.id), reveal: mustReveal(s, seat) };
}

function autoMove(s: State, seat: number): Move {
  const v = viewFor(s, seat);
  if (v.phase === 'bid') {
    const strength = v.hand.reduce((sum, card) => sum + cardPoints(card), 0);
    const points = Math.max(MIN_BID, v.bid + 1);
    return points <= 14 + strength ? { type: 'bid', points } : { type: 'pass' };
  }
  if (v.phase === 'trump') {
    const weights = [0, 0, 0, 0];
    for (const card of v.hand) weights[card.suit] += 1 + cardPoints(card);
    return { type: 'trump', suit: weights.indexOf(Math.max(...weights)) as Suit };
  }
  if (v.reveal) return { type: 'reveal' };
  const candidates = v.hand.filter((card) => v.legal.includes(card.id));
  const wins = candidates.filter((card) => trickWinner([...v.trick, { seat, card }], v.revealed ? v.trump : null) === seat);
  const card = (wins.length ? wins : candidates).sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank))[0];
  return { type: 'play', card: card.id };
}

export const game: GameModule<Config, State, Move, View> = {
  id: 'twenty-nine', players: { min: 4, max: 4 }, defaultConfig: { target: 6, turnTimerSec: 0 },
  sanitizeConfig: (c) => ({
    target: c.target === 3 ? 3 : 6,
    turnTimerSec: typeof c.turnTimerSec === 'number' && Number.isFinite(c.turnTimerSec) ? Math.min(120, Math.max(0, Math.round(c.turnTimerSec))) : 0,
  }),
  validateConfig: (_, seats) => seats === 4 ? [] : ['스물아홉은 4명이 해요'],
  lobbySummary: (c) => ({ text: `4명 · 맞은편과 팀 · 경기 점수 ±${c.target}에서 끝`, warnings: [], info: {} }),
  turnTimerSec: (c) => c.turnTimerSec,
  phaseKey: (s) => `${s.phase}-${s.tricks}-${s.revealed}`,
  animMs: () => 400,
  newMatch(c, players, rng) {
    if (players !== 4) throw new RuleError('스물아홉은 4명이 해요');
    return deal(c, Math.floor(rng() * 4), rng);
  },
  isMove(m): m is Move {
    if (!m || typeof m !== 'object' || !('type' in m)) return false;
    return m.type === 'pass' || m.type === 'reveal' ||
      (m.type === 'bid' && 'points' in m && Number.isInteger(m.points)) ||
      (m.type === 'trump' && 'suit' in m && isSuit(m.suit)) ||
      (m.type === 'play' && 'card' in m && typeof m.card === 'string');
  },
  applyMove, autoMove, viewFor,
  status: (s) => s.status, turn: (s) => s.turn, round: (s) => s.round, config: (s) => s.config,
  totals: (s) => [0, 1, 0, 1].map((team) => s.scores[team]),
  startNextRound: (s, rng) => Object.assign(s, deal(s.config, next(s.dealer), rng, s.scores, s.results)),
  continueMatch: (s, c, rng) => deal(c, s.status === 'playing' ? s.dealer : next(s.dealer), rng, [...s.scores], [...s.results]),
  roundsDone: (s) => s.results.length,
};

const smart = (level: BotLevel) => level === 'hard' || level === 'expert';
/** 손 4장으로 잡을 수 있을 것 같은 점수 (어려움은 긴 무늬 = 으뜸패 후보도 봄) */
function bidLimit(hand: Card[], level: BotLevel) {
  const pts = hand.reduce((a, c) => a + cardPoints(c), 0);
  if (!smart(level)) return 14 + pts;
  const bySuit = [0, 1, 2, 3].map((s) => hand.filter((c) => c.suit === s));
  const longest = Math.max(...bySuit.map((cs) => cs.length));
  const jacks = hand.filter((c) => c.rank === 11).length;
  return 13 + pts + (longest >= 3 ? 2 : 0) + jacks;
}

/** 스물아홉 봇: 점수 카드(J·9·A·10)를 같은 편에 몰아주고 상대에게는 주지 않음 */
export const bot: Bot<View, Move> = {
  thinkMs: [500, 1200],
  choose({ view: v, seat, level, rng }) {
    if (v.phase === 'bid') {
      const points = Math.max(MIN_BID, v.bid + 1);
      // 같은 편이 이미 부르고 있으면 어려움은 굳이 올리지 않음
      if (smart(level) && v.bidder >= 0 && teamOf(v.bidder) === teamOf(seat)) return { type: 'pass' };
      const limit = bidLimit(v.hand, level) + (level === 'easy' ? Math.round(rng() * 4 - 2) : 0);
      return points <= Math.min(MAX_BID, limit) ? { type: 'bid', points } : { type: 'pass' };
    }
    if (v.phase === 'trump') {
      const weights = [0, 0, 0, 0];
      for (const c of v.hand) weights[c.suit] += 1 + cardPoints(c) + (smart(level) ? RANKS.indexOf(c.rank) / 8 : 0);
      return { type: 'trump', suit: weights.indexOf(Math.max(...weights)) as Suit };
    }
    if (v.reveal) return { type: 'reveal' };
    const trump = v.revealed ? v.trump : null;
    const legal = v.hand.filter((c) => v.legal.includes(c.id));
    const scored = trickCardScores({
      seat, players: 4, hand: v.hand, legal, trick: v.trick, want: 'win', smart: smart(level),
      winnerOf: (plays) => trickWinner(plays, trump),
      strength: (c) => (trump !== null && c.suit === trump ? 16 : 0) + RANKS.indexOf(c.rank),
      isTrump: (c) => trump !== null && c.suit === trump,
      partner: (other) => teamOf(other) === teamOf(seat),
      points: cardPoints,
    });
    return pickByLevel(scored.map(({ card, score }) => ({ move: { type: 'play' as const, card: card.id }, score })), level, rng);
  },
};
game.bot = bot;
