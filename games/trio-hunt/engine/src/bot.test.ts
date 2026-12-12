import { describe, expect, it } from 'vitest';
import { duel, playOut } from '@bg/core';
import { CLASSIC, PRESETS } from './config';
import { game } from './module';

describe('봇', () => {
  it('어려움이 보통보다 자주 이긴다 (3명, 300판 — 기준선 33%) — GENERAL-120', () => {
    expect(duel(game, game.defaultConfig, 'hard', 'normal', 300, { players: 3 })).toBeGreaterThan(0.45);
  });
  it('모든 프리셋 · 난이도에서 규칙에 맞게 끝까지', () => {
    for (const p of PRESETS) for (const players of [3, 4, 6]) for (const level of ['easy', 'normal', 'hard'] as const) {
      expect(playOut(game, p.config, Array(players).fill(level), 3).illegal, `${p.label} ${players} ${level}`).toBe(0);
    }
  });
  it('어려움(기억력 좋음)이 쉬움보다 자주 이긴다 (3명)', () => {
    const rate = duel(game, CLASSIC, 'hard', 'easy', 80, { players: 3 });
    console.log('trio-hunt 어려움 1 vs 쉬움 2', rate);
    expect(rate).toBeGreaterThan(0.4);
  });
});
