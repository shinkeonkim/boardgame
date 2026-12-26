// 벌레 몰이 실제 화면 QA (실시간): 아무도 안 둬도 벌레가 계속 돌아다니고(미끄러지듯), 갈림길에서 매번 다른 쪽으로 가는지,
// 굴리기 → 빛나는 문 누르기 = 바로 돌아감, 방장·관전자 화면의 벌레가 같은 자리, 봇과 함께 결과 창까지,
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

async function page(opts) {
  const p = await browser.newPage({ locale: 'ko-KR', ...opts });
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return p;
}

async function open(opts, bots, preset) {
  const p = await page(opts);
  await p.goto(`${origin}/bug-run/`);
  await p.getByPlaceholder('예: 민지').fill('민지');
  await p.getByRole('button', { name: '방 만들기' }).click();
  await p.waitForSelector('text=빈자리에 봇 넣기');
  for (let i = 0; i < bots; i++) {
    await p.click('button.bot-btn:has-text("보통")');
    await p.waitForTimeout(150);
  }
  if (preset) await p.getByRole('button', { name: preset }).first().click();
  await p.getByRole('button', { name: '게임 시작하기' }).click();
  await p.locator('.br-board').first().waitFor();
  return p;
}

async function noOverflow(p, label) {
  const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, sh: document.documentElement.scrollHeight, h: innerHeight }));
  assert.ok(m.sw <= m.w + 1, `${label}: 가로 넘침 ${m.sw} > ${m.w}`);
  assert.ok(m.sh <= m.h + 1, `${label}: 페이지 세로 스크롤 ${m.sh} > ${m.h}`);
}

const bugAt = (p) => p.locator('.br-bug').first().evaluate((el) => `${el.dataset.x},${el.dataset.y}`);
/** ms 동안 벌레 자리를 100ms 마다 적는다 */
async function watch(p, ms) {
  const seen = [];
  for (let t = 0; t < ms; t += 100) {
    seen.push(await bugAt(p).catch(() => null));
    await p.waitForTimeout(100);
  }
  return seen.filter(Boolean);
}
const changes = (xs) => xs.filter((x, i) => i > 0 && x !== xs[i - 1]).length;

const over = (p) => p.getByRole('dialog', { name: '결과' }).count();
/** 내 차례 한 번: 굴리기 → 방향 고르기 → 빛나는 문 누르기(바로 돌아감). 돌렸으면 true */
async function myTurn(p, { tap = false, dir = '↻ 시계' } = {}) {
  const roll = p.locator('.br-roll');
  await Promise.race([roll.waitFor({ timeout: 60000 }), p.getByRole('dialog', { name: '결과' }).waitFor({ timeout: 60000 })]);
  if (await over(p)) return false;
  assert.equal(await p.locator('.br-gate.can').count(), 0, '굴리기 전에는 누를 문이 없다');
  tap ? await roll.tap() : await roll.click();
  const can = p.locator('.br-gate.can');
  try {
    await can.first().waitFor({ timeout: 8000 });
  } catch {
    if (await over(p)) return false;
    throw new Error('굴린 뒤 빛나는 문이 없다');
  }
  const face = await p.locator('.br-die').first().getAttribute('data-face');
  const count = await can.count();
  assert.equal(count, face === 'any' ? 16 : 4, `${face} 면이면 누를 문 수`);
  const d = p.getByRole('button', { name: dir });
  tap ? await d.tap() : await d.click();
  assert.equal(await d.getAttribute('aria-pressed'), 'true');
  const gate = can.nth(Math.floor(Math.random() * count));
  const xy = await gate.getAttribute('data-gate');
  const before = await p.locator(`.br-gate[data-gate="${xy}"] .br-gate-spin`).getAttribute('style');
  tap ? await gate.tap() : await gate.click();
  // 한 번 누르면 바로 돌아가고 차례가 넘어간다
  await p.waitForFunction(() => !document.querySelector('.br-gate.can'), null, { timeout: 5000 });
  await p.waitForFunction(([sel, b]) => document.querySelector(sel)?.getAttribute('style') !== b, [`.br-gate[data-gate="${xy}"] .br-gate-spin`, before], { timeout: 5000 });
  return true;
}

