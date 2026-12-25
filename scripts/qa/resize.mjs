// Exercise live games without reloading between viewport changes.
// PORT=8099 npm run local, then node scripts/qa/resize.mjs [game IDs]
import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, webkit } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const shots = process.env.QA_SHOTS;
const seats = {
  'bug-run': 4,
  'go-nine': 2,
  kalah: 2,
  'nine-mens-morris': 2,
  'cuckoo': 10,
  'archive-clues': 10,
  'oh-hell': 4,
  'sevens': 4,
  solitaire: 2,
  'whist': 4,
  'bluff-dice': 3, 'cipher-ops': 4, 'corner-claim': 4, 'court-intrigue': 3, 'crown-march': 2,
  'domain-tiles': 3, 'dot-boxes': 2, 'expedition-lines': 2, 'five-stones': 2, 'flag-line': 2, 'flare-signals': 3,
  'gem-guild': 3, 'go-stop': 2, hearts: 4, hex: 2, 'hidden-thorn': 3, holdem: 4, 'number-runs': 3,
  'number-vault': 3, 'one-card': 4, 'one-word': 4, 'orbit-tasks': 4, 'pass-the-plate': 4,
  'row-six': 4, 'sealed-letter': 4, 'secret-mission': 6, 'silent-count': 3, 'sketch-quiz': 2,
  'tile-atelier': 3, 'trio-hunt': 4, yacht: 3, 'twenty-nine': 4,
};
const scenarios = {
  desktop: [[1366, 800], [600, 360], [1024, 768], [1366, 800]],
  touch: [[320, 640], [844, 390], [820, 1180], [1180, 820], [320, 640]],
};

function inspect() {
  const root = document.querySelector('main.game');
  const area = root.querySelector('.table-main, .game-scroll, .board-fit');
  const issues = [];
  const width = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > width + 2) issues.push('document overflows horizontally');
  const areaBox = area?.getBoundingClientRect();
  if (!areaBox || Math.min(areaBox.width, areaBox.height) < 48) {
    issues.push(`play area collapsed (${Math.round(areaBox?.width ?? 0)}×${Math.round(areaBox?.height ?? 0)})`);
  }
  for (const el of root.querySelectorAll('.table-main, .game-scroll, .table-side, .side, .topbar, .hand-area')) {
    const r = el.getBoundingClientRect();
    if (r.width && el.scrollWidth > el.clientWidth + 3 && !['auto', 'scroll'].includes(getComputedStyle(el).overflowX)) {
      issues.push(`${el.className} clips horizontally`);
    }
  }
  const toggle = root.querySelector('.side-toggle');
  if (toggle?.getBoundingClientRect().width) {
    const r = toggle.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (!toggle.contains(hit) && !hit?.closest('[role="dialog"]')) {
      issues.push(`information toggle obscured by ${hit?.className || hit?.tagName || 'viewport edge'}`);
    }
    const overlaps = [...root.querySelectorAll('.topbar button, .topbar summary, .topbar > .small:first-child')].some((el) => {
      if (el === toggle) return false;
      const b = el.getBoundingClientRect();
      return b.width && r.left < b.right - 1 && r.right > b.left + 1 && r.top < b.bottom - 1 && r.bottom > b.top + 1;
    });
    if (overlaps) issues.push('information toggle overlaps the header');
  }
  return issues;
}

