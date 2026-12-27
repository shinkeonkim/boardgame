import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameModule, RuleError } from '@bg/core';
import { crownMarch } from '@bg/crown-march-engine';
import { expeditionLines } from '@bg/expedition-lines-engine';
import { Rooms } from './rooms';

afterEach(() => vi.useRealTimers());

function withHost(game = crownMarch as never, opts = {}) {
  const rooms = new Rooms(game, () => {}, { botDelayMs: 0, ...opts });
  const { room, member: host } = rooms.create('호스트');
  rooms.connect(room, host);
  return { rooms, room, host };
}

/** 동시 진행 시험용 게임: 모두가 숫자 하나를 몰래 고르고, 다 고르면 한 판 끝 */
interface SimMatch {
  picks: (number | null)[];
  status: 'playing' | 'match-over';
  rounds: number;
}
const simul: GameModule<{ rounds: number; turnTimerSec: number }, SimMatch, { pick: number }, { picks: (number | boolean | null)[] }> = {
  id: 'simul',
  players: { min: 2, max: 4 },
  defaultConfig: { rounds: 1, turnTimerSec: 30 },
  sanitizeConfig: (c) => ({ rounds: 1, turnTimerSec: c.turnTimerSec ?? 30 }),
  validateConfig: () => [],
  lobbySummary: () => ({ text: '', warnings: [], info: {} }),
  turnTimerSec: (c) => c.turnTimerSec,
  newMatch: (_c, n) => ({ picks: Array(n).fill(null), status: 'playing', rounds: 0 }),
  isMove: (x): x is { pick: number } => typeof (x as { pick?: unknown })?.pick === 'number',
  applyMove(m, seat, move) {
    if (m.picks[seat] !== null) throw new RuleError('이미 골랐어요');
    m.picks[seat] = move.pick;
    if (m.picks.every((p) => p !== null)) m.status = 'match-over';
  },
  autoMove: () => ({ pick: 0 }),
  viewFor: (m, seat) => ({ picks: m.picks.map((p, i) => (i === seat ? p : p !== null)) }),
  status: (m) => m.status,
  turn: (m) => Math.max(0, m.picks.findIndex((p) => p === null)),
  actors: (m) => m.picks.flatMap((p, i) => (p === null ? [i] : [])),
  round: () => 1,
  config: () => ({ rounds: 1, turnTimerSec: 30 }),
  totals: (m) => m.picks.map((p) => p ?? 0),
  startNextRound: () => {},
  continueMatch: (m) => m,
  roundsDone: () => 0,
};

