// Play a two-seat match with a spectator and verify stage and board synchronization.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const browser = await chromium.launch({ executablePath: findChromium() });
try {
  const host = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, reducedMotion: 'reduce' });
  await host.goto(`${origin}/nine-mens-morris/`);
  await host.getByPlaceholder('예: 민지').fill('민지');
  await host.getByRole('button', { name: '방 만들기' }).tap();
  await host.waitForURL(/\/r\/[A-Z0-9]+/);
  async function join(name, watch = false) {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.goto(host.url());
    await page.getByText('초대받았어요').waitFor();
    await page.locator('input').first().fill(name);
    await page.getByRole('button', { name: watch ? '관전하기' : '들어가기', exact: true }).click();
    return page;
  }
  const guest = await join('준호');
  const observer = await join('관전', true);
  const pages = [host, guest, observer];
  const board = (page) => page.locator('.mm-board');
  const revision = (page, n) => page.locator(`.mm-board[data-revision="${n}"]`).waitFor();
  const stone = (page, id) => page.locator(`[data-point="${id}"]`);
  async function press(page, point) {
    const target = stone(page, point);
    if (page === host) await target.tap();
    else await target.press('Enter');
  }
  await host.getByRole('button', { name: '게임 시작하기' }).tap();
  await Promise.all(pages.map((page) => revision(page, 0)));
  await stone(guest, 0).focus();
  await guest.keyboard.press('ArrowRight');
  assert.equal(await guest.evaluate(() => document.activeElement.dataset.point), '1');
  const actions = [6, 11, 9, 3, 18, 12, 16, 22, 1, 13, 17, 11, 0, 14, 11, 5, 4, 10, 20,
    [18, 19], [20, 21], [19, 18], 22, [0, 7], [18, 19], [7, 0], [17, 18], [21, 22], [14, 15], [0, 7],
    [9, 17], 11, [22, 23], [15, 8], [3, 2], [8, 9], 23, [2, 3], [1, 0], [12, 11], [0, 1], 7,
    [13, 14], [9, 8], [3, 2], [1, 9], 2, [14, 15], [9, 1], [11, 21], [1, 9], 15];
  let captures = 0;
  let capturedScreen = false;
  for (const [i, action] of actions.entries()) {
    const seat = Number(await board(host).getAttribute('data-turn'));
    const page = pages[seat];
    const stage = await board(host).getAttribute('data-stage');
    if (Array.isArray(action)) {
      assert.equal(stage, 'slide');
      await press(page, action[0]);
      if (i === 19) {
        await host.setViewportSize({ width: 844, height: 390 });
        assert.equal(await stone(page, action[0]).getAttribute('aria-pressed'), 'true');
      }
      await press(page, action[1]);
    } else {
      if (stage === 'capture') {
        captures++;
        if (captures === 1) {
          await page.reload();
          await revision(page, i);
          assert.equal(await board(page).getAttribute('data-stage'), 'capture');
        }
        if (!capturedScreen && process.env.QA_SHOTS && page === host) {
          await host.screenshot({ path: `${process.env.QA_SHOTS}/morris-capture.png` });
          capturedScreen = true;
        }
      } else assert.equal(stage, 'place');
      await press(page, action);
    }
    await Promise.all(pages.map((client) => revision(client, i + 1)));
    const snapshot = (client) => client.locator('.mm-point').evaluateAll((cells) => cells.map((cell) => cell.dataset.stone));
    const observed = await snapshot(observer);
    for (const player of [host, guest]) assert.deepEqual(await snapshot(player), observed);
    assert.equal(await observer.locator('.mm-point[aria-disabled="false"]').count(), 0);
  }
  for (const page of pages) {
    await page.getByRole('dialog', { name: '결과' }).waitFor();
    await page.getByText('민지 님이 이겼어요!', { exact: true }).waitFor();
    assert.equal(await page.locator('.mm-point[data-stone="2"]').count(), 2);
  }
  console.log(`52 synchronized actions with ${captures} captures, keyboard, touch, resizing, capture reconnect and victory.`);
} finally {
  await browser.close();
}
