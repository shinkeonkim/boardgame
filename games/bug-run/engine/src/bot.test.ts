import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, duel, playOut, type BotLevel } from '@bg/core';
import { CLASSIC, PRESETS, game } from './index';

const levels: BotLevel[] = ['easy', 'normal', 'hard'];

describe('bug-run 봇', () => {
  it('봇이 있고 난이도는 알려진 것들이다', () => {
    expect(game.bot).toBeDefined();
    for (const l of levels) expect(BOT_LEVELS.some((b) => b.id === l)).toBe(true);
  });
  it('모든 프리셋 × 난이도 × 인원에서 반칙 없이 끝까지 둔다', () => {
    for (const p of PRESETS) for (const level of levels) for (const players of [2, 3, 4]) {
      expect(playOut(game, p.config, Array(players).fill(level), players).illegal).toBe(0);
    }
  }, 120000);
  it('어려움이 쉬움을 이긴다', () => {
    expect(duel(game, CLASSIC, 'hard', 'easy', 20, { players: 2 })).toBeGreaterThanOrEqual(0.65);
  }, 120000);
});
