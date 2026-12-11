// Exercise one full match with independent clients and a spectator at each player count.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const browser = await chromium.launch({ executablePath: findChromium() });
try {
  for (const seats of [3, 4]) {
    const host = await browser.newPage({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    });
    await host.goto(`${origin}/oh-hell/`);
    await host.getByPlaceholder('예: 민지').fill('민지');
    await host.getByRole('button', { name: '방 만들기' }).tap();
    await host.waitForURL(/\/r\/[A-Z0-9]+/);
    const pages = [host];
    async function join(name, watching = false) {
      const page = await browser.newPage({ reducedMotion: 'reduce' });
      await page.goto(host.url());
      await page.getByText('초대받았어요').waitFor();
      await page.locator('input').first().fill(name);
      await page.getByRole('button', { name: watching ? '관전하기' : '들어가기', exact: true }).click();
      return page;
    }
    for (const name of ['준호', '지수', '은서'].slice(0, seats - 1)) pages.push(await join(name));
    const spectator = await join('구경', true);
    const clients = [...pages, spectator];
    const press = (page, button) => page === host ? button.tap() : button.click();
    const active = async (selector) => Promise.any(pages.map(async (page) => {
      await page.locator(selector).first().waitFor({ timeout: 15000 });
      return page;
    }));
    await host.getByRole('button', { name: '게임 시작하기' }).tap();
    const totals = new Map();
    const schedule = [1, 2, 3, 4, 3, 2, 1];
    for (const [round, size] of schedule.entries()) {
      await Promise.all(pages.map((page) => page.getByText(`내 손패 · ${size}장`, { exact: true }).waitFor()));
      await spectator.locator('[data-trump]').waitFor();
      assert.equal(await spectator.locator('.oh-hand').count(), 0);
      const trump = await host.locator('[data-trump]').getAttribute('data-trump');
      for (const page of clients) assert.equal(await page.locator('[data-trump]').getAttribute('data-trump'), trump);
      for (let i = 0; i < seats; i++) {
        const selector = '.oh-bidding button:enabled';
        const page = await active(selector);
        const button = i === 0 ? page.getByRole('button', { name: '1묶음', exact: true }) : page.locator(selector).first();
        if (i === seats - 1) {
          const forbidden = page.getByRole('button', { name: `${size - 1}묶음`, exact: true });
          assert.equal(await forbidden.isDisabled(), true);
        }
        if (round === 1 && i === seats - 1 && process.env.QA_SHOTS) {
          await page.screenshot({ path: `${process.env.QA_SHOTS}/bid-${seats}.png` });
        }
        await press(page, button);
        await page.locator('.oh-bidding').waitFor({ state: 'hidden' });
      }
      await host.locator('.oh-trick').waitFor();
      if (round === 0) {
        await host.reload();
        await host.locator('.oh-trick').waitFor();
        await host.getByText(`내 손패 · ${size}장`, { exact: true }).waitFor();
      }
      const bids = await host.locator('[data-bid]').evaluateAll((cells) => cells.map((cell) => Number(cell.dataset.bid)));
      assert.equal(bids.reduce((sum, bid) => sum + bid, 0), size === 1 ? 2 : 1);
      for (let i = 0; i < seats * size; i++) {
        const page = await active('.oh-hand button.playable');
        const hand = page.locator('.oh-hand');
        const count = await hand.locator('.pc').count();
        // 터치: 첫 번째 탭은 카드를 들어 올리고, 두 번째 탭에 낸다 (FanHand)
        const card = hand.locator('button.playable').first();
        const edge = { position: { x: 8, y: 24 } };
        if (page === host) { await card.tap(edge); await card.tap(edge); } else await card.click();
        await page.waitForFunction((remaining) => document.querySelectorAll('.oh-hand .pc').length === remaining, count - 1);
        if (round === 1 && i === 1) {
          await host.setViewportSize({ width: 844, height: 390 });
          if (process.env.QA_SHOTS) await host.screenshot({ path: `${process.env.QA_SHOTS}/play-${seats}.png` });
        }
      }
      await Promise.all(clients.map((page) => page.getByRole('dialog', { name: '결과' }).waitFor()));
      const rows = await host.locator('table.scores tbody tr').evaluateAll((entries) => entries.map((row) => [
        row.querySelector('th').lastChild.textContent.trim(),
        [...row.querySelectorAll('td')].map((cell) => Number(cell.textContent)),
      ]));
      let won = 0;
      for (const [name, [bid, taken, points, total]] of rows) {
        won += taken;
        assert.equal(points, bid === taken ? 10 + taken : 0);
        assert.equal(total, (totals.get(name) ?? 0) + points);
        totals.set(name, total);
      }
      assert.equal(won, size);
      if (round < schedule.length - 1) {
        await host.getByRole('button', { name: '다음 판 시작하기' }).tap();
        await host.getByRole('dialog', { name: '결과' }).waitFor({ state: 'hidden' });
      } else {
        await host.getByRole('button', { name: '대기실로 돌아가기' }).waitFor();
        if (process.env.QA_SHOTS) {
          await host.setViewportSize({ width: 390, height: 844 });
          await host.screenshot({ path: `${process.env.QA_SHOTS}/result-${seats}.png` });
        }
      }
    }
    console.log(`${seats} seats plus spectator: 7 rounds, last bid limit, touch, rotation, reconnect, per-round and total scores verified`);
    await Promise.all(clients.map((page) => page.close()));
  }
} finally {
  await browser.close();
}
