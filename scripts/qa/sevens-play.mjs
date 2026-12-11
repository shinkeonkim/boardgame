// Verify a complete Sevens game with three and four seats and a spectator.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const browser = await chromium.launch({ executablePath: findChromium() });
try {
  for (const seats of [3, 4]) {
      const host = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, reducedMotion: 'reduce' });
      const pages = [host];
      await host.goto(`${origin}/sevens/`);
      await host.getByPlaceholder('예: 민지').fill('민지');
      await host.getByRole('button', { name: '방 만들기' }).tap();
      await host.waitForURL(/\/r\/[A-Z0-9]+/);
      for (const name of ['준호', '지수', '은서'].slice(0, seats - 1)) {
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

      await spectator.locator('.sv-board').waitFor();
      assert.equal(await spectator.locator('.sv-hand').count(), 0);
      await Promise.all(pages.map((page) => page.locator('.sv-hand .pc').first().waitFor()));
      const counts = await Promise.all(pages.map((page) => page.locator('.sv-hand .pc').count()));
      assert.deepEqual(counts.sort(), seats === 3 ? [17, 17, 18] : [13, 13, 13, 13]);

      const result = host.getByRole('dialog', { name: '결과' });
      let passes = 0;
      for (let step = 0; step < 52 * seats && !(await result.isVisible()); step++) {
        // 마지막 카드 뒤 결과 창이 뜨기까지 잠깐 걸릴 수 있다: 결과 창이 먼저 뜨면 끝
        const page = await Promise.any([...pages.map(async (client) => {
          await client.locator('main.my-turn :is(.sv-hand button.playable, .action-row button)').first().waitFor({ timeout: 10000 });
          return client;
        }), result.waitFor({ timeout: 10000 }).then(() => null)]);
        if (!page) break;
        const card = page.locator('.sv-hand button.playable').first();
        const hasCard = await card.isVisible();
        const button = hasCard ? card : page.getByRole('button', { name: '넘기기', exact: true });
        const oldCount = await page.locator('.sv-hand .pc').count();
        if (!hasCard) passes++;
        // 터치: 손패 카드는 첫 번째 탭에 들어 올리고 두 번째 탭에 낸다 (FanHand) · 넘기기는 한 번
        const edge = { position: { x: 8, y: 24 } };
        if (page === host && hasCard) { await button.tap(edge); await button.tap(edge); }
        else if (page === host) await button.tap();
        else await button.click();
        await page.waitForFunction(() => !document.querySelector('main.my-turn .sv-hand button.playable, main.my-turn .action-row button'));
        assert.equal(await page.locator('.sv-hand .pc').count(), oldCount - Number(hasCard));
        if (step === 5) {
          await host.setViewportSize({ width: 844, height: 390 });
          if (process.env.QA_SHOTS) await host.screenshot({ path: `${process.env.QA_SHOTS}/sevens-${seats}.png` });
        }
      }
      await Promise.all([...pages, spectator].map((page) => page.getByRole('dialog', { name: '결과' }).waitFor()));
      const remaining = await host.locator('table.scores tbody tr td:first-of-type').allTextContents();
      assert.equal(remaining.map(Number).filter((count) => count === 0).length, 1);
      console.log(`${seats} seats plus spectator verified deal, touch, rotation and finish with ${passes} forced passes`);
      await Promise.all([...pages, spectator].map((page) => page.close()));
  }
} finally {
  await browser.close();
}
