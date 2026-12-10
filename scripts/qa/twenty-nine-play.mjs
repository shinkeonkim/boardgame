// Verify the live four-seat contract, including private and public trump views.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const browser = await chromium.launch({ executablePath: findChromium() });
try {
  const host = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, reducedMotion: 'reduce' });
  const pages = [host];
  await host.goto(`${origin}/twenty-nine/`);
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
  await Promise.all(pages.map((page) => page.getByText('내 손패 · 4장').waitFor()));
  console.log('Four seats received their first packet.');
  const active = async (selector) => Promise.any(pages.map(async (page) => {
    await page.locator(`main.my-turn ${selector}`).first().waitFor({ timeout: 8000 });
    return page;
  }));
  const bid = 'button:has-text("입찰하기")';
  const pass = 'button:has-text("넘기기")';
  const bidder = await active(bid);
  await bidder.locator(bid).click();
  await bidder.locator(bid).waitFor({ state: 'hidden' });
  for (let i = 0; i < 3; i++) {
    const page = await active(pass);
    await page.locator(pass).click();
    await page.locator(pass).waitFor({ state: 'hidden' });
  }
  await bidder.locator('[data-choose-trump="2"]').click();
  await Promise.all(pages.map((page) => page.getByText('내 손패 · 8장').waitFor()));
  for (const page of pages) {
    assert.equal(await page.locator('[data-trump]').getAttribute('data-trump'), page === bidder ? '2' : 'hidden');
  }
  await spectator.locator('[data-trump="hidden"]').waitFor();
  assert.equal(await spectator.locator('.tn-hand').count(), 0);
  await host.setViewportSize({ width: 844, height: 390 });
  console.log('Trump visible only to the bidder.');
  const input = '.tn-hand button.playable, button:has-text("으뜸패 공개하기")';
  let revealed = false;
  for (let i = 0; i < 32; i++) {
    let page = await active(input);
    const reveal = page.getByRole('button', { name: '으뜸패 공개하기' });
    if (await reveal.isVisible()) {
      await reveal.click();
      await Promise.all([...pages, spectator].map((p) => p.locator('[data-trump="2"]').waitFor()));
      revealed = true;
      await host.locator('.tn-hand .pc-idx').first().waitFor({ state: 'visible' });
      if (process.env.QA_SHOTS) await host.screenshot({ path: `${process.env.QA_SHOTS}/trump.png` });
      page = await active('.tn-hand button.playable');
    }
    const hand = page.locator('.tn-hand');
    const count = await hand.locator('.pc').count();
    const card = hand.locator('button.playable').first();
    // 터치: 첫 번째 탭은 카드를 들어 올리고, 두 번째 탭에 낸다 (FanHand)
    if (page === host) { const edge = { position: { x: 8, y: 24 } }; await card.tap(edge); await card.tap(edge); }
    else await card.click();
    await page.waitForFunction((n) => document.querySelectorAll('.tn-hand .pc').length === n, count - 1);
  }
  assert.equal(revealed, true);
  await Promise.all([...pages, spectator].map((page) => page.getByRole('dialog', { name: '결과' }).waitFor()));
  const [a, b, c, d] = await host.locator('table.scores tbody tr td:first-of-type').allTextContents();
  assert.equal(a, b);
  assert.equal(c, d);
  assert.equal(Number(a) + Number(c), 29);
  console.log('Four players and a spectator verified bidding, private trump, public reveal, rotation, and 29-point scoring.');
} finally {
  await browser.close();
}
