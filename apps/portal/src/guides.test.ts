import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GAMES } from './catalog';

// 게임 설명 기준 (docs/ux-writing.md 6절): 한눈에 보기 3~5줄 · 소개 문단은 해요체 문장 · 설명 그림에 sm 트럼프 카드(숫자가 안 보이는 뒷면용) 금지
const ROOT = join(__dirname, '../../../games');
const ids = readdirSync(ROOT).filter((d) => GAMES.some((g) => g.id === d));

function summaryOf(src: string): string[] {
  const m = src.match(/summary: \[([\s\S]*?)\n\s*\]/);
  if (!m) return [];
  return [...m[1].matchAll(/^\s*(['"])(.*)\1,?\s*$/gm)].map((x) => x[2]);
}

describe('게임 설명', () => {
  it.each(ids)('%s: 한눈에 보기 3~5줄, 줄마다 문장으로 끝남', (id) => {
    const lines = summaryOf(readFileSync(join(ROOT, id, 'web/src/guide.tsx'), 'utf8'));
    expect(lines.length, '한눈에 보기 줄 수').toBeGreaterThanOrEqual(3);
    expect(lines.length).toBeLessThanOrEqual(5);
    for (const l of lines) expect(l, l).toMatch(/[요다.!)]$/);
  });

  it.each(ids)('%s: 소개 문단 2~3개, 해요체 문장', (id) => {
    const g = GAMES.find((x) => x.id === id)!;
    expect(g.description.length).toBeGreaterThanOrEqual(2);
    expect(g.description.length).toBeLessThanOrEqual(3);
    for (const p of g.description) expect(p, p).toMatch(/(요|요\)|요!)[.!]?$/);
  });

  it.each(ids)('%s: 설명 그림에 sm 트럼프 카드를 쓰지 않음', (id) => {
    const src = readFileSync(join(ROOT, id, 'web/src/guide.tsx'), 'utf8');
    expect(src).not.toMatch(/<PlayingCard[^>]*size="sm"/);
  });
});