describe('봇', () => {
  it('방장만 봇을 넣고, 자리 수를 넘지 않고, 봇은 방장이 되지 않는다', () => {
    const { rooms, room, host } = withHost();
    const { member: guest } = rooms.join(room.code, { name: '손님' });
    rooms.connect(room, guest);
    expect(() => rooms.addBot(room, guest, 'easy')).toThrow('방장만');
    const b1 = rooms.addBot(room, host, 'easy');
    rooms.addBot(room, host, 'hard');
    expect(() => rooms.addBot(room, host, 'normal')).toThrow('자리가 다 찼어요');
    expect(b1.name).toBe('봇 하나');
    const v = rooms.view(room, host);
    expect(v.members.filter((m) => m.bot).map((m) => m.bot)).toEqual(['easy', 'hard']);
    expect(v.members.find((m) => m.bot)?.connected).toBe(true);
    rooms.setBotLevel(room, host, b1.id, 'normal');
    expect(b1.bot).toBe('normal');
    // 사람이 모두 나가면 봇만 남은 방은 없어진다
    rooms.leave(room, guest);
    rooms.disconnect(room, host);
    rooms.leave(room, host);
    expect(rooms.rooms.size).toBe(0);
  });

  it('「아주 어려움」은 게임이 botLevels로 연 경우에만 (아니면 어려움으로) — GENERAL-116', () => {
    // Crown March는 botLevels가 없음 → 기본 세 난이도
    const plain = withHost();
    expect(plain.rooms.view(plain.room, plain.host).lobby.botLevels).toEqual(['easy', 'normal', 'hard']);
    const b = plain.rooms.addBot(plain.room, plain.host, 'expert');
    expect(b.bot).toBe('hard');
    plain.rooms.setBotLevel(plain.room, plain.host, b.id, 'expert');
    expect(b.bot).toBe('hard');
    // 연 게임은 그대로
    const opened = withHost({ ...simul, bot: { choose: () => ({ pick: 1 }) }, botLevels: ['easy', 'normal', 'hard', 'expert'] } as never);
    expect(opened.rooms.view(opened.room, opened.host).lobby.botLevels).toContain('expert');
    const e = opened.rooms.addBot(opened.room, opened.host, 'expert');
    expect(e.bot).toBe('expert');
    // 열지 않은 쉬운 쪽 난이도는 보통으로
    const hardOnly = withHost({ ...simul, botLevels: ['normal', 'hard'] } as never);
    expect(hardOnly.rooms.addBot(hardOnly.room, hardOnly.host, 'easy').bot).toBe('normal');
  });

  it('사람 1명 + 봇 3명이 끝까지 (Crown March, 사람 차례는 시간 초과로)', () => {
    const { rooms, room, host } = withHost();
    rooms.setConfig(room, host, { turnTimerSec: 0 });
    for (const l of ['easy', 'normal', 'hard'] as const) rooms.addBot(room, host, l);
    rooms.setConfig(room, host, { boardSize: 11, stones: 92, heroes: 3, handLimit: 4, cardCopies: 2 });
    rooms.start(room, host);
    for (let i = 0; i < 2000 && crownMarch.status(room.match as never) === 'playing'; i++) {
      if (crownMarch.turn(room.match as never) === host.seat) rooms.timeout(room);
      else rooms.stepBots(room);
    }
    expect(crownMarch.status(room.match as never)).toBe('match-over');
  });

  it('봇 차례가 되면 타이머로 알아서 둔다 (Expedition Lines)', async () => {
    vi.useFakeTimers();
    const changes: number[] = [];
    const rooms = new Rooms(expeditionLines, () => changes.push(1), { botDelayMs: 10 });
    const { room, member: host } = rooms.create('호스트');
    rooms.connect(room, host);
    rooms.addBot(room, host, 'hard');
    rooms.start(room, host);
    const match = room.match as { state: { turn: number; phase: string } };
    if (match.state.turn === host.seat) rooms.timeout(room); // 사람 차례면 넘김
    expect(match.state.turn).not.toBe(host.seat);
    await vi.advanceTimersByTimeAsync(15); // 놓기
    await vi.advanceTimersByTimeAsync(15); // 가져오기
    expect(match.state.turn).toBe(host.seat);
    expect(changes.length).toBeGreaterThanOrEqual(2);
  });

  it('배포로 넘기는 중(freeze)에는 봇도 멈추고, 넘겨받은 쪽에서 이어서 둔다', async () => {
    vi.useFakeTimers();
    const a = new Rooms(expeditionLines, () => {}, { botDelayMs: 10 });
    const { room, member: host } = a.create('호스트');
    a.connect(room, host);
    a.addBot(room, host, 'normal');
    a.start(room, host);
    const m = room.match as { state: { turn: number } };
    if (m.state.turn === host.seat) a.timeout(room);
    a.freezeTimers();
    await vi.advanceTimersByTimeAsync(100);
    expect(m.state.turn).not.toBe(host.seat); // 봇이 안 둠
    const snap = JSON.parse(JSON.stringify(a.exportAll()));
    const b = new Rooms(expeditionLines, () => {}, { botDelayMs: 10 });
    b.importAll(snap);
    const moved = b.rooms.get(room.code)!;
    expect(moved.members.find((x) => x.bot)?.bot).toBe('normal');
    await vi.advanceTimersByTimeAsync(40);
    expect((moved.match as { state: { turn: number } }).state.turn).toBe(host.seat);
  });
});

