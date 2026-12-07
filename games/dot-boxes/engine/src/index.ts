import { RuleError, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';

export const EXTRA_EMOTES: EmoteDef[] = [];
export const LIMITS = { rounds: [1, 5], turnTimerSec: [0, 120] } as const;
export interface Config { size: 3 | 4; rounds: number; turnTimerSec: number }
const defaults: Config = { size: 4, rounds: 1, turnTimerSec: 0 };

type Move = { edge: number };
export interface State {
  config: Config;
  turn: number;
  round: number;
  starter: number;
  status: MatchStatus;
  edges: number[];
  boxes: number[];
  scores: number[][];
  lastEdge: number;
}

function board(config: Config, starter: number, scores: number[][] = []): State {
  const n = config.size;
  return {
    config, turn: starter, starter, scores, round: scores.length + 1, status: 'playing',
    edges: Array(2 * n * (n + 1)).fill(-1), boxes: Array(n * n).fill(-1), lastEdge: -1,
  };
}

export function boxEdges(size: number, box: number): number[] {
  const row = Math.floor(box / size);
  const col = box % size;
  const vertical = size * (size + 1) + row * (size + 1) + col;
  return [row * size + col, (row + 1) * size + col, vertical, vertical + 1];
}

export function roundScores(state: State): number[] {
  return [0, 1].map((seat) => state.boxes.filter((owner) => owner === seat).length);
}

function totals(state: State) {
  return state.scores.reduce((sum, round) => sum.map((score, seat) => score + round[seat]), [0, 0]);
}

function clamp(input: unknown, [min, max]: readonly [number, number], fallback: number): number {
  return typeof input === 'number' && Number.isFinite(input)
    ? Math.max(min, Math.min(max, Math.round(input)))
    : fallback;
}

export const game: GameModule<Config, State, Move, State> = {
  id: 'dot-boxes',
  players: { min: 2, max: 2 },
  defaultConfig: defaults,
  sanitizeConfig: (c) => ({
    size: c.size === 3 ? 3 : 4,
    rounds: clamp(c.rounds, LIMITS.rounds, defaults.rounds),
    turnTimerSec: clamp(c.turnTimerSec, LIMITS.turnTimerSec, defaults.turnTimerSec),
  }),
  validateConfig: (_, seats) => seats === 2 ? [] : ['점과 상자는 2명이 해요'],
  lobbySummary: (c) => ({ text: `${c.size}×${c.size} 상자 · ${c.rounds}판`, warnings: [], info: {} }),
  turnTimerSec: (c) => c.turnTimerSec,
  phaseKey: (s) => s.lastEdge,
  animMs: () => 250,
  newMatch: (c, seats, rng) => {
    if (seats !== 2) throw new RuleError('점과 상자는 2명이 해요');
    return board(c, rng() < 0.5 ? 0 : 1);
  },
  isMove: (m): m is Move => !!m && typeof m === 'object' && 'edge' in m && Number.isInteger(m.edge),
  applyMove(s, seat, { edge }) {
    if (s.status !== 'playing') throw new RuleError('이미 끝난 판이에요');
    if (seat !== s.turn) throw new RuleError('지금은 내 차례가 아니에요');
    if (!Number.isInteger(edge) || edge < 0 || edge >= s.edges.length) throw new RuleError('판 안의 선을 골라 주세요');
    if (s.edges[edge] !== -1) throw new RuleError('이미 그은 선이에요');
    s.edges[edge] = seat;
    s.lastEdge = edge;
    let claimed = false;
    s.boxes.forEach((owner, index) => {
      if (owner === -1 && boxEdges(s.config.size, index).every((i) => s.edges[i] !== -1)) {
        s.boxes[index] = seat;
        claimed = true;
      }
    });
    if (s.boxes.every((owner) => owner !== -1)) {
      s.scores.push(roundScores(s));
      s.status = s.round >= s.config.rounds ? 'match-over' : 'round-over';
    } else if (!claimed) {
      s.turn = 1 - seat;
    }
  },
  autoMove(s) {
    const candidates = s.edges.flatMap((owner, edge) => owner === -1 ? [edge] : []);
    const emptyByBox = s.boxes.flatMap((owner, index) => owner === -1
      ? [boxEdges(s.config.size, index).filter((edge) => s.edges[edge] === -1)]
      : []);
    const completing = emptyByBox.find((edges) => edges.length === 1);
    const safe = candidates.find((edge) => emptyByBox.every((edges) => edges.length !== 2 || !edges.includes(edge)));
    return { edge: completing?.[0] ?? safe ?? candidates[0] };
  },
  viewFor: (s) => s,
  status: (s) => s.status,
  turn: (s) => s.turn,
  round: (s) => s.round,
  config: (s) => s.config,
  totals,
  roundsDone: (s) => s.scores.length,
  startNextRound: (s) => Object.assign(s, board(s.config, 1 - s.starter, s.scores)),
  continueMatch: (s, c) => board(c, s.status === 'playing' ? s.starter : 1 - s.starter, [...s.scores]),
};
