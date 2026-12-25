// 벌레 몰이 실제 화면 QA: 봇과 함께 판을 끝까지 (굴리기 · 문 고르기 · 미리 보기 · 방향 바꾸기 · 돌리기 → 결과),
// 휴대폰 터치, 여러 화면 크기(가로 넘침 · 페이지 세로 스크롤 0), 콘솔 오류 0.
//   QA_ORIGIN=http://localhost:8099 QA_SHOTS=폴더 node scripts/qa/bug-run-play.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const origin = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const shots = process.env.QA_SHOTS;
const browser = await chromium.launch({ executablePath: findChromium() });
const errors = [];
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/bug-run-${name}.png` });

async function open(opts, bots, preset) {
  const page = await browser.newPage({ locale: 'ko-KR', ...opts });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${origin}/bug-run/`);
  await page.getByPlaceholder('예: 민지').fill('민지');
  await page.getByRole('button', { name: '방 만들기' }).click();
  await page.waitForSelector('text=빈자리에 봇 넣기');
  for (let i = 0; i < bots; i++) {
    await page.click('button.bot-btn:has-text("보통")');
    await page.waitForTimeout(150);
  }
  if (preset) await page.getByRole('button', { name: preset }).first().click();
  await page.getByRole('button', { name: '게임 시작하기' }).click();
  await page.locator('.br-board').first().waitFor();
  return page;
}

async function noOverflow(page, label) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, sh: document.documentElement.scrollHeight, h: innerHeight }));
  assert.ok(m.sw <= m.w + 1, `${label}: 가로 넘침 ${m.sw} > ${m.w}`);
  assert.ok(m.sh <= m.h + 1, `${label}: 페이지 세로 스크롤 ${m.sh} > ${m.h}`);
}

const over = (page) => page.getByRole('dialog', { name: '결과' }).count();
/** 내 차례 한 번: 굴리기 → 빛나는 문 고르기(미리 보기 확인) → 방향 바꿔 보기 → 돌리기. 돌렸으면 true */
async function myTurn(page, { tap = false, check = false } = {}) {
  const roll = page.locator('.br-roll');
  await Promise.race([roll.waitFor({ timeout: 60000 }), page.getByRole('dialog', { name: '결과' }).waitFor({ timeout: 60000 })]);
  if (await over(page)) return false;
  const n0 = await page.locator('.br-gate.can').count();
  assert.equal(n0, 0, '굴리기 전에는 고를 문이 없다');
  tap ? await roll.tap() : await roll.click();
  const can = page.locator('.br-gate.can');
  await can.first().waitFor({ timeout: 8000 });
  const face = await page.locator('.turn-banner .br-die, .br-die').first().getAttribute('data-face');
  const count = await can.count();
  // 무늬 문은 4개, 아무 문(★)이면 16개
  assert.equal(count, face === 'any' ? 16 : 4, `${face} 면이면 고를 문 수`);
  const gate = can.nth(Math.floor(Math.random() * count));
  tap ? await gate.tap() : await gate.click();
  await page.locator('.br-gate.picked').waitFor();
  assert.equal(await page.locator('.br-path.strong, .br-path.mine, .br-path.theirs').count(), 1, '문을 고르면 진한 미리 보기 길');
  if (check) {
    // 반시계로 바꾸면 미리 보기가 바뀔 수 있다 (같을 수도 있으니 버튼 상태만 확인)
    await page.getByRole('button', { name: '↺ 반시계' }).hover();
    assert.equal(await page.getByRole('button', { name: '↺ 반시계' }).getAttribute('aria-pressed'), 'true');
    await shot(page, 'picked');
  }
  const before = await page.locator('.br-board').first().getAttribute('aria-label');
  const turnCount = await page.evaluate(() => document.querySelector('.ticker, [class*=ticker]')?.textContent ?? '');
  const go = page.getByRole('button', { name: /돌리기$/ });
  tap ? await go.tap() : await go.click();
  // 돌린 뒤: 고른 문이 풀리고 고를 문이 사라진다
  await page.waitForFunction(() => !document.querySelector('.br-gate.picked') && !document.querySelector('.br-gate.can'), null, { timeout: 5000 });
  void before; void turnCount;
  return true;
}