describe('동시 진행 (actors)', () => {
  it('여럿이 동시에 고르고, 한 명이 골라도 타이머는 그대로, 시간 초과면 남은 사람만 자동', () => {
    vi.useFakeTimers();
    const rooms = new Rooms(simul as never);
    const { room, member: host } = rooms.create('호스트');
    rooms.connect(room, host);
    const { member: p1 } = rooms.join(room.code, { name: 'p1' });
    rooms.connect(room, p1);
    const { member: p2 } = rooms.join(room.code, { name: 'p2' });
    rooms.connect(room, p2);
    rooms.start(room, host);
    expect(rooms.view(room, host).actors).toEqual([0, 1, 2]);
    const deadline = room.turnDeadline;
    vi.advanceTimersByTime(5000);
    rooms.move(room, p1, { pick: 7 });
    expect(room.turnDeadline).toBe(deadline);
    expect(rooms.view(room, host).actors).toEqual([0, 2]);
    // 다른 사람의 선택은 보이지 않고 "골랐음"만
    expect((rooms.view(room, host).game as { picks: unknown[] }).picks[1]).toBe(true);
    vi.advanceTimersByTime(25_001);
    expect((room.match as SimMatch).picks).toEqual([0, 7, 0]);
    expect((room.match as SimMatch).status).toBe('match-over');
  });

  it('끊긴 사람만 대신 진행한다', () => {
    const rooms = new Rooms(simul as never);
    const { room, member: host } = rooms.create('호스트');
    rooms.connect(room, host);
    const { member: p1 } = rooms.join(room.code, { name: 'p1' });
    rooms.connect(room, p1);
    rooms.setConfig(room, host, { turnTimerSec: 0 });
    rooms.start(room, host);
    rooms.disconnect(room, p1);
    p1.disconnectedAt = Date.now() - 30_000;
    expect(rooms.nudgeInMs(room)).toBe(0);
    rooms.nudge(room, host);
    expect((room.match as SimMatch).picks).toEqual([null, 0]);
    expect(rooms.view(room, host).actors).toEqual([0]);
  });
});

describe('방 목록', () => {
  it('목록에 보이기 · 사람이 접속한 방만 · 상태', () => {
    const rooms = new Rooms(crownMarch);
    const { room, member: host } = rooms.create('호스트', 'pw');
    rooms.connect(room, host);
    rooms.addBot(room, host, 'easy');
    const { room: r2, member: h2 } = rooms.create('둘째');
    rooms.connect(room, h2);
    rooms.disconnect(r2, h2);
    let list = rooms.listing();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ code: room.code, host: '호스트', players: 2, bots: 1, hasPassword: true, state: 'lobby', open: true, maxPlayers: 4 });
    rooms.start(room, host);
    list = rooms.listing();
    expect(list[0]).toMatchObject({ state: 'playing', round: 1, open: false });
    rooms.setListed(room, host, false);
    expect(rooms.listing()).toHaveLength(0);
  });
});

describe('봇 대기 시간 (사람이 따라올 수 있게)', () => {
  const waitOf = (game: GameModule<never, never, never, never>, room: object, match: unknown) => (new Rooms(game as never, () => {}) as unknown as { botWait(r: object, m: unknown): number }).botWait(room, match);
  it('생각 시간은 최소 1.1초, 방금 바뀐 화면 연출(animMs) + 0.6초가 지나기 전에는 두지 않음', () => {
    const base = { ...expeditionLines } as unknown as GameModule<never, never, never, never>;
    for (let i = 0; i < 50; i++) expect(waitOf(base, { changedAt: 0 }, {})).toBeGreaterThanOrEqual(1100);
    const slow = { ...base, animMs: () => 2800 } as GameModule<never, never, never, never>;
    for (let i = 0; i < 50; i++) expect(waitOf(slow, { changedAt: Date.now() }, {})).toBeGreaterThanOrEqual(3400);
    // 차례가 막 넘어왔으면 0.5초 더
    for (let i = 0; i < 50; i++) expect(waitOf(base, { changedAt: 0, newTurn: true }, {})).toBeGreaterThanOrEqual(1600);
  });
});

