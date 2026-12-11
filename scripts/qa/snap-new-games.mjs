// 새 게임 화면을 봇과 함께 찍는다 (데스크톱 1280×800, 휴대폰 가로 844×390, 2배).
//   node scripts/qa/snap-new-games.mjs <outDir> [id …]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { findChromium } from '../media/lib.mjs';

const ORIGIN = process.env.QA_ORIGIN ?? 'http://localhost:8099';
const BOTS = { hearts: 3, 'five-stones': 1, 'dot-boxes': 1, hex: 1, 'go-nine': 1, kalah: 1, 'nine-mens-morris': 1, 'twenty-nine': 3, whist: 3, sevens: 3, 'oh-hell': 3, cuckoo: 4, 'archive-clues': 9 };
const [out, ...rest] = process.argv.slice(2);
const ids = rest.length ? rest : Object.keys(BOTS);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: findChromium() });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const id of ids) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  try {
    await page.goto(`${ORIGIN}/${id}/`);
    await page.fill('input[placeholder="예: 민지"]', '나');
    await page.click('button:has-text("방 만들기")');
    await page.waitForSelector('text=방 코드');
    // 봇이 없는 게임은 두 번째 브라우저를 손님으로 들인다
    if (await page.locator('button.bot-btn').count()) {
      for (let i = 0; i < BOTS[id]; i++) { await page.click('button.bot-btn >> nth=0'); await sleep(120); }
    } else {
      await page.waitForURL(/\/r\/[A-Z0-9]+/);
      for (let i = 0; i < BOTS[id]; i++) {
        const gp = await (await browser.newContext({ viewport: { width: 900, height: 800 } })).newPage(); // 같은 컨텍스트면 저장된 토큰으로 같은 사람이 됨
        await gp.goto(page.url());
        await gp.waitForSelector('text=초대받았어요');
        await gp.fill('input >> nth=0', `손님${i + 1}`);
        await gp.click('button:text-is("들어가기")');
        await sleep(300);
      }
    }
    await page.waitForSelector('button:has-text("게임 시작하기"):not([disabled])', { timeout: 15_000 });
    await page.click('button:has-text("게임 시작하기")');
    await page.waitForSelector('.table-game', { timeout: 10_000 });
    await sleep(Number(process.env.SNAP_WAIT ?? 5000));
    await page.screenshot({ path: join(out, `${id}-desktop.png`) });
    await page.setViewportSize({ width: 844, height: 390 });
    await sleep(1200);
    await page.screenshot({ path: join(out, `${id}-phone-landscape.png`) });
    await page.setViewportSize({ width: 390, height: 844 });
    await sleep(1200);
    await page.screenshot({ path: join(out, `${id}-phone-portrait.png`) });
    console.log(`✓ ${id}`);
  } catch (e) { console.log(`✗ ${id}: ${e.message.split('\n')[0]}`); }
  await ctx.close();
}
await browser.close();
process.exit(0);
