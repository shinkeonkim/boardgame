// 웹 인터페이스 가이드라인 점검 (Vercel Web Interface Guidelines 중 이 플랫폼에 맞는 항목, 코드 정적 검사)
//   node scripts/qa/ui-guidelines.mjs            → 파일:줄 · 규칙 · 내용
// 화면을 띄워야 아는 것(가독성·넘침·움직임 순서)은 readability.mjs · playthrough.mjs · motion-audit.mjs가 본다.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const DIRS = ['packages/ui/src', 'packages/web/src', 'apps/portal/src', 'apps/portal/index.html', ...readdirSync(join(ROOT, 'games')).flatMap((g) => [`games/${g}/web/src`, `games/${g}/web/index.html`])];
const files = [];
const walk = (p) => {
  try {
    const s = statSync(p);
    if (s.isDirectory()) for (const f of readdirSync(p)) walk(join(p, f));
    else if (/\.(css|tsx|ts|html)$/.test(p) && !/\.test\.|\.d\.ts$/.test(p)) files.push(p);
  } catch {}
};
DIRS.forEach((d) => walk(join(ROOT, d)));

const out = [];
const add = (file, line, rule, msg) => out.push({ file: relative(ROOT, file), line, rule, msg });

// CSS 블록 단위 도우미
function cssBlocks(src) {
  const blocks = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(src))) blocks.push({ sel: m[1].trim(), body: m[2], at: src.slice(0, m.index).split('\n').length + (m[1].match(/^\s*\n/) ? 1 : 0) });
  return blocks;
}

const ALLOWED_ANIM = /^(transform|translate|scale|rotate|opacity|offset|visibility|z-index|zindex|easing|composite|stroke-dash(offset|array)|filter)$/; // filter·stroke는 GPU·SVG 그리기용으로 허용
/** 알고 둔 예외 (한 요소·짧은 한 번 — 다시 그리기 비용이 작고 효과를 대신할 방법이 마땅치 않음) */
const EXCEPT = new Set(['coin-bump', 'fresh', 'just-acted']);
let reduceGlobal = false;
const infinite = [];
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const lines = src.split('\n');
  if (f.endsWith('.css')) {
    // 전체 줄이기: 모든 요소의 움직임을 짧게 + 무한 반복도 한 번만 (0.01ms로 무한 반복하면 깜빡임)
    if (/prefers-reduced-motion[^{]*\{\s*\*[^{]*\{[^}]*animation-duration[^}]*animation-iteration-count:\s*1/.test(src)) reduceGlobal = true;
    lines.forEach((l, i) => {
      if (/transition:\s*all\b/.test(l)) add(f, i + 1, 'transition-all', '`transition: all` → 바꾸는 속성만 적기');
      if (/outline:\s*(none|0)\b/.test(l)) {
        // 같은 파일에 :focus-visible 대체가 있으면 통과
        if (!/:focus-visible/.test(src)) add(f, i + 1, 'outline-none', 'outline 제거 + :focus-visible 대체 없음');
      }
    });
    // @keyframes가 transform/opacity 외 속성을 움직이는지
    const kre = /@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g;
    let k;
    while ((k = kre.exec(src))) {
      const props = new Set([...k[2].matchAll(/([\w-]+)\s*:/g)].map((x) => x[1]));
      const bad = [...props].filter((p) => !ALLOWED_ANIM.test(p));
      if (bad.length && !EXCEPT.has(k[1])) add(f, src.slice(0, k.index).split('\n').length, 'animate-layout', `@keyframes ${k[1]}가 ${bad.join(', ')}를 움직임 (transform·opacity만 권장)`);
    }
    // 무한 반복 애니메이션
    lines.forEach((l, i) => {
      // 무한 반복은 전체 줄이기 규칙(한 번만)이 멈춘다 — 그 규칙이 없을 때만 문제
      if (/animation:[^;]*infinite/.test(l)) infinite.push([f, i + 1, l.trim()]);
    });
  } else if (f.endsWith('.html')) {
    lines.forEach((l, i) => {
      if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?!\.)/.test(l)) add(f, i + 1, 'zoom-disabled', '확대 막음');
    });
    if (!/name="theme-color"/.test(src)) add(f, 1, 'theme-color', 'meta theme-color 없음');
  } else {
    lines.forEach((l, i) => {
      // div/span 클릭 + role·키보드 없음
      const m = /<(div|span|li|td|section|article)\b[^>]*\bonClick=/.exec(l);
      if (m && !/role=|onKeyDown|aria-hidden/.test(l) && !/role=|onKeyDown/.test(lines.slice(i, i + 4).join(' '))) add(f, i + 1, 'click-div', `<${m[1]} onClick> — button이나 role=button+키보드`);
      if (/\bautoFocus\b(?!=\{finePointer)/.test(l) && !/<button/.test(l)) add(f, i + 1, 'autofocus', 'autoFocus — 휴대폰에서 키보드가 튀어나옴');
      if (/<img\b/.test(l) && !/width=|height=/.test(lines.slice(i, i + 3).join(' '))) add(f, i + 1, 'img-size', 'img에 width/height 없음 (레이아웃 밀림)');
      // 글자: 점 세 개
      if (/(['"`>])[^'"`<]*[가-힣A-Za-z]\.\.\.(?=[^.])/.test(l) && !/\/\/|import|\.\.\.[a-zA-Z(\[{]/.test(l)) add(f, i + 1, 'ellipsis', '「...」 → 「…」');
      // 아이콘만 있는 버튼
      if (/<button\b/.test(l) && /<Icon\b[^>]*\/>\s*<\/button>/.test(l) && !/aria-label=|title=/.test(l)) add(f, i + 1, 'icon-button', '아이콘만 있는 버튼에 aria-label 없음');
    });
  }
}
if (!reduceGlobal) {
  add(join(ROOT, 'packages/ui/src/styles'), 0, 'reduced-motion', '전체 줄이기 규칙(짧게 + 반복 한 번) 없음');
  for (const [f, l, t] of infinite) add(f, l, 'infinite', `무한 반복이 줄이기 설정에서 안 멈춤: ${t}`);
}

const byRule = {};
for (const o of out) (byRule[o.rule] ??= []).push(o);
for (const [rule, list] of Object.entries(byRule)) {
  console.log(`\n## ${rule} (${list.length})`);
  for (const o of list) console.log(`${o.file}:${o.line} - ${o.msg}`);
}
console.log(`\n총 ${out.length}건 · 파일 ${files.length}개 검사`);