try {
  // 1) PC 4명(봇 3) — 기본 설정으로 몇 차례, 그다음 빠른 게임으로 끝까지
  const pc = await open({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2 }, 3);
  assert.equal(await pc.locator('.br-trap').count(), 4, '4명이면 함정 4곳');
  assert.equal(await pc.locator('.br-closed').count(), 0);
  assert.equal(await pc.locator('.br-gate').count(), 16);
  await shot(pc, 'start');
  await noOverflow(pc, 'PC 시작');
  let turns = 0;
  for (let i = 0; i < 4; i++) if (await myTurn(pc, { check: i === 1 })) turns++;
  // 벌레가 기어간 뒤 (봇 차례 진행 중)
  await pc.waitForTimeout(1200);
  await shot(pc, 'mid');
  console.log(`PC 4명: 내 차례 ${turns}번 · 굴리기→문 고르기→미리 보기→돌리기 확인`);
  await pc.close();

  // 2) 빠른 게임(12칸 · 토큰 3개) 2명으로 결과 창까지
  const quick = await open({ viewport: { width: 1366, height: 768 } }, 1, '빠른 게임');
  assert.equal(await quick.locator('.br-trap').count(), 2, '2명이면 함정 2곳');
  assert.equal(await quick.locator('.br-closed').count(), 2, '남는 귀퉁이 2곳은 막힘');
  let mine = 0;
  for (let i = 0; i < 60 && !(await over(quick)); i++) if (await myTurn(quick)) mine++;
  await quick.getByRole('dialog', { name: '결과' }).waitFor({ timeout: 30000 });
  await shot(quick, 'result');
  const head = await quick.getByRole('dialog', { name: '결과' }).textContent();
  assert.match(head, /(벌레를 가장 많이 잡았어요|공동 1등)/);
  console.log(`빠른 게임 2명: 내 차례 ${mine}번 뒤 결과 창 (${head.match(/[^\s]+ 님[^!]*!/)?.[0]})`);
  await quick.close();

  // 3) 휴대폰 터치 3명
  const phone = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 2);
  assert.equal(await phone.locator('.br-closed').count(), 1, '3명이면 막힌 귀퉁이 1곳');
  await noOverflow(phone, '휴대폰 시작');
  let tapped = 0;
  for (let i = 0; i < 2; i++) if (await myTurn(phone, { tap: true })) tapped++;
  await phone.waitForTimeout(800);
  await shot(phone, 'phone');
  console.log(`휴대폰 3명: 탭으로 ${tapped}번 돌리기 확인`);
  await phone.close();

  // 4) 여러 화면 크기
  const sizes = [[1920, 1080], [1366, 768], [820, 1180], [390, 844, true], [844, 390, true]];
  for (const [w, h, mobile] of sizes) {
    const p = await open({ viewport: { width: w, height: h }, isMobile: !!mobile, hasTouch: !!mobile, deviceScaleFactor: mobile ? 3 : 1 }, 1);
    await p.waitForTimeout(600);
    await noOverflow(p, `${w}×${h}`);
    const b = await p.locator('.br-board').first().boundingBox();
    assert.ok(b && b.width >= Math.min(w, h) * 0.45, `${w}×${h}: 판이 너무 작다 (${Math.round(b?.width ?? 0)}px)`);
    if (w === 844) await shot(p, 'landscape');
    await p.close();
  }
  console.log(`화면 크기 ${sizes.map(([w, h]) => `${w}×${h}`).join(' · ')}: 넘침·스크롤 없음, 판 크기 충분`);
  assert.deepEqual(errors, [], '콘솔 오류');
  console.log('콘솔 오류 없음');
} finally {
  await browser.close();
}
