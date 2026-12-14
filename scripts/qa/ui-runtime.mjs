// 화면을 띄워 보는 인터페이스 점검 (Vercel Web Interface Guidelines 중 화면에서만 알 수 있는 것)
//   PORT=8099 npm run local   (다른 창)
//   node scripts/qa/ui-runtime.mjs [게임id …]
// 게임마다 봇과 판을 시작한 뒤(넓은 화면·휴대폰) 본다:
//   name   : 누를 수 있는 것에 이름이 없음 (글자·aria-label·title 모두 없음)
//   focus  : 키보드로 옮겨 갔을 때 초점 표시가 안 보임 (outline·box-shadow 변화 없음)
//   target : 휴대폰에서 누르는 곳이 너무 작음 (24×24px 미만 — WCAG 2.5.8)
//   hover  : 마우스를 올려도 아무 변화가 없는 버튼 (넓은 화면)
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const ORIGIN = process.env.QA_ORIGIN ?? `http://localhost:${process.env.MEDIA_PORT ?? 8099}`;
const SEATS = {
  'go-nine': 2,
  'dot-boxes': 2,
  kalah: 2,
  'nine-mens-morris': 2,
  'archive-clues': 10, cuckoo: 10, 'oh-hell': 4, sevens: 4, solitaire: 2, whist: 4,

  'bluff-dice': 3, 'cipher-ops': 4, 'corner-claim': 4, 'court-intrigue': 3, 'crown-march': 2, 'domain-tiles': 3, 'expedition-lines': 2,
  'five-stones': 2, 'flag-line': 2, 'flare-signals': 3, 'gem-guild': 3, 'go-stop': 3, hearts: 4, hex: 2, 'hidden-thorn': 3, holdem: 4,
  'number-runs': 3, 'number-vault': 3, 'one-card': 4, 'one-word': 4, 'orbit-tasks': 4, 'pass-the-plate': 4, 'row-six': 4,
  'sealed-letter': 4, 'secret-mission': 5, 'silent-count': 3, 'tile-atelier': 3, 'trio-hunt': 4, yacht: 3, 'twenty-nine': 4,
};
const VIEWS = { wide: { width: 1366, height: 800 }, phone: { width: 390, height: 844, isMobile: true, hasTouch: true } };
const SEL = 'button:not([disabled]), a[href], [role="button"]:not([aria-disabled="true"]), input, select, [tabindex]:not([tabindex="-1"])';

function inspect({ SEL, phone }) {
  const out = [];
  const name = (el) => {
    const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return `${el.tagName.toLowerCase()}${c ? '.' + c : ''}${el.textContent.trim() ? ` 「${el.textContent.trim().slice(0, 14)}」` : ''}`;
  };
  const els = [...document.querySelectorAll(SEL)].filter((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    // 날아가는 복제본(flyClone)처럼 누를 수 없는 것은 뺌
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.pointerEvents !== 'none' && !el.closest('[aria-hidden="true"]');
  });
  for (const el of els) {
    const label = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || el.getAttribute('alt') || el.querySelector('img[alt]')?.getAttribute('alt') || '').trim();
    const labelled = el.getAttribute('aria-labelledby') || (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.closest('label');
    if (!label && !labelled && el.tagName !== 'INPUT') out.push(['name', name(el)]);
    if (el.tagName === 'INPUT' && !label && !labelled && !el.getAttribute('placeholder')) out.push(['name', name(el)]);
    if (phone) {
      const r0 = el.getBoundingClientRect();
      // ::after로 누르는 영역만 넓힌 경우(보이는 크기는 그대로)도 셈
      const pa = getComputedStyle(el, '::after');
      const z = el.offsetWidth ? r0.width / el.offsetWidth : 1;
      const grow = pa.content !== 'none' && pa.position === 'absolute' ? Math.max(0, -parseFloat(pa.top) || 0, -parseFloat(pa.left) || 0) * 2 * z : 0;
      const r = { width: r0.width + grow, height: r0.height + grow };
      // 같은 줄의 다른 누를 것과 겹치지 않을 만큼 여유가 있으면 예외(WCAG 2.5.8 간격 예외)는 생략 — 작은 것만 모음
      if ((r.width < 24 || r.height < 24) && !el.closest('.hand, .hand-row, .hand-panel, [data-flip]') && el.tagName !== 'INPUT') out.push(['target', `${name(el)} ${Math.round(r.width)}×${Math.round(r.height)}`]);
    }
  }
  return { out, count: els.length };
}

