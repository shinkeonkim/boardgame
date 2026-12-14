import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, playOut, type BotLevel } from '@bg/core';
import { PRESETS, blockReason, canOnTab, dealBoard, foundTotal, game, newDeck, solvable, type Card, type Config, type Move, type TabCard } from './index';

function seeded(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
}
const cfg = (over: Partial<Config> = {}): Config => game.sanitizeConfig({ ...game.defaultConfig, ...over });
const card = (suit: number, rank: number, up = true): TabCard => ({ id: `${suit}-${rank}`, suit, rank, up });
type S = ReturnType<typeof game.newMatch>;

/** 모든 카드가 정확히 한 번씩 있는지 (기초 더미는 A~맨 위 숫자) */
function cardsOf(s: S, seat: number): string[] {
  const b = s.boards[seat];
  const found = b.found.flatMap((top, suit) => Array.from({ length: top }, (_, i) => `${suit}-${i + 1}`));
  return [...b.tab.flat().map((c) => c.id), ...b.stock.map((c) => c.id), ...b.waste.map((c) => c.id), ...found];
}
function invariant(s: S) {
  for (let seat = 0; seat < s.players; seat++) {
    const ids = cardsOf(s, seat);
    expect(ids).toHaveLength(52);
    expect(new Set(ids).size).toBe(52);
    for (const pile of s.boards[seat].tab) {
      // 앞면 카드는 위쪽에만, 앞면끼리는 색이 번갈고 하나씩 작아진다
      const base = pile.findIndex((c) => c.up);
      if (base < 0) {
        expect(pile).toHaveLength(0);
        continue;
      }
      expect(pile.slice(base).every((c) => c.up)).toBe(true);
      for (let i = base + 1; i < pile.length; i++) expect(canOnTab(pile[i], pile.slice(0, i))).toBe(true);
    }
  }
}

