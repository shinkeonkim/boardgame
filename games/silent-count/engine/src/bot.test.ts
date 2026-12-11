import { describe, expect, it } from 'vitest';
import { playOutRealtime, type BotLevel } from '@bg/core';
import { game } from './module';

/** 실시간 게임이라 가상 시계(playOutRealtime)로 서버처럼 틱마다 봇에게 묻는다 — GENERAL-121 */
const avg = (level: BotLevel, players: number, n = 30) => {
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const r = playOutRealtime(game, game.defaultConfig, Array(players).fill(level), 700 + i);
    expect(r.illegal).toBe(0);
    sum += r.totals[0];
  }
  return sum / n;
};

describe('침묵의 숫자 봇 (가상 시계)', () => {
  it('난이도마다 끝까지 두고, 깬 단계가 어려움 > 보통 > 쉬움 (2·3·4명)', () => {
    for (const players of [2, 3, 4]) {
      const [easy, normal, hard] = (['easy', 'normal', 'hard'] as const).map((l) => avg(l, players));
      expect(normal, `${players}명 보통>쉬움`).toBeGreaterThan(easy);
      expect(hard, `${players}명 어려움>보통`).toBeGreaterThan(normal);
    }
  });

  it('끝나면 진짜 시계로 되돌린다', () => {
    const before = Date.now;
    playOutRealtime(game, game.defaultConfig, ['hard', 'hard'], 1);
    expect(Date.now).toBe(before);
  });
});
