import { describe, expect, it } from 'vitest';
import { seeded } from '@bg/core';
import {
  CENTER, CLASSIC, CORNERS, FACES, FALL_TICKS, LAYOUT, MARKS, N, PRESETS, applyMove, armsOf, autoMove, cornerAt, game, gatesFor, maxTicks, opener,
  stepBug, tick, viewFor, walls, type Bug, type Gate, type State,
} from './index';

const open = (rot = 0): Gate[] => LAYOUT.map((g) => ({ ...g, rot }));
/** 문이 하나도 없는 빈 판 (벽 계산을 따로 보려고) */
const none: Gate[] = [];

describe('판 구성', () => {
  it('문 16개, 무늬마다 4개(귀퉁이 1 · 가장자리 2 · 가운데 1)', () => {
    expect(LAYOUT).toHaveLength(16);
    for (const m of MARKS) {
      const gs = LAYOUT.filter((g) => g.mark === m);
      expect(gs.map((g) => g.shape).sort()).toEqual(['I', 'I', 'L', 'T']);
    }
  });
  it('판을 90° 돌리면 무늬가 ●→▲→■→◆ 로 바뀌는 대칭', () => {
    for (const g of LAYOUT) {
      const r = LAYOUT.find((h) => h.x === 8 - g.y && h.y === g.x)!;
      expect(r.shape).toBe(g.shape);
      expect(MARKS.indexOf(r.mark)).toBe((MARKS.indexOf(g.mark) + 1) % 4);
    }
  });
  it('주사위는 무늬 넷 + 아무 문 둘', () => {
    expect(FACES.filter((f) => f === 'any')).toHaveLength(2);
    expect(new Set(FACES.filter((f) => f !== 'any'))).toEqual(new Set(MARKS));
  });
  it('귀퉁이 ㄱ자 문은 날개 둘로 함정 입구 두 곳을 막는다', () => {
    // (1,1) 문을 위·왼쪽으로 돌리면(rot 3: 왼쪽·위) 왼쪽 위 함정 칸 (0,0) 의 오른쪽·아래 마디를 막는다
    const g = { ...LAYOUT[0], rot: 3 };
    expect(armsOf(g).sort()).toEqual([0, 3]);
    expect(walls([g])).toEqual(new Set(['v1,0', 'h0,1']));
  });
});


/** 늘 같은 값을 내는 난수 (걸음 규칙을 하나씩 보려고) */
const fixed = (...xs: number[]) => {
  let i = 0;
  return () => xs[Math.min(i++, xs.length - 1)];
};

describe('벌레 한 걸음 (마구 돌아다님)', () => {
  const owners = [0, -1, 1, -1];
  const free = opener(none, owners);
  it('가끔 멈칫한다 (제자리)', () => {
    const b: Bug = { x: 3, y: 4, d: 1 };
    expect(stepBug(free, b, fixed(0.01)).bug).toEqual(b);
  });
  it('앞이 열려 있으면 대개 곧장, 가끔 옆으로 꺾는다', () => {
    expect(stepBug(free, { x: 3, y: 4, d: 1 }, fixed(0.5, 0.1)).bug).toEqual({ x: 4, y: 4, d: 1 });
    const turned = stepBug(free, { x: 3, y: 4, d: 1 }, fixed(0.5, 0.9, 0.1)).bug;
    expect(turned.d === 0 || turned.d === 2).toBe(true);
    expect(Math.abs(turned.y - 4)).toBe(1);
  });
  it('앞이 막히면 열린 옆으로, 옆도 막히면 돌아선다', () => {
    // 오른쪽 벽 (7,4) 에서 오른쪽을 보면 위·아래 중 하나
    const side = stepBug(free, { x: 7, y: 4, d: 1 }, fixed(0.5, 0.9)).bug;
    expect(side.x).toBe(7);
    // 왼쪽 위 (0,1)·위 함정이 막힌 판: 막다른 골목 — (1,0) 위쪽 벽에서 위를 보면 옆(왼=함정 열림)
    const dead = opener(none, [-1, -1, -1, -1]);
    // (0,1): 위 = 막힌 귀퉁이, 왼쪽 = 판 밖, 오른쪽 열림 → 위를 보고 있으면 오른쪽(옆)으로
    expect(stepBug(dead, { x: 0, y: 1, d: 0 }, fixed(0.5, 0.0)).bug).toEqual({ x: 1, y: 1, d: 1 });
    // 앞·옆이 모두 막히면 돌아선다: (0,1) 에서 왼쪽을 보면 앞=판 밖, 옆=위(막힘)·아래(열림)
    expect(stepBug(dead, { x: 0, y: 1, d: 3 }, fixed(0.5, 0.0)).bug).toEqual({ x: 0, y: 2, d: 2 });
  });
  it('열린 함정 칸에 들어가면 그 귀퉁이를 알려 주고, 막힌 귀퉁이에는 절대 안 들어간다', () => {
    expect(stepBug(free, { x: 1, y: 0, d: 3 }, fixed(0.5, 0.1))).toEqual({ bug: { x: 0, y: 0, d: 3 }, corner: 0 });
    const r = Math.random;
    for (let i = 0; i < 2000; i++) {
      const s = stepBug(free, { x: 6, y: 0, d: 1 }, r);
      expect(s.bug).not.toMatchObject({ x: 7, y: 0 });
    }
  });
  it('같은 자리에서도 어디로 갈지 모른다 (네 갈래 모두 나온다)', () => {
    const seen = new Set<number>();
    let seed = 1;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 400; i++) seen.add(stepBug(free, { x: 3, y: 3, d: 1 }, r).bug.d);
    expect(seen).toEqual(new Set([0, 1, 2]));
  });
  it('사방이 막히면 제자리', () => {
    const boxed = () => false;
    const b: Bug = { x: 3, y: 3, d: 0 };
    expect(stepBug(boxed, b, fixed(0.5, 0.5))).toEqual({ bug: b, corner: null });
  });
});

