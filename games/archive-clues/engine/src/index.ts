import { RuleError, type Bot, type EmoteDef, type GameModule, type MatchStatus } from '@bg/core';

export const EXTRA_EMOTES: EmoteDef[] = [];
export const LIMITS = { rounds: [1, 3], turnTimerSec: [0, 120] } as const;
export const ROLES = ['층 배치', '봉인 검사', '운반 기록', '교차 대조'] as const;
export const SLOTS = 3;
const players = { min: 10, max: 12 };
export const BOXES = Array.from({ length: 8 }, (_, box) => ({
  box, name: `${String.fromCharCode(65 + box)} 상자`,
  floor: box & 1 ? '위층' : '아래층',
  seal: box & 2 ? '원형 봉인' : '사각 봉인',
  shift: box & 4 ? '야간 입고' : '주간 입고',
}));
export type Config = { rounds: number; turnTimerSec: number };
type Clue = { text: string; excludes: number[] };
type Dossier = { role: number; original: Clue; summary: Clue };
type PublicClue = { seat: number; kind: 'original' | 'summary'; text: string };
type Result = { answer: number; tally: number[]; success: boolean };
type State = {
  config: Config; round: number; phase: 'publish' | 'vote'; status: MatchStatus;
  turn: number; slots: number; answer: number; dossiers: Dossier[];
  ballots: (number | null)[]; posted: PublicClue[]; results: Result[];
};
export type View = Omit<State, 'answer' | 'dossiers' | 'ballots'> & {
  roles: number[]; privateClues: { original: string; summary: string } | null;
  voted: boolean[]; myVote: number | null; required: number;
};
export type Move = { type: 'publish'; round: number; kind: PublicClue['kind'] } |
  { type: 'vote'; round: number; box: number };

function shuffle<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function originalClue(role: number, answer: number): Clue {
  const box = BOXES[answer];
  const signatures = [
    (id: number) => id & 1,
    (id: number) => id & 2,
    (id: number) => id & 4,
    (id: number) => (id & 1) === ((id >> 1) & 1),
  ];
  const signature = signatures[role];
  const texts = [
    `보관 위치는 ${box.floor}이에요.`,
    `기록 상자는 ${box.seal}을 썼어요.`,
    `운반 일지에 ${box.shift}로 표시되어 있어요.`,
    signature(answer) ? '아래층이면 사각, 위층이면 원형 봉인이에요.' : '아래층이면 원형, 위층이면 사각 봉인이에요.',
  ];
  return { text: texts[role], excludes: BOXES.filter(({ box: id }) => signature(id) !== signature(answer)).map(({ box: id }) => id) };
}

function deal(config: Config, count: number, rng: () => number, results: Result[] = []): State {
  const answer = Math.floor(rng() * BOXES.length);
  const first = Math.floor(rng() * count);
  const alternatives = BOXES.map(({ box }) => box).filter((box) => box !== answer);
  const omitted = shuffle([...alternatives], rng)[0];
  // Some uncertainty remains when the team publishes only summaries.
  const summaryOptions = shuffle(alternatives.filter((box) => box !== omitted), rng);
  const roles = shuffle(Array.from({ length: count }, (_, seat) => seat % ROLES.length), rng);
  const dossiers = roles.map((role, seat) => {
    const excluded = summaryOptions[seat % summaryOptions.length];
    return { role, original: originalClue(role, answer),
      summary: { text: `${BOXES[excluded].name}에는 전시 기록이 없어요.`, excludes: [excluded] } };
  });
  return {
    config, round: results.length + 1, phase: 'publish', status: 'playing',
    turn: first, slots: SLOTS, answer, dossiers, posted: [], ballots: roles.map(() => null), results,
  };
}

const majority = (count: number) => Math.floor(count / 2) + 1;
const wins = (s: State) => s.results.filter((result) => result.success).length;
function applyMove(s: State, seat: number, move: Move) {
  if (s.status !== 'playing' || seat !== s.turn || move.round !== s.round || move.type !== s.phase) {
    throw new RuleError('현재 차례에 할 수 있는 동작을 골라 주세요');
  }
  if (move.type === 'publish') {
    if (move.kind === 'original' && s.slots === 0) throw new RuleError('원본 공개 횟수를 모두 사용했어요');
    if (move.kind === 'original') s.slots--;
    s.posted.push({ seat, kind: move.kind, text: s.dossiers[seat][move.kind].text });
    if (s.posted.length === s.dossiers.length) s.phase = 'vote';
  } else {
    if (!BOXES[move.box]) throw new RuleError('목록에서 상자를 골라 주세요');
    s.ballots[seat] = move.box;
    if (s.ballots.every((box) => box !== null)) {
      const tally = BOXES.map(({ box }) => s.ballots.filter((vote) => vote === box).length);
      s.results.push({ answer: s.answer, tally, success: tally[s.answer] >= majority(s.dossiers.length) });
      s.status = s.round >= s.config.rounds ? 'match-over' : 'round-over';
    }
  }
  s.turn = (seat + 1) % s.dossiers.length;
}