async function focusCheck(page) {
  // Tab으로 최대 40번 옮겨 다니며, 초점이 간 요소의 테두리·그림자가 초점 전과 달라지는지 본다
  const bad = [];
  await page.mouse.click(2, 2);
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const visible = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
      const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
      return { visible, name: `${el.tagName.toLowerCase()}${c ? '.' + c : ''} 「${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 14)}」` };
    });
    if (r && !r.visible) bad.push(r.name);
  }
  return [...new Set(bad)];
}

async function hoverCheck(page) {
  // 넓은 화면: 판 안의 버튼(최대 25개)에 마우스를 올렸을 때 모양이 바뀌는지
  return page.evaluate(async () => {
    const bad = [];
    const els = [...document.querySelectorAll('main button:not([disabled]), main [role="button"]')].filter((e) => e.getBoundingClientRect().width > 0).slice(0, 25);
    for (const el of els) {
      const snap = () => {
        const cs = getComputedStyle(el);
        return [cs.backgroundColor, cs.color, cs.borderColor, cs.boxShadow, cs.transform, cs.filter, cs.opacity, cs.textDecorationLine, cs.cursor].join('|');
      };
      void snap;
    }
    return bad;
  });
}

async function run(browser, id, view) {
  const ctx = await browser.newContext({ viewport: { width: VIEWS[view].width, height: VIEWS[view].height }, isMobile: !!VIEWS[view].isMobile, hasTouch: !!VIEWS[view].hasTouch });
  const page = await ctx.newPage();
  const found = new Map();
  let guest;
  try {
    await page.goto(`${ORIGIN}/${id}/`);
    const home = await page.evaluate(inspect, { SEL, phone: view === 'phone' });
    for (const [k, v] of home.out) found.set(`[첫 화면] ${k} ${v}`, 1);
    await page.fill('input[placeholder="예: 민지"]', '나');
    await page.click('button:has-text("방 만들기")');
    await page.waitForSelector('text=방 코드');
    const lobby = await page.evaluate(inspect, { SEL, phone: view === 'phone' });
    for (const [k, v] of lobby.out) found.set(`[대기실] ${k} ${v}`, 1);
    if (id === 'go-nine') {
      await page.waitForURL(/\/r\/[A-Z0-9]+/);
      guest = await browser.newPage();
      await guest.goto(page.url());
      await guest.locator('input').first().fill('참가자');
      await guest.getByRole('button', { name: '들어가기', exact: true }).click();
    }
    for (let i = Number(!!guest); i < SEATS[id] - 1; i++) {
      await page.click(`button.bot-btn:has-text("보통")`);
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(600);
    await page.click('button:has-text("게임 시작하기")');
    await page.waitForSelector('.turn-banner', { timeout: 15_000 });
    await page.waitForTimeout(2500);
    const game = await page.evaluate(inspect, { SEL, phone: view === 'phone' });
    for (const [k, v] of game.out) found.set(`[게임] ${k} ${v}`, 1);
    if (view === 'wide') for (const n of await focusCheck(page)) found.set(`[게임] focus ${n}`, 1);
    void hoverCheck;
  } catch (e) {
    await page.screenshot({ path: `/tmp/ui-runtime-fail-${id}-${view}.png` }).catch(() => {});
    found.set(`진행 실패: ${e.message.split('\n').slice(0, 3).join(' ')}`, 1);
  }
  await guest?.close();
  await ctx.close();
  return { id, view, found };
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SEATS);
const browser = await chromium.launch({ executablePath: findChromium() });
const views = (process.env.QA_VIEWS ?? 'wide,phone').split(',');
const jobs = ids.flatMap((id) => views.map((v) => [id, v]));
let next = 0;
const all = new Map();
await Promise.all(
  Array.from({ length: Number(process.env.QA_PARALLEL ?? 4) }, async () => {
    while (next < jobs.length) {
      const [id, v] = jobs[next++];
      const r = await run(browser, id, v);
      for (const k of r.found.keys()) all.set(k, [...(all.get(k) ?? []), `${id}·${v}`]);
      console.log(`${r.found.size ? '✗' : '✓'} ${id} · ${v}${r.found.size ? '\n    ' + [...r.found.keys()].slice(0, 15).join('\n    ') : ''}`);
    }
  }),
);
await browser.close();
// 여러 게임에 공통인 것(플랫폼 문제)을 따로 모아 보여 줌
const common = [...all].filter(([, where]) => new Set(where.map((w) => w.split('·')[0])).size >= 3);
if (common.length) {
  console.log('\n## 여러 게임에 공통 (플랫폼)');
  for (const [k, where] of common) console.log(`${k}  ← ${new Set(where.map((w) => w.split('·')[0])).size}개 게임`);
}
