// Drive 10 and 12 independent seats and inspect each client's Socket.IO room view.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const browser = await chromium.launch({ executablePath: findChromium() });
const roleIndex = new Map([['층 배치', 0], ['봉인 검사', 1], ['운반 기록', 2]]);
function listen(page) {
  const frames = [];
  page.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => {
    if (typeof payload !== 'string' || !payload.startsWith('42["room",')) return;
    const [, room] = JSON.parse(payload.slice(2));
    if (room.game) frames.push(room);
  }));
  return frames;
}
try {
  for (const seats of [10, 12]) {
    const host = await browser.newPage({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
      deviceScaleFactor: 3, reducedMotion: 'reduce',
    });
    const pages = [host];
    const frames = [listen(host)];
    await host.goto(`${origin}/archive-clues/`);
    await host.getByPlaceholder('예: 민지').fill('조사원 01');
    await host.getByRole('button', { name: '방 만들기' }).tap();
    await host.waitForURL(/\/r\/[A-Z0-9]+/);
    for (let i = 1; i <= seats; i++) {
      const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' });
      pages.push(page);
      frames.push(listen(page));
      await page.goto(host.url());
      await page.getByText('초대받았어요').waitFor();
      await page.locator('input').first().fill(i === seats ? '관전자' : `조사원 ${String(i + 1).padStart(2, '0')}`);
      await page.getByRole('button', { name: i === seats ? '관전하기' : '들어가기', exact: true }).click();
    }
    const spectator = pages.at(-1);
    const actors = pages.slice(0, seats);
    const submit = (page, button) => page === host ? button.tap() : button.click();
    const progress = (page, value) => page.locator(`[data-progress="${value}"]`).waitFor();
    async function actor(selector) {
      return Promise.any(actors.map(async (page) => {
        await page.locator(`main.my-turn ${selector}`).first().waitFor({ timeout: 20000 });
        return page;
      }));
    }
    assert.equal(await host.getByText('관전자에게 패 보여 주기', { exact: true }).count(), 0);
    await host.getByRole('button', { name: '게임 시작하기' }).tap();
    await Promise.all(actors.map((page) => page.getByRole('region', { name: '내 단서' }).waitFor()));
    await progress(spectator, 0);
    assert.equal(await spectator.getByRole('region', { name: '내 단서' }).count(), 0);

    const usedRoles = new Set();
    let answer = 0;
    for (let i = 0; i < seats; i++) {
      const page = await actor('.ac-note button:enabled');
      const role = roleIndex.get(await page.locator('.ac-private h2 span').innerText());
      const original = role !== undefined && !usedRoles.has(role);
      if (original) {
        usedRoles.add(role);
        const clue = await page.locator('[data-clue="original"]').innerText();
        if (/위층|원형|야간/.test(clue)) answer |= 1 << role;
      }
      if (usedRoles.size === 3 && !original) {
        assert.equal(await page.getByRole('button', { name: '원본 공개하기' }).isDisabled(), true);
      }
      await submit(page, page.getByRole('button', { name: original ? '원본 공개하기' : '요약 공개하기' }));
      await page.locator('.ac-note button').first().waitFor({ state: 'hidden' });
      if (i === 0) {
        const before = await host.locator('[data-clue]').allTextContents();
        await host.reload();
        await host.getByRole('region', { name: '내 단서' }).waitFor();
        assert.deepEqual(await host.locator('[data-clue]').allTextContents(), before);
        await host.setViewportSize({ width: 844, height: 390 });
        await progress(host, 1);
        if (process.env.QA_SHOTS) await host.screenshot({ path: `${process.env.QA_SHOTS}/clues-${seats}.png` });
      }
    }
    await host.locator('[data-phase="vote"]').waitFor();
    assert.equal(usedRoles.size, 3);
    assert.equal(await host.locator('[data-posted]').count(), seats);

    // Exercise the exact majority and one below it in separate rooms.
    const needed = Math.floor(seats / 2) + 1;
    const correct = seats === 10 ? needed : needed - 1;
    for (let i = 0; i < seats; i++) {
      const page = await actor('.ac-boxes button');
      const box = i < correct ? answer : (answer + 1) % 8;
      await submit(page, page.locator('.ac-boxes button').nth(box));
      await submit(page, page.getByRole('button', { name: '지목하기', exact: false }));
      await page.locator(`[data-my-vote="${box}"]`).waitFor();
      if (i === 0) {
        await page.reload();
        await page.locator(`[data-my-vote="${box}"]`).waitFor();
        assert.equal(await spectator.locator('[data-my-vote]').count(), 0);
      }
    }
    await Promise.all(pages.map((page) => page.getByRole('dialog', { name: '결과' }).waitFor()));
    for (const [i, history] of frames.entries()) {
      assert.ok(history.length >= seats * 2);
      for (const room of history) {
        const state = room.game;
        assert.equal(state.answer, undefined);
        assert.equal(state.dossiers, undefined);
        assert.equal(state.ballots, undefined);
        assert.equal(state.results.length, state.status === 'match-over' ? 1 : 0);
        if (i === seats) {
          assert.equal(state.privateClues, null);
          assert.equal(state.myVote, null);
          assert.equal(room.following, null);
        } else {
          assert.deepEqual(Object.keys(state.privateClues).sort(), ['original', 'summary']);
          const me = room.members.find((member) => member.id === room.you);
          assert.equal(state.myVote !== null, state.voted[me.seat]);
        }
      }
    }
    assert.equal(Number(await spectator.locator('[data-answer]').getAttribute('data-answer')), answer);
    const tally = await spectator.locator('[data-tally]').evaluateAll((items) => items.map((item) => Number(item.dataset.tally)));
    assert.equal(tally[answer], correct);
    assert.equal(tally.reduce((sum, votes) => sum + votes, 0), seats);
    await host.getByText(seats === 10 ? '기록을 찾았어요!' : '기록을 찾지 못했어요', { exact: true }).waitFor();
    await host.setViewportSize({ width: 390, height: 844 });
    if (process.env.QA_SHOTS) await host.screenshot({ path: `${process.env.QA_SHOTS}/result-${seats}.png` });
    console.log(`${seats} seats plus spectator: private frames, publication budget, reconnect, mobile rotation, final vote ${correct}/${needed} verified`);
    await Promise.all(pages.map((page) => page.close()));
  }
} finally {
  await browser.close();
}
