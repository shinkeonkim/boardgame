import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, duel, playOut, type BotLevel } from '@bg/core';
import { game } from './index';

const levels = (game.botLevels ?? ['easy', 'normal', 'hard']) as BotLevel[];

describe('nine-mens-morris 봇 (GENERAL-116)', () => {
  it('봇이 있고 연 난이도는 모두 알려진 난이도다', () => {
    expect(game.bot).toBeDefined();
    for (const l of levels) expect(BOT_LEVELS.some((b) => b.id === l)).toBe(true);
  });
  it('난이도마다 반칙 없이 끝까지 둔다', () => {
    for (const level of levels) for (const seed of level === 'expert' ? [1] : [1, 2]) {
      expect(playOut(game, game.defaultConfig, Array(2).fill(level), seed).illegal).toBe(0);
    }
  }, 120000);
  it('어려움이 쉬움을 이긴다', () => {
    expect(duel(game, game.defaultConfig, 'hard', 'easy', 6, { players: 2 })).toBeGreaterThanOrEqual(0.75);
  }, 120000);
});
