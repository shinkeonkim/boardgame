// Play a deterministic 28-move match with extra turns, captures, and a nonzero sweep.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const browser = await chromium.launch({ executablePath: findChromium() });
try {
  const host = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, reducedMotion: 'reduce' });
  await host.goto(`${origin}/kalah/`);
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
  await host.getByRole('button', { name: '게임 시작하기' }).tap();
  const revision = (page, n) => page.locator(`.kl-board[data-revision="${n}"]`).waitFor();
  await Promise.all(pages.map((page) => revision(page, 0)));
  assert.equal(await observer.locator('button.kl-pit').count(), 0);
  let captures = 0;
  let shot = false;
  const moves = [2, 3, 10, 5, 9, 1, 10, 4, 7, 5, 3, 11, 1, 12, 1, 9, 3, 10, 4, 7, 5, 7, 2, 11, 4, 7, 3, 12];
  for (const [i, pit] of moves.entries()) {
    const seat = Number(await host.locator('.kl-board').getAttribute('data-turn'));
    const page = pages[seat];
    const target = page.locator(`button[data-pit="${pit}"]`);
    if (page === host) await target.tap();
    else {
      await target.focus();
      await page.keyboard.press('Enter');
    }
    await Promise.all(pages.map((client) => revision(client, i + 1)));
    const publicBoard = await observer.locator('[data-count]').evaluateAll((cells) => cells.map((cell) => [Number(cell.dataset.pit), Number(cell.dataset.count)]));
    for (const player of pages.slice(0, 2)) {
      const board = await player.locator('[data-count]').evaluateAll((cells) => cells.map((cell) => [Number(cell.dataset.pit), Number(cell.dataset.count)]));
      assert.deepEqual(board.sort(), publicBoard.slice().sort());
    }
    if (i === 0) {
      assert.equal(await host.locator('.kl-board').getAttribute('data-extra'), 'true');
      assert.equal(await host.locator('.kl-board').getAttribute('data-turn'), '0');
      await host.reload();
      await revision(host, 1);
      assert.equal(await host.locator('.kl-board').getAttribute('data-extra'), 'true');
      await host.setViewportSize({ width: 844, height: 390 });
    }
    if (Number(await observer.locator('.kl-board').getAttribute('data-captured')) > 0) {
      captures++;
      if (!shot && process.env.QA_SHOTS) {
        await host.screenshot({ path: `${process.env.QA_SHOTS}/kalah-capture.png` });
        shot = true;
      }
    }
  }
  assert.equal(captures, 6);
  for (const page of pages) {
    await page.getByRole('dialog', { name: '결과' }).waitFor();
    assert.equal(await page.locator('.kl-board').getAttribute('data-swept'), '2,0');
    assert.equal(await page.locator('[data-store="0"] b').innerText(), '30개');
    assert.equal(await page.locator('[data-store="1"] b').innerText(), '18개');
    assert.equal(await page.locator('.kl-pit[data-count="0"]').count(), 12);
  }
  console.log('Two browser players and spectator: 28 moves, six captures, extra turn, reconnect, rotation and final sweep (30–18).');
} finally {
  await browser.close();
}
