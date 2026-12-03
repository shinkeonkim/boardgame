// 봇이 없는 게임(그림 맞히기)의 움직임 순서 검사: 브라우저 두 개가 사람처럼 번갈아 그리고 맞힌다.
//   PORT=8099 npm run local   (다른 창)
//   node scripts/qa/motion-audit-humans.mjs        → out/motion-audit/sketch-quiz-humans.json + 요약
// 검사 기준은 motion-audit.mjs와 같다 (그 파일의 instrument를 그대로 씀).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';
import { instrument } from './motion-audit.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const ORIGIN = process.env.QA_ORIGIN ?? `http://localhost:${process.env.MEDIA_PORT ?? 8099}`;
const SECS = Number(process.env.QA_SECS ?? 80);
const id = 'sketch-quiz';
const WORDS = ['사과', '고양이', '바다', '자동차', '나무', '집', '꽃', '해', '비행기', '강아지'];

const browser = await chromium.launch({ executablePath: findChromium() });
const pages = [];
for (let i = 0; i < 2; i++) {
  const ctx = await browser.newContext({ viewport: i ? { width: 390, height: 844 } : { width: 1366, height: 800 } });
  await ctx.addInitScript(instrument, 1200);
  pages.push(await ctx.newPage());
}
const [host, guest] = pages;
await host.goto(`${ORIGIN}/${id}/`);
await host.fill('input[placeholder="예: 민지"]', '방장');
await host.click('button:has-text("방 만들기")');
await host.waitForSelector('text=방 코드');
await guest.goto(host.url());
await guest.fill('input[maxlength="16"]', '손님');
await guest.click('button.primary:has-text("들어가기")');
await host.waitForTimeout(800);
await host.click('button:has-text("게임 시작하기")');
await host.waitForSelector('.turn-banner', { timeout: 15_000 });

async function step(page) {
  const opt = page.locator('.sq-option');
  if (await opt.count()) return opt.first().click({ timeout: 800 }).catch(() => {});
  const canvas = page.locator('.sq-board canvas');
  if ((await page.locator('.turn-banner.mine').count()) && (await canvas.count())) {
    const b = await canvas.boundingBox();
    if (b) {
      await page.mouse.move(b.x + b.width * Math.random(), b.y + b.height * Math.random());
      await page.mouse.down();
      for (let k = 0; k < 6; k++) await page.mouse.move(b.x + b.width * Math.random(), b.y + b.height * Math.random(), { steps: 4 });
      await page.mouse.up();
    }
    return;
  }
  const input = page.locator('.sq-guess input');
  if (await input.count()) {
    await input.fill(WORDS[Math.floor(Math.random() * WORDS.length)]).catch(() => {});
    await input.press('Enter').catch(() => {});
  }
}

const end = Date.now() + SECS * 1000;
while (Date.now() < end) {
  for (const p of pages) await step(p);
  await host.waitForTimeout(500);
  if (await host.locator('.overlay .sheet, .result-sheet').count()) break;
}
await host.waitForTimeout(1500);
const out = [];
for (const [k, p] of pages.entries()) {
  const r = await p.evaluate(() => ({ events: window.__ma.events, msgs: window.__ma.msgs }));
  out.push({ who: k ? 'guest-phone' : 'host-wide', ...r, flagged: r.events.filter((e) => e.flag) });
}
writeFileSync(join(ROOT, 'out/motion-audit/sketch-quiz-humans.json'), JSON.stringify(out, null, 1));
for (const r of out) {
  const by = {};
  for (const f of r.flagged) by[`${f.flag} ${f.kind === 'css' ? f.name + ' ' : ''}${f.el}`] = (by[`${f.flag} ${f.kind === 'css' ? f.name + ' ' : ''}${f.el}`] ?? 0) + 1;
  console.log(`${r.flagged.length ? '✗' : '✓'} ${id} · ${r.who} · 상태 ${r.msgs}번 · 움직임 ${r.events.length}개`);
  for (const [k, n] of Object.entries(by)) console.log(`    ${n}× ${k}`);
}
await browser.close();
process.exit(0);
