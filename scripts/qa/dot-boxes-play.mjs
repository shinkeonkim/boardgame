// Run against the built local gateway with PORT=8099 npm run local.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const browser = await chromium.launch({ executablePath: findChromium() });
try {
  const a = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const b = await browser.newPage({ viewport: { width: 1366, height: 800 }, reducedMotion: 'reduce' });
  await a.goto(`${origin}/dot-boxes/`);
  await a.getByPlaceholder('예: 민지').fill('민지');
  await a.getByRole('button', { name: '방 만들기' }).click();
  await a.waitForURL(/\/r\/[A-Z0-9]+/);
  await b.goto(a.url());
  await b.getByText('초대받았어요').waitFor();
  await b.locator('input').first().fill('준호');
  await b.getByRole('button', { name: '들어가기', exact: true }).click();
  const spectator = await browser.newPage();
  await spectator.goto(a.url());
  await spectator.getByText('초대받았어요').waitFor();
  await spectator.locator('input').first().fill('구경');
  await spectator.getByRole('button', { name: '관전하기' }).click();
  await a.getByRole('button', { name: '게임 시작하기' }).click();
  await Promise.all([a, b, spectator].map((p) => p.locator('.db-grid').waitFor()));
  assert.equal(await spectator.locator('.db-edge:not(:disabled)').count(), 0);
  for (let i = 0; i < 40; i++) {
    if (i === 7) {
      await a.reload();
      await a.waitForFunction(() => document.querySelectorAll('.db-edge.taken').length === 7);
    }
    if (i === 4) await a.setViewportSize({ width: 844, height: 390 });
    const page = await a.locator('main.my-turn').count() ? a : b;
    const edge = page.locator('.db-edge:not(:disabled)').first();
    if (page === a) await edge.tap();
    else {
      await edge.focus();
      await page.keyboard.press('Enter');
    }
    await Promise.all([a, b, spectator].map((p) => p.waitForFunction((n) => document.querySelectorAll('.db-edge.taken').length === n, i + 1)));
  }
  await a.getByRole('dialog').filter({ hasText: '판 다시 보기' }).waitFor();
  assert.equal(await a.locator('.db-box').filter({ hasText: /[12]/ }).count(), 16);
  console.log('Three browser seats synchronized 40 edges, including reload, spectator, rotation, touch and keyboard.');
} finally {
  await browser.close();
}
