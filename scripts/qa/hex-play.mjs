// Run with the local gateway on port 8099. QA_SHOTS can hold the end-of-round capture.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const browser = await chromium.launch({ executablePath: findChromium() });
try {
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    deviceScaleFactor: 3, reducedMotion: 'reduce',
  });
  const desktop = await browser.newPage({ reducedMotion: 'reduce' });
  await phone.goto(`${origin}/hex/`);
  await phone.getByPlaceholder('예: 민지').fill('민지');
  await phone.getByRole('button', { name: '방 만들기' }).tap();
  await phone.waitForURL(/\/r\/[A-Z0-9]+/);
  await desktop.goto(phone.url());
  await desktop.getByText('초대받았어요').waitFor();
  await desktop.locator('input').first().fill('준호');
  await desktop.getByRole('button', { name: '들어가기', exact: true }).click();
  await phone.getByRole('button', { name: '게임 시작하기' }).tap();
  await Promise.all([phone, desktop].map((page) => page.locator('.hex-board').waitFor()));

  const starter = await phone.locator('main.my-turn').count() ? phone : desktop;
  const second = starter === phone ? desktop : phone;
  async function place(page, index, color) {
    const target = page.locator(`[data-cell="${index}"]`);
    if (page === phone) await target.tap();
    else await target.click();
    await Promise.all([phone, desktop].map((client) => client.waitForFunction(
      ({ index, color }) => document.querySelector(`[data-cell="${index}"]`)?.dataset.color === String(color), { index, color },
    )));
  }

  await place(starter, 3, 0);
  await phone.setViewportSize({ width: 844, height: 390 });
  await second.getByRole('button', { name: '진영 바꾸기' }).click();
  await starter.locator('main.my-turn').waitFor();
  assert.equal(await second.locator('[data-cell="3"]').getAttribute('data-color'), '0');
  assert.equal(await second.locator('.hex-goals [data-color="0"]').innerText(), second === phone ? '주황 · 위아래 민지 (나)' : '주황 · 위아래 준호 (나)');

  const target = desktop.locator('[data-cell="1"]');
  await target.focus();
  await desktop.keyboard.press('ArrowRight');
  assert.equal(await desktop.evaluate(() => document.activeElement?.getAttribute('data-cell')), '2');

  for (let row = 0; row < 6; row++) {
    await place(starter, row * 7, 1);
    await place(second, (row + 1) * 7 + 3, 0);
  }
  await Promise.all([phone, desktop].map((page) => page.getByRole('dialog').waitFor()));
  assert.equal(await phone.locator('.hex-win').count(), 7);
  const peek = phone.getByRole('button', { name: '판 다시 보기' });
  await peek.tap();
  if (process.env.QA_SHOTS) await phone.screenshot({ path: `${process.env.QA_SHOTS}/hex-win.png` });
  console.log('Two seats verified swap, keyboard navigation, touch, rotation and the shared winning path.');
} finally {
  await browser.close();
}
