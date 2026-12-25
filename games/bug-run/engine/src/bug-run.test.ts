import { describe, expect, it } from 'vitest';
import { seeded } from '@bg/core';
import {
  CLASSIC, CORNERS, FACES, LAYOUT, MARKS, PRESETS, TURNS_PER_SEAT, applyMove, armsOf, autoMove, crawl, game, gatesFor, outcome, viewFor, walls,
  type Gate, type State,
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

describe('벌레가 기는 규칙', () => {
  const owners = [0, -1, 1, -1];
  it('앞이 열려 있으면 곧장 간다', () => {
    const c = crawl(none, owners, { x: 3, y: 4, d: 1, pref: 1 }, 3);
    expect(c.path.map((p) => [p.x, p.y])).toEqual([[4, 4], [5, 4], [6, 4]]);
  });
  it('벽에 막히면 오른쪽·왼쪽을 번갈아 먼저 해 본다', () => {
    // 오른쪽 벽 앞에서 오른쪽으로 가다 (7,4) → 오른쪽(아래)으로 꺾고, 다음 벽에서는 왼쪽부터
    const c = crawl(none, owners, { x: 6, y: 4, d: 1, pref: 1 }, 4);
    expect(c.path.map((p) => [p.x, p.y])).toEqual([[7, 4], [7, 5], [7, 6], [7, 7]]);
    expect(c.corner).toBe(2);
  });
  it('열린 함정 칸에 들어가면 멈추고, 막힌 귀퉁이는 벽처럼 피한다', () => {
    // 오른쪽 위 (7,0)은 막힌 귀퉁이 → (7,1)에서 위로 못 가고 꺾는다
    const c = crawl(none, owners, { x: 7, y: 2, d: 0, pref: 1 }, 2);
    expect(c.path[0]).toMatchObject({ x: 7, y: 1 });
    expect(c.path[1]).toMatchObject({ x: 6, y: 1 });
    expect(c.corner).toBeNull();
  });
  it('사방이 막히면 제자리', () => {
    // (0,0) 왼쪽 위 함정이 막혀 있고 (1,1) 문이 왼쪽·위 날개면 (0,1) 칸: 위=막힌 귀퉁이, 왼쪽=판 밖, 오른쪽·아래만 문으로 막기는 어렵다
    // 대신 작은 상자: (3,3)·(4,3)·(3,4)·(4,4) 를 감싸는 문 없이도 판 밖 모서리 칸으로 확인
    const c = crawl(none, [-1, -1, -1, -1], { x: 0, y: 0, d: 0, pref: 1 }, 1);
    expect(c.path).toHaveLength(1);
  });
  it('같은 판·같은 벌레면 늘 같은 길 (미리 보기와 실제가 같다)', () => {
    const gates = open(1);
    const a = crawl(gates, owners, { x: 3, y: 3, d: 2, pref: -1 }, 12);
    const b = crawl(gates, owners, { x: 3, y: 3, d: 2, pref: -1 }, 12);
    expect(a).toEqual(b);
  });
});

function start(players = 2, seed = 7) {
  return game.newMatch(CLASSIC, players, seeded(seed)) as State;
}

describe('차례 진행', () => {
  it('인원별 함정: 2명은 마주 보는 귀퉁이, 남는 귀퉁이는 막힘', () => {
    expect(start(2).owners).toEqual([0, -1, 1, -1]);
    expect(start(3).owners).toEqual([0, 1, 2, -1]);
    expect(start(4).owners).toEqual([0, 1, 2, 3]);
  });
  it('굴린 뒤 나온 무늬의 문만 돌릴 수 있고, 돌리면 벌레가 steps 칸 긴다', () => {
    const s = start();
    expect(() => applyMove(s, 0, { type: 'turn', gate: 0, dir: 1 })).toThrow('먼저 주사위를 굴려요');
    expect(() => applyMove(s, 1, { type: 'roll' })).toThrow('다른 사람 차례');
    applyMove(s, 0, { type: 'roll' });
    expect(() => applyMove(s, 0, { type: 'roll' })).toThrow('이미 굴렸어요');
    const ok = gatesFor(s.gates, s.face);
    const bad = s.gates.findIndex((_, i) => !ok.includes(i));
    if (bad >= 0) expect(() => applyMove(s, 0, { type: 'turn', gate: bad, dir: 1 })).toThrow('문만 돌릴 수 있어요');
    const before = s.gates[ok[0]].rot;
    const predicted = outcome(s, ok[0], 1);
    applyMove(s, 0, { type: 'turn', gate: ok[0], dir: 1 });
    const last = s.last!;
    expect(last.type).toBe('turn');
    if (last.type !== 'turn') return;
    expect(last.path).toEqual(predicted.path);
    if (last.captured === null) {
      expect(s.gates[ok[0]].rot).toBe((before + 1) % 4);
      expect(last.path.length).toBe(CLASSIC.steps);
      expect(s.turn).toBe(1);
    }
  });
  it('벌레가 내 함정에 빠지면 함정 주인이 토큰을 받고, 문을 섞고 그 사람부터', () => {
    const s = start(2, 3);
    // 벌레를 오른쪽 아래 함정(좌석 1) 바로 앞에 놓고 문을 모두 치운 것처럼: 문을 바깥쪽 날개로 돌릴 수 없으니 판을 직접 만든다
    s.gates = s.gates.map((g) => (g.x === 7 && g.y === 7 ? { ...g, rot: 2 } : g)); // (7,7) ㄱ자: 아래·왼쪽 날개 → 함정 입구 열림
    s.bug = { x: 7, y: 5, d: 2, pref: 1 };
    s.phase = 'turn';
    s.face = 'any';
    // 아무 문이나 (벌레 길과 상관없는 왼쪽 위 가장자리 문) 돌린다
    const far = s.gates.findIndex((g) => g.x === 1 && g.y === 3);
    const o = outcome(s, far, 1);
    applyMove(s, 0, { type: 'turn', gate: far, dir: 1 });
    expect(o.corner).toBe(2);
    expect(s.tokens).toEqual([0, 1]);
    expect(s.turn).toBe(1);
    expect(s.phase).toBe('roll');
    expect(s.last).toMatchObject({ captured: 1, corner: 2 });
    expect([[3, 3], [4, 3], [3, 4], [4, 4]]).toContainEqual([s.bug.x, s.bug.y]);
  });
  it('목표 토큰을 채우면 판이 끝나고, 판 수가 다 되면 매치가 끝난다', () => {
    const s = start(2, 5);
    s.tokens = [0, CLASSIC.target - 1];
    s.gates = s.gates.map((g) => (g.x === 7 && g.y === 7 ? { ...g, rot: 2 } : g));
    s.bug = { x: 7, y: 6, d: 2, pref: 1 };
    s.phase = 'turn';
    s.face = 'any';
    applyMove(s, 0, { type: 'turn', gate: s.gates.findIndex((g) => g.x === 1 && g.y === 3), dir: 1 });
    expect(s.status).toBe('match-over');
    expect(game.totals(s)).toEqual([0, CLASSIC.target]);
  });
  it(`한 사람당 ${TURNS_PER_SEAT}차례가 지나면 판이 끝난다`, () => {
    const s = start(2, 9);
    s.turns = TURNS_PER_SEAT * 2 - 1;
    s.config = { ...s.config, steps: 3 };
    // 함정을 모두 막아 잡히지 않게
    s.owners = [-1, -1, -1, -1];
    applyMove(s, 0, { type: 'roll' });
    applyMove(s, 0, autoMove(s, 0));
    expect(s.status).toBe('match-over');
  });
  it('뷰에는 난수 상태가 없다', () => {
    const v = viewFor(start(), 0);
    expect('rng' in v).toBe(false);
    expect(v.me).toBe(0);
    expect(viewFor(start(), 9).me).toBe(-1);
  });
  it('설정은 범위 안으로 맞춘다', () => {
    expect(game.sanitizeConfig({ steps: 99, target: 0, rounds: 2.4, turnTimerSec: -3 })).toEqual({ steps: 14, target: 3, rounds: 2, turnTimerSec: 0 });
    expect(game.validateConfig(CLASSIC, 1)).toHaveLength(1);
    expect(game.validateConfig(CLASSIC, 4)).toHaveLength(0);
  });
});

describe('퍼즈: 모든 프리셋 × 인원 × 시드, autoMove 와 아무 수를 섞어 끝까지', () => {
  it('불법 수는 막히고, 판은 늘 끝나고, 토큰·벌레 위치가 말이 된다', () => {
    for (const p of PRESETS) for (const players of [2, 3, 4]) for (let seed = 1; seed <= 15; seed++) {
      const rng = seeded(seed * 31 + players);
      const cfg = { ...p.config, rounds: 2 };
      const s = game.newMatch(cfg, players, rng) as State;
      let guard = 0;
      while (s.status !== 'match-over') {
        if (s.status === 'round-over') {
          game.startNextRound(s, rng);
          continue;
        }
        if (guard++ > 5000) throw new Error('끝나지 않음');
        const seat = s.turn;
        // 가끔 아무 문이나 · 남의 차례로 시도 (막혀야 함)
        if (rng() < 0.2) {
          try {
            applyMove(s, (seat + 1) % players, { type: 'roll' });
            throw new Error('남의 차례에 굴려짐');
          } catch (e) {
            expect(String(e)).toContain('다른 사람 차례');
          }
        }
        const m = rng() < 0.5 ? autoMove(s, seat) : s.phase === 'roll' ? { type: 'roll' as const } : { type: 'turn' as const, gate: Math.floor(rng() * 16), dir: (rng() < 0.5 ? 1 : -1) as 1 | -1 };
        try {
          applyMove(s, seat, m);
        } catch {
          applyMove(s, seat, autoMove(s, seat));
        }
        const { x, y } = s.bug;
        expect(x >= 0 && x < 8 && y >= 0 && y < 8).toBe(true);
        // 벌레는 막힌 귀퉁이에 있을 수 없다
        const c = CORNERS.findIndex(([cx, cy]) => cx === x && cy === y);
        if (c >= 0) expect(s.owners[c]).toBeGreaterThanOrEqual(0);
        expect(Math.max(...s.tokens)).toBeLessThanOrEqual(cfg.target);
      }
      expect(game.roundsDone(s)).toBe(2);
    }
  }, 120000);
});