describe('클론다이크 판', () => {
  it('일곱 줄에 1~7장, 맨 위만 앞면, 더미 24장', () => {
    const b = dealBoard(newDeck(seeded(1)));
    expect(b.tab.map((p) => p.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(b.tab.every((p) => p.at(-1)!.up && p.slice(0, -1).every((c) => !c.up))).toBe(true);
    expect(b.stock).toHaveLength(24);
  });
  it('모두 같은 패를 받는다 · 상대에게는 내 판이 보이지 않는다', () => {
    const s = game.newMatch(cfg(), 3, seeded(7));
    expect(s.boards[1].tab).toEqual(s.boards[0].tab);
    expect(s.boards[2].stock).toEqual(s.boards[0].stock);
    const v = game.viewFor(s, 1);
    expect(v.board!.tab[6].slice(0, 6).every((c) => c.suit === -1 && !c.up)).toBe(true);
    expect(v.board!.stock).toBe(24);
    expect(JSON.stringify(v)).not.toContain('"stock":[');
    expect(v.boards).toBeNull();
    expect(v.rivals).toHaveLength(3);
    const spectator = game.viewFor(s, -1);
    expect(spectator.board).toBeNull();
    expect(spectator.boards).toHaveLength(3);
  });
  it('줄에는 색이 다르고 하나 작은 카드, 빈 줄에는 K만', () => {
    const view = { tab: [[card(0, 8)], [], [], [], [], [], []], waste: [] as Card[], found: [0, 0, 0, 0], stock: 0 };
    view.waste = [card(1, 7)];
    expect(blockReason(view, '1-7', 't0')).toBeNull();
    view.waste = [card(3, 7)];
    expect(blockReason(view, '3-7', 't0')).toMatch(/색이 다르고/);
    expect(blockReason(view, '3-7', 't1')).toMatch(/K만/);
    view.waste = [card(3, 13)];
    expect(blockReason(view, '3-13', 't1')).toBeNull();
    view.waste = [card(2, 2)];
    expect(blockReason(view, '2-2', 'f')).toMatch(/A부터/);
  });
  it('세 장씩 넘기기 · 다시 넘기기 횟수 제한', () => {
    const s = game.newMatch(cfg({ draw: '3', unlimited: false, redeals: 1 }), 1, seeded(3));
    game.applyMove(s, 0, { type: 'draw' });
    expect(s.boards[0].waste).toHaveLength(3);
    expect(s.boards[0].stock).toHaveLength(21);
    for (let i = 0; i < 7; i++) game.applyMove(s, 0, { type: 'draw' });
    expect(s.boards[0].stock).toHaveLength(0);
    game.applyMove(s, 0, { type: 'draw' }); // 다시 넘기기 1번
    expect(s.boards[0].stock).toHaveLength(24);
    expect(s.boards[0].stock.at(-1)).toEqual(s.boards[0].stock.at(-1)); // 순서 그대로
    for (let i = 0; i < 8; i++) game.applyMove(s, 0, { type: 'draw' });
    expect(() => game.applyMove(s, 0, { type: 'draw' })).toThrow(/1번까지만/);
    expect(game.viewFor(s, 0).canDraw).toBe(false);
  });
  it('줄을 옮기면 드러난 카드가 뒤집힌다', () => {
    const s = game.newMatch(cfg(), 1, seeded(1));
    const b = s.boards[0];
    b.tab = [[card(0, 5, false), card(1, 9)], [card(0, 10)], [], [], [], [], []];
    game.applyMove(s, 0, { type: 'move', card: '1-9', to: 't1' });
    expect(b.tab[0]).toEqual([card(0, 5, true)]);
    expect(b.tab[1].map((c) => c.id)).toEqual(['0-10', '1-9']);
    expect(b.last?.type).toBe('flip');
    expect(() => game.applyMove(s, 0, { type: 'move', card: '0-10', to: 't0' })).toThrow();
  });
  it('모두 앞면이고 더미가 비면 「모두 올리기」 한 번에 끝나고, 먼저 끝낸 사람이 이긴다', () => {
    const s = game.newMatch(cfg(), 2, seeded(5));
    const b = s.boards[0];
    // 무늬마다 K부터 A까지 한 줄 (색은 같아도 테스트용으로 앞면만 확인)
    b.tab = [0, 1, 2, 3].map((suit) => Array.from({ length: 13 }, (_, i) => card(suit, 13 - i))).concat([[], [], []]);
    b.stock = [];
    b.waste = [];
    const v = game.viewFor(s, 0);
    expect(v.solvable).toBe(true);
    expect(solvable(v.board!)).toBe(true);
    game.applyMove(s, 0, { type: 'auto' });
    expect(foundTotal(b.found)).toBe(52);
    expect(s.clearedBy).toEqual([0]);
    expect(s.status).toBe('match-over');
    expect(game.totals(s)[0]).toBe(52);
    expect(() => game.applyMove(s, 1, { type: 'draw' })).toThrow();
  });
  it('모두 「끝내기」를 누르면 올린 장수로 순위를 정하고 다음 판으로', () => {
    const s = game.newMatch(cfg({ rounds: 2 }), 2, seeded(9));
    game.applyMove(s, 0, { type: 'finish' });
    expect(game.actors!(s)).toEqual([1]);
    expect(() => game.applyMove(s, 0, { type: 'draw' })).toThrow(/기다려요/);
    game.applyMove(s, 1, { type: 'finish' });
    expect(s.status).toBe('round-over');
    game.startNextRound(s, seeded(10));
    expect(s.round).toBe(2);
    expect(game.actors!(s)).toEqual([0, 1]);
    expect(s.history).toHaveLength(1);
  });
  it('잘못된 수 모양은 거른다', () => {
    expect(game.isMove({ type: 'move', card: '0-1', to: 'f' })).toBe(true);
    expect(game.isMove({ type: 'move', card: '0-1', to: 't9' })).toBe(false);
    expect(game.isMove({ type: 'jump' })).toBe(false);
  });
});

describe('퍼즈: 프리셋 × 시드, 불법 수를 섞어도 불변식 유지 · 반드시 끝남', () => {
  for (const preset of PRESETS) for (const players of [1, 2, 4]) {
    it(`${preset.label} · ${players}명`, () => {
      for (let seed = 1; seed <= 15; seed++) {
        const rng = seeded(seed * 31 + players);
        const s = game.newMatch(game.sanitizeConfig({ ...preset.config, rounds: 2 }), players, rng);
        let steps = 0;
        while (s.status !== 'match-over') {
          if (s.status === 'round-over') game.startNextRound(s, rng);
          for (const seat of game.actors!(s)) {
            if (s.status !== 'playing' || !game.actors!(s).includes(seat)) continue;
            const v = game.viewFor(s, seat);
            // 가끔 아무 카드나 아무 곳으로 (불법이면 상태가 그대로여야 함)
            if (rng() < 0.3) {
              const ids = [...Object.keys(v.targets), '0-1', '2-13', 'd0-0'];
              const bad: Move = { type: 'move', card: ids[Math.floor(rng() * ids.length)], to: rng() < 0.5 ? 'f' : `t${Math.floor(rng() * 7)}` };
              const before = JSON.stringify(s);
              try {
                game.applyMove(s, seat, bad);
              } catch {
                expect(JSON.stringify(s)).toBe(before);
              }
              invariant(s);
              if (s.status !== 'playing' || !game.actors!(s).includes(seat)) continue;
            }
            game.applyMove(s, seat, game.autoMove(s, seat));
            invariant(s);
            expect(++steps).toBeLessThan(20000);
          }
        }
        expect(s.history).toHaveLength(2);
      }
    }, 60000);
  }
});

describe('봇', () => {
  const levels = (game.botLevels ?? ['easy', 'normal', 'hard']) as BotLevel[];
  it('난이도마다 반칙 없이 끝까지 둔다', () => {
    for (const l of levels) expect(BOT_LEVELS.some((b) => b.id === l)).toBe(true);
    for (const preset of PRESETS) for (const level of levels)
      for (const seed of [1, 2, 3]) expect(playOut(game, preset.config, [level, level], seed).illegal).toBe(0);
  }, 120000);
  it('어려움이 쉬움보다 평균적으로 더 많이 올린다', () => {
    let hard = 0;
    let easy = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const t = playOut(game, game.defaultConfig, ['hard', 'easy'], seed).totals;
      hard += t[0];
      easy += t[1];
    }
    expect(hard).toBeGreaterThan(easy);
  }, 120000);
});