async function run(browser, id, scenario) {
  const views = scenarios[scenario];
  const touch = scenario === 'touch';
  const context = await browser.newContext({
    viewport: { width: 1366, height: 800 },
    isMobile: touch,
    hasTouch: touch,
    reducedMotion: process.env.QA_MOTION === 'on' ? 'no-preference' : 'reduce',
    deviceScaleFactor: shots ? 3.25 : 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let guest;
  let phase = 'room setup';
  const deadline = setTimeout(() => context.close().catch(() => {}), 60_000);
  try {
    await page.goto(`${origin}/${id}/`, { waitUntil: 'domcontentloaded' });
    await page.getByPlaceholder('예: 민지').fill('테스트');
    await page.getByRole('button', { name: '방 만들기' }).click();
    await page.getByText('방 코드', { exact: false }).first().waitFor();

    if (id === 'sketch-quiz' || id === 'go-nine') {
      await page.waitForURL(/\/r\/[A-Z0-9]+/);
      guest = await browser.newPage();
      await guest.goto(page.url(), { waitUntil: 'domcontentloaded' });
      await guest.getByText('초대받았어요', { exact: false }).waitFor();
      await guest.locator('input').first().fill('참가자');
      await guest.getByRole('button', { name: '들어가기', exact: true }).click();
      await page.bringToFront();
    } else {
      const bots = page.locator('button.bot-btn', { hasText: '보통' });
      for (let i = 1; i < seats[id]; i++) {
        await bots.click();
        await page.waitForTimeout(125);
      }
    }
    const start = page.getByRole('button', { name: '게임 시작하기' });
    await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(
      (button) => button.textContent.trim() === '게임 시작하기' && !button.disabled,
    ));
    await start.evaluate((button) => button.click());
    const game = page.locator('main.game');
    await game.waitFor();
    await game.evaluate((el) => { el.dataset.resizeQa = 'live'; });
    let captured = false;
    for (const [width, height] of views) {
      phase = `${width}×${height}`;
      if (process.env.QA_TRACE) console.log(`${id} ${scenario}: checking ${phase}`);
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise((resolve) => {
        const timeout = setTimeout(resolve, 250);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          clearTimeout(timeout);
          resolve();
        }));
      }));
      const issues = await page.evaluate(inspect);
      if (await game.getAttribute('data-resize-qa') !== 'live') issues.push('game remounted');
      errors.push(...issues.map((issue) => `${width}×${height}: ${issue}`));
      const toggle = game.locator('.side-toggle');
      const modal = game.locator('[role="dialog"][aria-modal="true"]');
      if (await toggle.isVisible() && !await modal.first().isVisible()) {
        const panel = game.locator('.table-side');
        const wasOpen = await panel.isVisible();
        // inspect checks pointer hit-testing separately. Exercise the handler without waiting for compositor input.
        await toggle.evaluate((button) => button.click());
        await panel.waitFor({ state: wasOpen ? 'hidden' : 'visible' });
        const closeIssues = await page.evaluate(inspect);
        errors.push(...closeIssues.map((issue) => `${width}×${height} after toggling: ${issue}`));
        await toggle.evaluate((button) => button.click());
        await panel.waitFor({ state: wasOpen ? 'visible' : 'hidden' });
      }
      if (shots && height === 390 && !captured) {
        await page.screenshot({ path: join(shots, `${id}.png`) });
        captured = true;
      }
    }
  } catch (error) {
    errors.push(`${phase}: ${String(error.message).split('\n').slice(0, 9).join(' ')}`);
  } finally {
    clearTimeout(deadline);
    await guest?.close().catch(() => {});
    await context.close().catch(() => {});
  }
  return errors;
}

const ids = process.argv.slice(2);
if (!ids.length) ids.push(...(await readdir(new URL('../../games/', import.meta.url), { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name));
if (shots) await mkdir(shots, { recursive: true });
const browser = process.env.QA_BROWSER === 'webkit'
  ? await webkit.launch()
  : await chromium.launch({ executablePath: findChromium() });
try {
  const jobs = ids.flatMap((id) => Object.keys(scenarios).map((scenario) => ({ id, scenario })));
  let cursor = 0;
  await Promise.all(Array.from({ length: Number(process.env.QA_WORKERS ?? 4) }, async () => {
    while (cursor < jobs.length) {
      const { id, scenario } = jobs[cursor++];
      const errors = await run(browser, id, scenario);
      if (errors.length) process.exitCode = 1;
      console.log(`${id} ${scenario}: ${errors.length ? errors.join(' | ') : 'PASS'}`);
    }
  }));
} finally {
  await browser.close();
}
