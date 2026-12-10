// Complete each match with independent seats and a public spectator.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const browser = await chromium.launch({ executablePath: findChromium() });
const seatName = (i) => `참가자 ${String(i + 1).padStart(2, '0')}`;
try {
  for (const seats of [10, 12]) {
    const host = await browser.newPage({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
      deviceScaleFactor: 3, reducedMotion: 'reduce',
    });
    const players = new Map([[seatName(0), host]]);
    await host.goto(`${origin}/cuckoo/`);
    await host.getByPlaceholder('예: 민지').fill(seatName(0));
    await host.getByRole('button', { name: '방 만들기' }).tap();
    await host.waitForURL(/\/r\/[A-Z0-9]+/);
    async function join(name, watching = false) {
      const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' });
      await page.goto(host.url());
      await page.getByText('초대받았어요').waitFor();
      await page.locator('input').first().fill(name);
      await page.getByRole('button', { name: watching ? '관전하기' : '들어가기', exact: true }).click();
      return page;
    }
    for (let i = 1; i < seats; i++) players.set(seatName(i), await join(seatName(i)));
    const spectator = await join('관전자', true);
    const clients = [...players.values(), spectator];
    const press = (page, button) => page === host ? button.tap() : button.click();
    const board = (page) => page.locator('.ck-board');
    const current = '[data-turn="true"]';
    const dialog = (page) => page.getByRole('dialog', { name: '결과' });
    const lives = (page) => board(page).locator('[data-live]').evaluateAll((rows) => rows.map((row) => Number(row.dataset.live)));
    await host.getByRole('button', { name: '게임 시작하기' }).tap();
    await Promise.all([...players.values()].map((page) => page.locator('[data-own]').waitFor()));
    await board(spectator).waitFor();
    assert.equal(await spectator.locator('[data-face]').count(), 0);
    assert.equal(await spectator.locator('[data-own]').count(), 0);

    let finished = false;
    let moves = 0;
    let rounds = 0;
    for (let round = 1; round <= 3 * seats - 1 && !finished; round++) {
      rounds = round;
      await host.locator(`.ck-board[data-round="${round}"][data-status="playing"]`).waitFor();
      const before = await lives(host);
      const active = before.flatMap((life, seat) => life ? [seat] : []);
      const visited = new Set();
      for (let i = 0; i < active.length; i++) {
        const row = host.locator(current);
        const seat = Number(await row.getAttribute('data-seat'));
        assert.ok(active.includes(seat) && !visited.has(seat));
        visited.add(seat);
        const name = await row.locator(':scope > b').innerText();
        const page = players.get(name);
        if (round === 1 && i === 1) {
          const old = await page.locator('[data-own]').getAttribute('data-own');
          await page.reload();
          assert.equal(await page.locator('[data-own]').getAttribute('data-own'), old);
          await host.setViewportSize({ width: 844, height: 390 });
          if (process.env.QA_SHOTS) await host.screenshot({ path: `${process.env.QA_SHOTS}/play-${seats}.png` });
        }
        const title = round === 1 ? /카드 바꾸기|덱에서 바꾸기/ : '카드 유지하기';
        await press(page, page.getByRole('button', { name: title }));
        await host.locator(`${current}[data-seat="${seat}"]`).waitFor({ state: 'hidden' });
        moves++;
      }
      await dialog(spectator).waitFor();
      await dialog(host).waitFor();
      const shown = await board(spectator).locator('[data-live]').evaluateAll((rows) =>
        rows.map((row) => Number(row.querySelector('[data-face]')?.dataset.face ?? 0)));
      assert.equal(shown.filter(Boolean).length, active.length);
      const minimum = Math.min(...shown.filter(Boolean));
      const next = before.map((life, seat) => life - Number(shown[seat] === minimum));
      const actual = await lives(spectator);
      assert.deepEqual(actual, next.some(Boolean) ? next : before);
      finished = (await board(spectator).getAttribute('data-status')) === 'match-over';
      if (finished) {
        await Promise.all(clients.map((page) => dialog(page).waitFor()));
        await host.getByRole('button', { name: '대기실로 돌아가기' }).waitFor();
        assert.ok(next.filter(Boolean).length <= 1);
        await host.setViewportSize({ width: 390, height: 844 });
        if (process.env.QA_SHOTS) await host.screenshot({ path: `${process.env.QA_SHOTS}/result-${seats}.png` });
      } else {
        await host.getByRole('button', { name: '다음 판 시작하기' }).tap();
        await dialog(host).waitFor({ state: 'hidden' });
      }
    }
    assert.ok(finished);
    console.log(`${seats} players and spectator: ${rounds} rounds, ${moves} turns; reconnect, rotation, stock swap, elimination and finish verified`);
    await Promise.all(clients.map((page) => page.close()));
  }
} finally {
  await browser.close();
}
