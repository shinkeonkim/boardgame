import { RuleError, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';

export const EXTRA_EMOTES: EmoteDef[] = [];
export const STARTING_LIVES = 3;
const players = { min: 3, max: 12 };
type Config = Record<string, never>;
export type Card = { suit: number; rank: number };
export type Move = { type: 'keep' | 'swap'; round: number };
type Action = { type: 'keep' | 'swap' | 'king'; seat: number; target: number | null };
type State = {
  config: Config; round: number; status: MatchStatus; dealer: number; turn: number;
  lives: number[]; cards: (Card | null)[]; deckCard: Card; exposed: boolean[];
  latest: Action | null; lowest: number[]; winners: number[];
};
export type View = Omit<State, 'cards' | 'deckCard' | 'exposed'> & {
  cards: (Card | null)[]; nextSeat: number | null;
};

function nextActive(lives: number[], seat: number): number {
  for (let step = 1; step <= lives.length; step++) {
    const next = (seat + step) % lives.length;
    if (lives[next] > 0) return next;
  }
  throw new RuleError('생명이 남은 사람이 없어요');
}

function deal(config: Config, lives: number[], dealer: number, round: number, rng: () => number): State {
  const deck = Array.from({ length: 52 }, (_, i) => ({ suit: Math.floor(i / 13), rank: i % 13 + 1 }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const cards: State['cards'] = lives.map(() => null);
  const turn = nextActive(lives, dealer);
  let seat = turn;
  do {
    cards[seat] = deck.pop()!;
    seat = nextActive(lives, seat);
  } while (seat !== turn);
  return {
    config, round, status: 'playing', lives, dealer, turn, cards, deckCard: deck.pop()!,
    exposed: lives.map(() => false), latest: null, lowest: [], winners: [],
  };
}

function settle(state: State) {
  const minimum = Math.min(...state.cards.flatMap((card) => card ? [card.rank] : []));
  state.lowest = state.cards.flatMap((card, seat) => card?.rank === minimum ? [seat] : []);
  const lowest = new Set(state.lowest);
  const remaining = state.lives.map((life, seat) => life - Number(lowest.has(seat)));
  const survivors = remaining.flatMap((life, seat) => life > 0 ? [seat] : []);
  if (survivors.length) state.lives = remaining;
  state.winners = survivors.length === 0 ? state.lowest : survivors.length === 1 ? survivors : [];
  state.status = state.winners.length ? 'match-over' : 'round-over';
}

function applyMove(state: State, seat: number, move: Move) {
  if (state.status !== 'playing' || state.turn !== seat || state.round !== move.round) {
    throw new RuleError('지금 내 차례에만 카드를 유지하거나 바꿀 수 있어요');
  }
  const target = seat === state.dealer ? null : nextActive(state.lives, seat);
  if (move.type === 'keep') {
    state.latest = { type: 'keep', seat, target: null };
  } else {
    const incoming = target === null ? state.deckCard : state.cards[target]!;
    if (incoming.rank === 13) {
      if (target !== null) state.exposed[target] = true;
      state.latest = { type: 'king', seat, target };
    } else {
      if (target !== null) {
        state.cards[target] = state.cards[seat];
        state.exposed[target] = state.exposed[seat];
      }
      state.cards[seat] = incoming;
      state.exposed[seat] = false;
      state.latest = { type: 'swap', seat, target };
    }
  }
  if (seat === state.dealer) settle(state);
  else state.turn = target!;
}

export const game: GameModule<Config, State, Move, View> = {
  id: 'cuckoo', players, defaultConfig: {},
  sanitizeConfig: () => ({}),
  validateConfig: (_, n) => n >= players.min && n <= players.max ? [] : ['쿠쿠는 3~12명이 해요'],
  lobbySummary: () => ({ text: '생명 3개 · 카드 한 장 · 마지막 생존자가 우승', warnings: [], info: {} }),
  turnTimerSec: () => 0,
  animMs: () => 240,
  newMatch(config, count, rng) {
    if (!Number.isInteger(count) || count < players.min || count > players.max) throw new RuleError('쿠쿠는 3~12명이 해요');
    return deal(config, Array(count).fill(STARTING_LIVES), Math.floor(rng() * count), 1, rng);
  },
  isMove(m): m is Move {
    return !!m && typeof m === 'object' && 'type' in m && 'round' in m && Number.isInteger(m.round) &&
      (m.type === 'keep' || m.type === 'swap');
  },
  applyMove,
  autoMove(state, seat) {
    const target = nextActive(state.lives, seat);
    const blocked = seat !== state.dealer && state.exposed[target];
    return { type: !blocked && state.cards[seat]!.rank <= 6 ? 'swap' : 'keep', round: state.round };
  },
  viewFor(state, seat) {
    const { cards, deckCard, exposed, ...visible } = state;
    return {
      ...visible, cards: cards.map((card, i) => state.status !== 'playing' || i === seat || exposed[i] ? card : null),
      nextSeat: state.status === 'playing' && state.turn !== state.dealer ? nextActive(state.lives, state.turn) : null,
    };
  },
  status: (state) => state.status, turn: (state) => state.turn, round: (state) => state.round, config: (state) => state.config,
  totals: (state) => state.lives,
  startNextRound: (state, rng) => Object.assign(state, deal(state.config, [...state.lives], nextActive(state.lives, state.dealer), state.round + 1, rng)),
  continueMatch: (state) => state,
  roundsDone: (state) => state.round - Number(state.status === 'playing'),
};
