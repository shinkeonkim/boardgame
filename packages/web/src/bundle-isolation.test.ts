// 게임 화면 묶음에 다른 게임의 파일(meta.ts 등)이 들어가면, 게임 하나를 더하거나 소개 글 한 줄만 고쳐도
// 모든 게임의 번들 해시가 바뀌어 41개가 한꺼번에 다시 배포된다 (scripts/release/plan.mjs 는 번들 해시로 고른다).
// 공용 패키지에서 games/* 를 묶는 import.meta.glob 은 vite 개발 서버 전용(import.meta.env.DEV 안)이어야 한다.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../../', import.meta.url).pathname;
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (n === 'node_modules' || n === 'dist') return [];
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });

describe('게임 번들 분리', () => {
  it('공용 패키지는 빌드 결과에 games/* 를 묶지 않는다', () => {
    const bad: string[] = [];
    for (const f of files(join(ROOT, 'packages'))) {
      const lines = readFileSync(f, 'utf8').split('\n');
      lines.forEach((l, i) => {
        if (!/import\.meta\.glob[^(]*\(\s*['"`][^'"`]*games\//.test(l) && !/from\s+['"][^'"]*\/games\//.test(l)) return;
        // 바로 위 몇 줄 안에 import.meta.env.DEV 분기가 있으면 개발 전용
        if (lines.slice(Math.max(0, i - 3), i).some((x) => /import\.meta\.env\.DEV/.test(x))) return;
        bad.push(`${f.slice(ROOT.length)}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });
});
