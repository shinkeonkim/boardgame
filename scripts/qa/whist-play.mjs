// Verify one full Whist hand in four browser seats and a spectator.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const browser = await chromium.launch({ executablePath: findChromium() });
try {
  const host = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, reducedMotion: 'reduce' });
  const pages = [host];
  await host.goto(`${origin}/whist/`);
  await host.getByPlaceholder('예: 민지').fill('민지');
  await host.getByRole('button', { name: '방 만들기' }).tap();
  await host.waitForURL(/\/r\/[A-Z0-9]+/);
  for (const name of ['준호', '지수', '은서']) {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    pages.push(page);
    await page.goto(host.url());
    await page.getByText('초대받았어요').waitFor();
    await page.locator('input').first().fill(name);
    await page.getByRole('button', { name: '들어가기', exact: true }).click();
  }
  const spectator = await browser.newPage();
  await spectator.goto(host.url());
  await spectator.getByText('초대받았어요').waitFor();
  await spectator.locator('input').first().fill('구경');
  await spectator.getByRole('button', { name: '관전하기' }).click();
  await host.getByRole('button', { name: '게임 시작하기' }).tap();

  await Promise.all(pages.map((page) => page.getByText('내 손패 · 13장', { exact: false }).waitFor()));
  const indicator = await host.locator('[data-indicator]').getAttribute('data-indicator');
  const trump = indicator.split('-')[0];
  await spectator.locator(`[data-trump="${trump}"]`).waitFor();
  assert.equal(await spectator.locator('.wh-hand').count(), 0);
  for (const page of pages) assert.equal(await page.locator('[data-indicator]').getAttribute('data-indicator'), indicator);
  for (let i = 0; i < 52; i++) {
    if (i === 4) {
      await host.setViewportSize({ width: 844, height: 390 });
      await Promise.all([...pages, spectator].map((page) => page.locator('[data-indicator]').waitFor({ state: 'hidden' })));
    }
    const page = await Promise.any(pages.map(async (client) => {
      await client.locator('main.my-turn .wh-hand button.playable').first().waitFor({ timeout: 10000 });
      return client;
    }));
    const hand = page.locator('.wh-hand');
    const size = await hand.locator('.pc').count();
    const card = hand.locator('button.playable').first();
    // 터치: 첫 번째 탭은 카드를 들어 올리고, 두 번째 탭에 낸다 (FanHand)
    if (page === host) { const edge = { position: { x: 8, y: 24 } }; await card.tap(edge); await card.tap(edge); }
    else await card.click();
    await page.waitForFunction((count) => document.querySelectorAll('.wh-hand .pc').length === count, size - 1);
    if (i === 9 && process.env.QA_SHOTS) await host.screenshot({ path: `${process.env.QA_SHOTS}/whist-live.png` });
  }
  await Promise.all([...pages, spectator].map((page) => page.getByRole('dialog', { name: '결과' }).waitFor()));
  for (const page of [...pages, spectator]) {
    const [a, b, c, d] = await page.locator('table.scores tbody tr td:first-of-type').allTextContents();
    assert.equal(a, b);
    assert.equal(c, d);
    assert.equal(Number(a) + Number(c), 13);
    const scores = await page.locator('table.scores tbody tr td:nth-of-type(2)').allTextContents();
    assert.deepEqual(scores.map(Number), [Number(a) - 6, Number(a) - 6, 0, 0]);
  }
  console.log('Four browser seats and a spectator verified indicator, touch, rotation, 52 cards and score.');
} finally {
  await browser.close();
}
