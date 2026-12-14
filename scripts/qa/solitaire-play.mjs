// 솔리테어 실제 화면 QA: 혼자 한 판(누르기 · 끌어다 놓기 · 더미 넘기기 · 끝내기 → 결과),
// 2명 + 관전자(같은 패 · 서로의 판 숨김 · 관전자 판 고르기), 여러 화면 크기(가로 넘침 · 페이지 세로 스크롤 0).
//   QA_ORIGIN=http://localhost:8099 QA_SHOTS=폴더 node scripts/qa/solitaire-play.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const shots = process.env.QA_SHOTS;
const browser = await chromium.launch({ executablePath: findChromium() });
const errors = [];
const open = async (opts = {}) => {
  const page = await browser.newPage({ reducedMotion: 'reduce', ...opts });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return page;
};
const felt = (page) => page.locator('.sl-felt').innerHTML();
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/solitaire-${name}.png` });

/** 움직일 수 있는 카드를 눌러 고르고, 빛나는 곳을 눌러 옮긴다. 놓을 곳이 없으면 더미를 넘긴다. 판이 바뀌었는지 돌려준다 */
const seen = new Set();
async function step(page, { drag = false } = {}) {
  const before = await felt(page);
  const labels = await page.locator('main .sl-card.can').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  for (const name of labels) {
    const card = page.locator(`main .sl-card[aria-label="${name}"]`).first();
    await card.click({ position: { x: 10, y: 10 } });
    // 기초 더미가 빛나면 그쪽 먼저 (줄 사이를 왔다 갔다 하지 않게), 이미 옮겨 본 카드는 줄로 다시 옮기지 않는다
    const found = page.locator('.sl-found.target').first();
    const label = name;
    const target = (await found.count()) ? found : page.locator('.sl-pile.target').first();
    if (!(await target.count()) || (!(await found.count()) && seen.has(label))) {
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('.sl-card.picked'));
      continue;
    }
    seen.add(label);
    if (drag) {
      const id = await card.getAttribute('aria-label');
      const zone = await target.evaluate((el) => el.getAttribute('data-drop'));
      const a = await card.boundingBox();
      const b = await target.boundingBox();
      await page.mouse.move(a.x + 10, a.y + 10);
      await page.mouse.down();
      await page.mouse.move(a.x + 40, a.y + 40, { steps: 4 });
      assert.equal(await page.locator('body > .sl-ghost').count(), 1, '끌면 손에 든 카드가 보인다');
      await page.mouse.move(b.x + b.width / 2, b.y + Math.min(b.height / 2, 60), { steps: 6 });
      await page.mouse.up();
      // 끌어다 놓기 성공 = 손에 든 카드가 사라지고, 서버가 받아 그 카드가 놓은 곳(data-drop)에 들어감
      await page.waitForFunction(([label, z]) => [...document.querySelectorAll(`[data-drop="${z}"] .sl-card`)].some((c) => c.getAttribute('aria-label') === label), [id, zone], { timeout: 5000 });
      assert.equal(await page.locator('body > .sl-ghost').count(), 0, '놓은 뒤 손에 든 카드가 남지 않는다');
      return 'drag';
    } else await target.click({ position: { x: 8, y: 8 } });
    await page.waitForFunction((old) => document.querySelector('.sl-felt')?.innerHTML !== old, before, { timeout: 5000 });
    return 'move';
  }
  // 고른 것 풀기 (빈 곳 누르기) 뒤 더미 넘기기
  const stock = page.locator('.sl-stock');
  if (!(await page.locator('.sl-stock .sl-recycle').count()) || (await stock.textContent()).includes('↻')) {
    await stock.click();
    try {
      await page.waitForFunction((old) => document.querySelector('.sl-felt')?.innerHTML !== old, before, { timeout: 3000 });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

async function finish(page) {
  await page.getByRole('button', { name: '끝내기', exact: true }).click();
  await page.locator('.confirm-close').getByRole('button', { name: '끝내기', exact: true }).click();
}

async function noOverflow(page, label) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, sh: document.documentElement.scrollHeight, h: innerHeight }));
  assert.ok(m.sw <= m.w + 1, `${label}: 가로 넘침 ${m.sw} > ${m.w}`);
  assert.ok(m.sh <= m.h + 1, `${label}: 페이지 세로 스크롤 ${m.sh} > ${m.h}`);
}

try {
  // 1) 혼자 한 판
  const solo = await open({ viewport: { width: 1366, height: 768 } });
  await solo.goto(`${origin}/solitaire/`);
  await solo.getByPlaceholder('예: 민지').fill('민지');
  await solo.getByRole('button', { name: '방 만들기' }).click();
  await solo.waitForURL(/\/r\/[A-Z0-9]+/);
  await solo.getByRole('button', { name: '게임 시작하기' }).click();
  await solo.locator('.sl-felt').waitFor();
  assert.equal(await solo.locator('.sl-pile').count(), 7);
  assert.equal((await solo.locator('.sl-count').textContent()).trim(), '24');
  await shot(solo, 'start');
  // 안 되는 곳을 누르면 이유를 알려 준다
  const anyCard = solo.locator('.sl-pile .sl-card:not(.down)').first();
  await anyCard.click({ position: { x: 10, y: 10 } });
  let moved = 0;
  let dragged = false;
  let idle = 0;
  for (let i = 0; i < 160 && idle < 30; i++) {
    const ok = await step(solo, { drag: !dragged && i > 0 });
    if (ok) {
      moved++;
      idle = 0;
      if (ok === 'drag') dragged = true;
    } else idle++;
    if (i === 20) await shot(solo, 'mid');
  }
  assert.ok(moved >= 20, `혼자 한 판에서 ${moved}번만 움직였다`);
  const placed = Number((await solo.locator('.turn-banner, [class*=banner]').first().textContent()).match(/(\d+)\/52/)?.[1] ?? 0);
  await finish(solo);
  await solo.getByRole('dialog', { name: '결과' }).waitFor();
  await shot(solo, 'result');
  console.log(`혼자: ${moved}번 움직임 · 끌어다 놓기 ${dragged ? '확인' : '없음'} · 끝낼 때 ${placed}장 올림 → 결과 창`);
  assert.ok(dragged, '끌어다 놓기를 한 번도 확인하지 못했다');
  await solo.close();

  // 2) 2명 + 관전자: 같은 패, 서로의 판은 안 보임, 관전자는 판을 골라 본다
  const host = await open({ viewport: { width: 1920, height: 1080 } });
  await host.goto(`${origin}/solitaire/`);
  await host.getByPlaceholder('예: 민지').fill('민지');
  await host.getByRole('button', { name: '방 만들기' }).click();
  await host.waitForURL(/\/r\/[A-Z0-9]+/);
  const guest = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  await guest.goto(host.url());
  await guest.getByText('초대받았어요').waitFor();
  await guest.locator('input').first().fill('준호');
  await guest.getByRole('button', { name: '들어가기', exact: true }).click();
  const spec = await open({ viewport: { width: 1366, height: 768 } });
  await spec.goto(host.url());
  await spec.getByText('초대받았어요').waitFor();
  await spec.locator('input').first().fill('구경');
  await spec.getByRole('button', { name: '관전하기' }).click();
  await host.getByRole('button', { name: '게임 시작하기' }).click();
  await Promise.all([host, guest, spec].map((p) => p.locator('.sl-felt').waitFor()));
  const tops = async (p) => p.locator('.sl-pile').evaluateAll((els) => els.map((e) => e.lastElementChild?.getAttribute('aria-label')));
  assert.deepEqual(await tops(guest), await tops(host), '모두 같은 패');
  assert.equal(await spec.locator('.sl-watch [role=tab]').count(), 2);
  await host.locator('.sl-stock').click();
  await host.waitForFunction(() => document.querySelector('.sl-count')?.textContent?.trim() === '23');
  assert.equal((await guest.locator('.sl-count').textContent()).trim(), '24', '남의 더미 넘기기는 내 판에 영향 없음');
  await spec.locator('.sl-watch [role=tab]').nth(0).click();
  await spec.waitForFunction(() => document.querySelector('.sl-count')?.textContent?.trim() === '23');
  assert.equal(await spec.locator('main .sl-card.can').count(), 0, '관전자는 움직일 카드가 없다');
  for (let i = 0; i < 6; i++) await step(guest);
  // 휴대폰은 실제 터치(tap)로: 더미 넘기기, 카드 두 번 탭해 보내기
  const left = Number((await guest.locator('.sl-count').textContent()).trim());
  await guest.locator('.sl-stock').tap();
  if (left) await guest.waitForFunction((n) => Number(document.querySelector('.sl-count')?.textContent?.trim()) === n - 1, left);
  const tappable = await guest.locator('main .sl-card.can').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  let tapped = false;
  for (const name of tappable) {
    const before = await felt(guest);
    const c = guest.locator(`main .sl-card[aria-label="${name}"]`).first();
    await c.tap({ position: { x: 8, y: 8 } });
    if (!(await guest.locator('.sl-pile.target, .sl-found.target').count())) continue;
    await c.tap({ position: { x: 8, y: 8 } });
    await guest.waitForFunction((old) => document.querySelector('.sl-felt')?.innerHTML !== old, before);
    tapped = true;
    break;
  }
  console.log(`휴대폰 터치: 더미 넘기기 확인 · 두 번 탭 보내기 ${tapped ? '확인' : '(놓을 곳 없는 판이라 건너뜀)'}`);
  await shot(host, 'two-wide');
  await shot(guest, 'two-phone');
  await shot(spec, 'spectator');
  await finish(host);
  await host.getByText('준호 님을 기다려요').waitFor();
  await finish(guest);
  await Promise.all([host, guest, spec].map((p) => p.getByRole('dialog', { name: '결과' }).waitFor()));
  console.log('2명 + 관전자: 같은 패 · 판 분리 · 관전자 판 고르기 · 둘 다 끝내기 → 결과 창');

  // 3) 화면 크기: 넘침 없이 판 전체가 보이는지
  await host.getByRole('button', { name: /다음 판|한 판 더|대기실로/ }).first().waitFor();
  for (const p of [guest, spec]) await p.close();
  const sizes = [[1920, 1080], [1366, 768], [820, 1180], [390, 844, true], [844, 390, true]];
  for (const [w, h, mobile] of sizes) {
    const p = await open({ viewport: { width: w, height: h }, isMobile: !!mobile, hasTouch: !!mobile, deviceScaleFactor: mobile ? 3 : 1 });
    await p.goto(`${origin}/solitaire/`);
    await p.getByPlaceholder('예: 민지').fill('크기');
    await p.getByRole('button', { name: '방 만들기' }).click();
    await p.waitForURL(/\/r\/[A-Z0-9]+/);
    await noOverflow(p, `${w}×${h} 대기실`);
    await p.getByRole('button', { name: '게임 시작하기' }).click();
    await p.locator('.sl-felt').waitFor();
    for (let i = 0; i < 8; i++) await step(p);
    await noOverflow(p, `${w}×${h} 게임`);
    // 일곱 줄 맨 아래 카드가 판 안에 보이는지
    const ok = await p.evaluate(() => {
      const f = document.querySelector('.sl-felt').getBoundingClientRect();
      return [...document.querySelectorAll('.sl-pile .sl-card:last-child')].every((c) => c.getBoundingClientRect().bottom <= f.bottom + 2);
    });
    assert.ok(ok, `${w}×${h}: 줄 카드가 판 밖으로 나감`);
    await shot(p, `${w}x${h}`);
    await p.close();
  }
  console.log(`화면 크기 ${sizes.map(([w, h]) => `${w}×${h}`).join(' · ')}: 넘침·스크롤 없음`);
  assert.deepEqual(errors, [], `콘솔 오류: ${errors.join(' | ')}`);
  console.log('콘솔 오류 없음');
} finally {
  await browser.close();
}
