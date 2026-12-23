// README 의 게임 표·미리보기·「게임 N종」이 games/*/meta.ts 와 맞는지 (게임을 더하고 표를 안 고치면 실패).
// 고치기: node scripts/docs/readme-games.mjs
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { GameMeta } from '@bg/core';
import { renderReadme } from '../../../scripts/docs/readme-games.mjs';

const ROOT = new URL('../../../', import.meta.url).pathname;
const metas = Object.values(import.meta.glob<GameMeta>('../../../games/*/meta.ts', { import: 'meta', eager: true }));

describe('README', () => {
  it('게임 표가 최신이다 (node scripts/docs/readme-games.mjs)', () => {
    const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
    const out = renderReadme(readme, metas, (id: string) => existsSync(join(ROOT, 'docs/media', id, 'gif/play.gif')));
    expect(out.games).toBe(metas.filter((m) => m.status === 'live').length);
    expect(out.text).toBe(readme);
  });
});