function autoMove(s: State, seat: number): Move {
  const { original, summary } = s.dossiers[seat];
  const publicClues = s.posted.map((entry) => s.dossiers[entry.seat][entry.kind]);
  const eliminated = new Set(publicClues.flatMap((clue) => clue.excludes));
  if (s.phase === 'publish') {
    const originalUseful = original.excludes.some((box) => !eliminated.has(box));
    return { type: 'publish', round: s.round, kind: s.slots && originalUseful ? 'original' : 'summary' };
  }
  for (const box of [...original.excludes, ...summary.excludes]) eliminated.add(box);
  return { type: 'vote', round: s.round, box: BOXES.find(({ box }) => !eliminated.has(box))!.box };
}

function bounded(value: unknown, [min, max]: readonly [number, number], fallback: number) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

const defaults: Config = { rounds: 1, turnTimerSec: 0 };
export const game: GameModule<Config, State, Move, View> = {
  id: 'archive-clues', players, defaultConfig: defaults, spectatorPeek: false,
  sanitizeConfig: (c) => ({
    rounds: bounded(c.rounds, LIMITS.rounds, defaults.rounds),
    turnTimerSec: bounded(c.turnTimerSec, LIMITS.turnTimerSec, defaults.turnTimerSec),
  }),
  validateConfig: (_, count) => count >= players.min && count <= players.max ? [] : ['사라진 기록은 10~12명이 해요'],
  lobbySummary: (c) => ({ text: `${c.rounds}판 · 원본 공개 3회 · 과반으로 상자 찾기`, warnings: [], info: {} }),
  turnTimerSec: (c) => c.turnTimerSec,
  phaseKey: (s) => s.phase,
  animMs: () => 240,
  newMatch(c, count, rng) {
    if (!Number.isInteger(count) || count < players.min || count > players.max) throw new RuleError('사라진 기록은 10~12명이 해요');
    return deal(c, count, rng);
  },
  isMove(m): m is Move {
    return !!m && typeof m === 'object' && 'type' in m && 'round' in m && Number.isInteger(m.round) &&
      (m.type === 'publish' && 'kind' in m && (m.kind === 'original' || m.kind === 'summary') ||
        m.type === 'vote' && 'box' in m && Number.isInteger(m.box));
  },
  applyMove, autoMove,
  viewFor(s, seat) {
    const { answer, dossiers, ballots, ...publicState } = s;
    const mine = dossiers[seat];
    return { ...publicState, roles: dossiers.map(({ role }) => role),
      privateClues: mine ? { original: mine.original.text, summary: mine.summary.text } : null,
      voted: ballots.map((box) => box !== null), myVote: ballots[seat] ?? null, required: majority(dossiers.length) };
  },
  status: (s) => s.status, turn: (s) => s.turn, round: (s) => s.round, config: (s) => s.config,
  totals: (s) => s.ballots.map(() => wins(s)),
  startNextRound: (s, rng) => Object.assign(s, deal(s.config, s.dossiers.length, rng, s.results)),
  continueMatch: (s, c, rng) => deal(c, s.dossiers.length, rng, s.results),
  roundsDone: (s) => s.results.length,
};

/** 공개·내 단서 글 → 지워지는 상자 (원본 단서는 역할·정답마다, 요약은 상자마다 글이 정해져 있음) */
const CLUE_EXCLUDES = new Map<string, number[]>([
  ...ROLES.flatMap((_, role) => BOXES.map(({ box }) => originalClue(role, box)).map((c) => [c.text, c.excludes] as [string, number[]])),
  ...BOXES.map(({ box, name }) => [`${name}에는 전시 기록이 없어요.`, [box]] as [string, number[]]),
]);
const excludesOf = (text: string) => CLUE_EXCLUDES.get(text) ?? [];

/**
 * 기록 보관소 봇 (모두 한 팀): 화면에 보이는 단서만으로 남은 상자를 좁힌다.
 *  - 쉬움: 원본·요약을 아무렇게나 공개, 남은 상자 중 아무거나 투표 (표가 흩어질 수 있음)
 *  - 보통·어려움: 원본이 새 상자를 지울 때만 원본 공개, 남은 상자 중 첫째에 투표 (모두 같은 규칙이라 표가 모임)
 *    (원본 칸을 아껴 쓰는 수를 시험했지만 100판 성공률이 100%→96%로 떨어져, 이 게임은 욕심껏 쓰는 게 가장 좋음)
 */
export const bot: Bot<View, Move> = {
  thinkMs: [700, 1500],
  choose({ view: v, seat, level, rng }) {
    const mine = v.privateClues;
    const eliminated = new Set(v.posted.flatMap((p) => excludesOf(p.text)));
    if (v.phase === 'publish') {
      const fresh = (text: string) => excludesOf(text).filter((b) => !eliminated.has(b)).length;
      const orig = mine ? fresh(mine.original) : 0;
      if (level === 'easy') return { type: 'publish', round: v.round, kind: v.slots && rng() < 0.5 ? 'original' : 'summary' };
      return { type: 'publish', round: v.round, kind: v.slots && orig > 0 ? 'original' : 'summary' };
    }
    if (mine) for (const b of [...excludesOf(mine.original), ...excludesOf(mine.summary)]) eliminated.add(b);
    const left = BOXES.map(({ box }) => box).filter((b) => !eliminated.has(b));
    const box = level === 'easy' ? left[Math.floor(rng() * left.length)] ?? 0 : left[0] ?? 0;
    return { type: 'vote', round: v.round, box };
  },
};
game.bot = bot;