try {
  // 1) 2명 + 관전자, 사람끼리(봇 없음): 아무도 안 둬도 벌레가 움직이고, 두 화면의 벌레가 같은 자리
  const host = await page({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2 });
  await host.goto(`${origin}/bug-run/`);
  await host.getByPlaceholder('예: 민지').fill('민지');
  await host.getByRole('button', { name: '방 만들기' }).click();
  await host.waitForURL(/\/r\/[A-Z0-9]+/);
  const guest = await page({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  await guest.goto(host.url());
  await guest.getByText('초대받았어요').waitFor();
  await guest.locator('input').first().fill('준호');
  await guest.getByRole('button', { name: '들어가기', exact: true }).click();
  const spec = await page({ viewport: { width: 1280, height: 800 } });
  await spec.goto(host.url());
  await spec.getByText('초대받았어요').waitFor();
  await spec.locator('input').first().fill('구경');
  await spec.getByRole('button', { name: '관전하기' }).click();
  await host.getByRole('button', { name: '게임 시작하기' }).click();
  await Promise.all([host, guest, spec].map((p) => p.locator('.br-board').first().waitFor()));
  const trail = await watch(host, 4000);
  const moved = changes(trail);
  assert.ok(moved >= 4, `아무도 안 둬도 4초 동안 벌레가 움직인다 (${moved}번)`);
  const dur = await host.locator('.br-bug').first().evaluate((el) => getComputedStyle(el).transitionDuration);
  assert.match(dur, /0\.56s|560ms/, `벌레는 한 칸을 tick 간격(0.56초) 동안 미끄러지듯 (${dur})`);
  // 같은 순간 두 화면 (서버 상태 한 번이 둘에게 거의 같이 감 — 한두 번 다를 수 있어 여러 번 본다)
  let same = 0;
  for (let i = 0; i < 6; i++) {
    const [a, b] = await Promise.all([bugAt(host), bugAt(spec)]);
    if (a === b) same++;
    await host.waitForTimeout(170);
  }
  assert.ok(same >= 4, `방장·관전자 화면의 벌레가 같은 자리 (${same}/6)`);
  assert.equal(await spec.locator('.br-roll').count(), 0, '관전자는 굴릴 수 없다');
  await shot(host, 'live');
  // 방장 차례: 굴리고 반시계로 바로 돌리기 → 준호(휴대폰) 차례: 탭으로
  assert.ok(await myTurn(host, { dir: '↺ 반시계' }));
  assert.ok(await myTurn(guest, { tap: true }));
  await guest.waitForTimeout(500);
  await shot(guest, 'phone');
  await noOverflow(guest, '휴대폰');
  console.log(`사람 2명 + 관전자: 4초에 벌레 ${moved}칸 이동(가만히 둬도) · 한 칸 ${dur} 미끄러짐 · 두 화면 같은 자리 ${same}/6 · 누르면 바로 돌아감(PC 반시계, 휴대폰 탭)`);
  await Promise.all([host, guest, spec].map((p) => p.close()));

  // 2) 갈림길에서 매번 같은 쪽으로 가지 않는다: 여러 판의 첫 10초 벌레 길이 서로 다르다
  const paths = new Set();
  for (let i = 0; i < 3; i++) {
    const p = await open({ viewport: { width: 1366, height: 768 } }, 1);
    paths.add((await watch(p, 2500)).filter((x, j, xs) => j === 0 || x !== xs[j - 1]).join(' '));
    await p.close();
  }
  assert.equal(paths.size, 3, '판마다 벌레 길이 다르다');
  console.log('판 3개의 벌레 길이 모두 다름');

  // 3) 정신없이(재빨리 · 토큰 2개) 2명, 봇과 결과 창까지 — 함정에 빠지는 모습도
  const quick = await open({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2 }, 1, '정신없이');
  let mine = 0;
  let sawFall = false;
  for (let i = 0; i < 80 && !(await over(quick)); i++) {
    if (await myTurn(quick)) mine++;
    if (!sawFall && (await quick.locator('.br-trap.falling').count())) {
      sawFall = true;
      await shot(quick, 'fall');
    }
  }
  await quick.getByRole('dialog', { name: '결과' }).waitFor({ timeout: 60000 });
  await shot(quick, 'result');
  const head = await quick.getByRole('dialog', { name: '결과' }).textContent();
  assert.match(head, /(벌레를 가장 많이 잡았어요|공동 1등)/);
  console.log(`정신없이 2명: 내 차례 ${mine}번 뒤 결과 창 · 함정에 빠지는 모습 ${sawFall ? '봄' : '못 봄(타이밍)'}`);
  await quick.close();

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