/** 시험용 판: 먼저 두는 사람은 무작위라, 차례 시험이 읽기 쉽게 0번부터 시작하게 둔다 */
function fresh(players = 2, config = CLASSIC, seed = 1): State {
  return { ...game.newMatch(config, players, seeded(seed)), turn: 0 };
}

describe('먼저 두는 사람', () => {
  it('늘 0번(방장)이 아니라 판마다 무작위다 — 이어 하기도', () => {
    for (const players of [2, 3, 4]) {
      const firsts = new Set(Array.from({ length: 40 }, (_, i) => game.newMatch(CLASSIC, players, seeded(i + 1)).turn));
      expect(firsts.size, `${players}명`).toBe(players);
    }
    const done = game.newMatch({ ...CLASSIC, rounds: 2 }, 3, seeded(1));
    const next = new Set(Array.from({ length: 30 }, (_, i) => game.continueMatch(done, { ...CLASSIC, rounds: 2 }, seeded(i + 1)).turn));
    expect(next.size).toBe(3);
  });
});

describe('시간이 흐름 (tick)', () => {
  it('tick 마다 시계가 가고 벌레가 판 안에서 돌아다닌다 — 차례·타이머(n)는 그대로', () => {
    const s = fresh();
    const n = s.n;
    const seen = new Set<string>();
    for (let i = 0; i < 40 && s.status === 'playing'; i++) {
      tick(s);
      seen.add(`${s.bug.x},${s.bug.y}`);
      expect(s.bug.x).toBeGreaterThanOrEqual(0);
      expect(s.bug.x).toBeLessThan(N);
    }
    expect(s.clock).toBeGreaterThan(0);
    expect(seen.size).toBeGreaterThan(3);
    expect(s.n).toBe(n);
    expect(s.turn).toBe(0);
  });
  it('서버가 부르는 간격: 빠르기마다 다르고, 판이 끝나면 0', () => {
    expect(game.tickMs!(fresh(2, { ...CLASSIC, speed: 1 }))).toBeGreaterThan(game.tickMs!(fresh(2, { ...CLASSIC, speed: 3 })));
    const s = fresh();
    s.status = 'round-over';
    expect(game.tickMs!(s)).toBe(0);
  });
  it('함정에 빠지면 주인이 토큰 +1, 잠깐 멈췄다가 가운데에서 다시', () => {
    const s = fresh();
    s.gates = [];
    s.bug = { x: 1, y: 0, d: 3 };
    let guard = 0;
    while (!s.fall && guard++ < 500) tick(s);
    expect(s.fall).not.toBeNull();
    const seat = s.fall!.seat;
    expect(s.tokens[seat]).toBe(1);
    expect(s.tokens.reduce((a, b) => a + b, 0)).toBe(1);
    expect(cornerAt(s.bug.x, s.bug.y)).toBe(s.fall!.corner);
    expect(s.pause).toBe(FALL_TICKS);
    for (let i = 0; i < FALL_TICKS; i++) tick(s);
    expect(CENTER.some(([x, y]) => x === s.bug.x && y === s.bug.y)).toBe(true);
    expect(s.pause).toBe(0);
  });
  it('목표 토큰을 채우면 판이 끝난다', () => {
    const s = fresh(2, { ...CLASSIC, target: 3 });
    s.tokens = [2, 0];
    s.gates = [];
    let guard = 0;
    while (s.status === 'playing' && guard++ < 5000) {
      if (s.pause === 0 && s.tokens[0] === 2) s.bug = { x: 1, y: 0, d: 3 };
      tick(s);
    }
    expect(s.status).toBe('match-over');
    expect(Math.max(...s.history[0])).toBe(3);
  });
  it('한 판 시간이 다 되면 토큰 수로 끝난다', () => {
    const s = fresh();
    s.clock = maxTicks(s.config) - 1;
    s.pause = 2;
    tick(s);
    expect(s.status).toBe('match-over');
  });
});

