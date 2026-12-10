// Verify ko and negotiated scoring with two independent browser players and a spectator.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const browser = await chromium.launch({ executablePath: findChromium() });
try {
  const a = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, reducedMotion: 'reduce' });
  await a.goto(`${origin}/go-nine/`);
  await a.getByPlaceholder('예: 민지').fill('민지');
  await a.getByRole('button', { name: '방 만들기' }).tap();
  await a.waitForURL(/\/r\/[A-Z0-9]+/);
  async function join(name, watching = false) {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.goto(a.url());
    await page.getByText('초대받았어요').waitFor();
    await page.locator('input').first().fill(name);
    await page.getByRole('button', { name: watching ? '관전하기' : '들어가기', exact: true }).click();
    return page;
  }
  const b = await join('준호');
  const spectator = await join('관전자', true);
  const pages = [a, b, spectator];
  const point = (page, i) => page.locator(`[data-point="${i}"]`);
  const phase = (page, next) => page.locator(`[data-phase="${next}"]`).waitFor();
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const active = async () => Promise.any([a, b].map(async (page) => {
    await page.locator('main.my-turn .go-pass').waitFor({ timeout: 8000 });
    return page;
  }));
  await button(a, '게임 시작하기').tap();
  await Promise.all(pages.map((page) => phase(page, 'play')));
  for (const [index, i] of [1, 18, 9, 20, 11, 28, 70, 10, 19].entries()) {
    const page = await active();
    const cell = point(page, i);
    await cell.locator('xpath=self::*[@aria-disabled="false"]').waitFor();
    if (page === a) await cell.tap();
    else if (i % 9 > 0) {
      await point(page, i - 1).focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.evaluate(() => document.activeElement.dataset.point), String(i));
      await page.keyboard.press('Enter');
    } else await cell.click();
    await Promise.all(pages.map((client) => client.locator(`[data-point="${i}"][data-stone="${index % 2 + 1}"]`).waitFor()));
    if (index === 3) await a.setViewportSize({ width: 844, height: 390 });
  }
  const white = await active();
  assert.equal(await point(white, 10).getAttribute('data-stone'), '0');
  assert.equal(await point(white, 10).getAttribute('aria-disabled'), 'true');
  assert.equal(await spectator.locator('.go-point[aria-disabled="false"]').count(), 0);
  async function passTwice() {
    for (let i = 0; i < 2; i++) {
      const page = await active();
      const pass = button(page, '차례 넘기기');
      await pass.click();
      await pass.waitFor({ state: 'hidden' });
    }
    await Promise.all(pages.map((page) => phase(page, 'score')));
  }
  await passTwice();
  await point(a, 19).click();
  await point(spectator, 19).locator('xpath=self::*[@data-dead="true"]').waitFor();
  await button(a, '이 계가 확인하기').click();
  await a.locator('[data-confirm="true"]').waitFor();
  await b.reload();
  await phase(b, 'score');
  assert.equal(await point(b, 19).getAttribute('data-dead'), 'true');
  assert.equal(await b.locator('[data-confirm="true"]').count(), 1);
  await point(b, 19).click();
  await a.locator('[data-confirm="true"]').waitFor({ state: 'hidden' });
  await button(b, '계속 두기').click();
  await Promise.all(pages.map((page) => phase(page, 'play')));
  assert.equal(await point(await active(), 10).getAttribute('aria-disabled'), 'true');
  await passTwice();
  await a.setViewportSize({ width: 390, height: 844 });
  const rows = await a.locator('.go-point:nth-child(9n+1)').evaluateAll((points) =>
    points.map((cell) => cell.getBoundingClientRect().height));
  assert.equal(rows.length, 9);
  assert.ok(Math.max(...rows) - Math.min(...rows) < 1);
  if (process.env.QA_SHOTS) await a.screenshot({ path: `${process.env.QA_SHOTS}/go-nine-scoring.png` });
  await button(a, '이 계가 확인하기').tap();
  await b.locator('[data-confirm="true"]').waitFor();
  await button(b, '이 계가 확인하기').click();
  await Promise.all(pages.map((page) => page.getByRole('dialog', { name: '결과' }).waitFor()));
  const result = await a.locator('table.scores tbody tr').allTextContents();
  assert.ok(result.some((row) => row.includes('7.5')));
  console.log('Two players and spectator: touch, keyboard, rotation, ko, reconnect, dead marking, resume and final area score passed.');
} finally {
  await browser.close();
}