describe('방 리그 · 관전자 따라 보기', () => {
  it('끝난 매치마다 이름별로 판 수·승·이긴 상대 수가 쌓임', () => {
    const rooms = new Rooms(simul as never);
    const { room, member: host } = rooms.create('호스트');
    rooms.connect(room, host);
    const { member: p1 } = rooms.join(room.code, { name: 'p1' });
    rooms.connect(room, p1);
    rooms.start(room, host);
    rooms.move(room, host, { pick: 9 });
    rooms.move(room, p1, { pick: 3 });
    const v = rooms.view(room, host);
    expect(v.outcome).toMatchObject({ status: 'match-over', totals: [9, 3], lowerWins: false });
    expect(v.league).toEqual([
      { name: '호스트', played: 1, wins: 1, beaten: 1, bot: false },
      { name: 'p1', played: 1, wins: 0, beaten: 0, bot: false },
    ]);
  });

  it('공개 관전 전용 게임에서는 이전 방 설정이 남아도 비공개 시점을 보내지 않는다', () => {
    const { rooms, room, host } = withHost({ ...simul, spectatorPeek: false } as never);
    const { member: guest } = rooms.join(room.code, { name: '손님' });
    rooms.connect(room, guest);
    rooms.start(room, host);
    const { member: spec } = rooms.join(room.code, { name: '관전', spectator: true });
    rooms.connect(room, spec);
    rooms.move(room, host, { pick: 5 });
    expect(() => rooms.setPeek(room, host, true)).toThrow('공개 정보만');
    room.peek = true;
    spec.follow = host.seat;
    expect(() => rooms.follow(room, spec, 0)).toThrow();
    expect(rooms.view(room, spec)).toMatchObject({
      peek: false, spectatorPeek: false, following: null, game: { picks: [true, false] },
    });
  });

  it('관전자는 방장이 허락해야 한 사람 시점(숨긴 정보 포함)으로 봄', () => {
    const rooms = new Rooms(simul as never);
    const { room, member: host } = rooms.create('호스트');
    rooms.connect(room, host);
    const { member: p1 } = rooms.join(room.code, { name: 'p1' });
    rooms.connect(room, p1);
    rooms.start(room, host);
    const { member: spec } = rooms.join(room.code, { name: '관전', spectator: true });
    rooms.connect(room, spec);
    rooms.move(room, host, { pick: 5 });
    expect(() => rooms.follow(room, spec, 0)).toThrow('방장이');
    expect(() => rooms.setPeek(room, p1, true)).toThrow('방장만');
    rooms.setPeek(room, host, true);
    expect(() => rooms.follow(room, p1, 0)).toThrow('관전 중일 때만');
    rooms.follow(room, spec, 0);
    const v = rooms.view(room, spec);
    expect(v.following).toBe(0);
    expect((v.game as { picks: unknown[] }).picks[0]).toBe(5);
    // 끄면 다시 공개 화면
    rooms.setPeek(room, host, false);
    expect((rooms.view(room, spec).game as { picks: unknown[] }).picks[0]).toBe(true);
  });
});

/** 「먼저 한 사람이 이기는」 순간 시험용: 모두 둘 수 있고, 처음 둔 좌석이 이기며 바로 끝난다 (원카드 외치기와 같은 꼴) */
const race: GameModule<{ rounds: number; turnTimerSec: number }, { winner: number | null }, { go: true }, { winner: number | null }> = {
  ...(simul as unknown as GameModule<{ rounds: number; turnTimerSec: number }, { winner: number | null }, { go: true }, { winner: number | null }>),
  id: 'race',
  newMatch: () => ({ winner: null }),
  isMove: (x): x is { go: true } => (x as { go?: unknown })?.go === true,
  applyMove(m, seat) {
    if (m.winner !== null) throw new RuleError('이미 끝났어요');
    m.winner = seat;
  },
  autoMove: () => ({ go: true }),
  viewFor: (m) => ({ winner: m.winner }),
  status: (m) => (m.winner === null ? 'playing' : 'match-over'),
  turn: () => 0,
  actors: (m) => (m.winner === null ? [0, 1, 2] : []),
  totals: (m) => [0, 1, 2].map((i) => (i === m.winner ? 1 : 0)),
};

describe('봇이 함께 둘 수 있을 때', () => {
  it('좌석 순서로 두지 않는다 — 먼저 한 사람이 이기는 순간을 앞 좌석 봇만 가져가지 않게', () => {
    const wins = [0, 0, 0];
    for (let i = 0; i < 60; i++) {
      const { rooms, room, host } = withHost(race as never);
      rooms.setRole(room, host, 'spectator');
      for (let b = 0; b < 3; b++) rooms.addBot(room, host, 'normal');
      rooms.start(room, host);
      rooms.stepBots(room);
      const winner = (room.match as { winner: number | null }).winner;
      expect(winner).not.toBeNull();
      wins[winner!]++;
    }
    // 섞지 않으면 60판 모두 0번이 이긴다. 섞으면 좌석마다 기대값 20 (한 좌석이 0판일 확률 ≈ 3 × (2/3)^60)
    for (const w of wins) expect(w).toBeGreaterThan(5);
  });
});