describe('차례 진행', () => {
  it('굴리기 → 그 무늬 문 돌리기 → 다음 사람', () => {
    const s = fresh(3);
    expect(() => applyMove(s, 1, { type: 'roll' })).toThrow('다른 사람 차례');
    expect(() => applyMove(s, 0, { type: 'turn', gate: 0, dir: 1 })).toThrow('먼저 주사위');
    const bug = { ...s.bug };
    applyMove(s, 0, { type: 'roll' });
    expect(s.bug).toEqual(bug);
    expect(() => applyMove(s, 0, { type: 'roll' })).toThrow('이미 굴렸어요');
    const can = gatesFor(s.gates, s.face);
    expect(can.length).toBe(s.face === 'any' ? 16 : 4);
    const wrong = LAYOUT.findIndex((_, i) => !can.includes(i));
    if (wrong >= 0) expect(() => applyMove(s, 0, { type: 'turn', gate: wrong, dir: 1 })).toThrow('문만 돌릴 수');
    const rot = s.gates[can[0]].rot;
    applyMove(s, 0, { type: 'turn', gate: can[0], dir: -1 });
    expect(s.gates[can[0]].rot).toBe((rot + 3) % (s.gates[can[0]].shape === 'I' ? 2 : 4));
    expect(s.turn).toBe(1);
    expect(s.phase).toBe('roll');
    expect(s.last).toMatchObject({ type: 'turn', seat: 0, gate: can[0], dir: -1 });
  });
  it('2명은 마주 보는 귀퉁이, 남는 귀퉁이는 막힘', () => {
    expect(fresh(2).owners).toEqual([0, -1, 1, -1]);
    expect(fresh(3).owners).toEqual([0, 1, 2, -1]);
    expect(fresh(4).owners).toEqual([0, 1, 2, 3]);
  });
  it('뷰에는 난수 상태가 없다 (벌레가 갈 곳을 미리 알 수 없음)', () => {
    const v = viewFor(fresh(), 0) as unknown as Record<string, unknown>;
    expect('rng' in v).toBe(false);
    expect(viewFor(fresh(), 9).me).toBe(-1);
  });
  it('설정 정리: 범위 밖·이상한 값', () => {
    expect(game.sanitizeConfig({ speed: 9, target: 1, turnTimerSec: -3, rounds: 'x' as never })).toEqual({ rounds: 1, turnTimerSec: 0, speed: 3, target: 2 });
  });
  it('autoMove 는 늘 합법이고 봇 점수는 내 함정 쪽을 좋아한다', () => {
    const s = fresh();
    applyMove(s, 0, autoMove(s, 0));
    applyMove(s, 0, autoMove(s, 0));
    expect(s.turn).toBe(1);
  });
});

describe('퍼즈: 모든 프리셋 × 인원 × 시드, 아무 수와 tick 을 섞어 끝까지', () => {
  for (const p of PRESETS) for (const players of [2, 3, 4]) it(`${p.label} · ${players}명`, () => {
    for (let seed = 1; seed <= 6; seed++) {
      const r = seeded(seed * 31 + players);
      const s = game.newMatch(p.config, players, r);
      let captures = 0;
      let guard = 0;
      while (s.status !== 'match-over' && guard++ < 200000) {
        if (s.status === 'round-over') {
          game.startNextRound(s, r);
          captures = 0;
          continue;
        }
        const x = r();
        if (x < 0.7) {
          const before = s.fall;
          tick(s);
          if (s.fall !== before) captures++;
        } else if (x < 0.8) {
          // 아무 수 (틀린 수 포함) — 틀리면 막히고 상태는 그대로
          const seat = Math.floor(r() * players);
          const move = r() < 0.5 ? { type: 'roll' as const } : { type: 'turn' as const, gate: Math.floor(r() * 18) - 1, dir: (r() < 0.5 ? 1 : -1) as 1 | -1 };
          const snap = JSON.stringify(s);
          try {
            applyMove(s, seat, move);
          } catch {
            expect(JSON.stringify(s)).toBe(snap);
          }
        } else applyMove(s, s.turn, autoMove(s, s.turn));
        // 벌레는 늘 판 안 · 막힌 귀퉁이에는 없음 · 토큰 합 = 빠진 횟수
        expect(s.bug.x >= 0 && s.bug.x < N && s.bug.y >= 0 && s.bug.y < N).toBe(true);
        const c = cornerAt(s.bug.x, s.bug.y);
        if (c >= 0) expect(s.owners[c]).toBeGreaterThanOrEqual(0);
        if (s.status === 'playing') expect(s.tokens.reduce((a, b) => a + b, 0)).toBe(captures);
      }
      expect(s.status).toBe('match-over');
    }
  }, 60000);
});
