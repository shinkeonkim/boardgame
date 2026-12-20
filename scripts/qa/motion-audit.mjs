// 움직임 순서 검사: 화면의 움직임(애니메이션)이 실제 상태 변화와 어긋나는 경우를 찾는다.
//   npm run build && PORT=8099 npm run local   (다른 창)
//   node scripts/qa/motion-audit.mjs [게임id …]        → out/motion-audit/<id>-<화면>.json + 요약
//
// 브라우저 안에서 모든 움직임을 가로채 기록한다:
//   · Web Animations(el.animate: FLIP 이동·날아오기·flyClone·나눠 주기)
//   · CSS 애니메이션 시작(animationstart)
//   · 서버에서 온 상태(room 메시지) 도착 시각
// 그리고 매 프레임 「지난번 그려진 화면」을 저장해 두고, 움직임이 시작될 때 비교해 이렇게 가린다:
//   shift  : 그 요소의 논리적 자리(DOM 위치·인라인 스타일)는 그대로인데 이동 움직임이 걸림
//            (판 위쪽 글자가 바뀌어 판 전체가 밀렸을 뿐인데 돌·카드가 다시 날아감)
//   replay : 내용이 그대로인 요소에 같은 CSS 애니메이션이 다시 시작됨 (다시 그려지며 등장 효과 재생)
//   late   : 상태가 도착한 뒤 한참(>LATE ms) 지나 판 위 요소의 움직임이 시작됨
//   mount  : 판 중간에 새로 고침했을 때, 첫 상태만 받은 화면에서 판 위 요소가 움직임 (이미 일어난 일을 다시 재생)
// 모드: 방장도 플레이어로 앉아 내 차례에 눌러 봄 (QA_MODE=watch면 관전만). 봇이 없는 그림 맞히기는 motion-audit-humans.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { findChromium, gameSocket } from '../media/lib.mjs';
import { build } from 'esbuild';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

/** 게임 규칙 모듈(봇 포함)을 node에서 쓰려고 번들 */
const modules = new Map();
async function gameModule(id) {
  if (!modules.has(id)) {
    const out = join(tmpdir(), `motion-audit-${id}-${process.pid}.mjs`);
    modules.set(
      id,
      build({ entryPoints: [join(ROOT, `games/${id}/engine/src/index.ts`)], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent' })
        .then(() => import(out))
        .then((m) => m.game ?? Object.values(m).find((x) => x && typeof x === 'object' && 'viewFor' in x)),
    );
  }
  return modules.get(id);
}

/**
 * 내 자리 도우미: 브라우저가 내 차례에 ASSIST_MS 동안 못 두면(누를 곳을 못 찾음) 같은 토큰으로 붙은 소켓이
 * 그 게임의 봇 규칙으로 대신 둔다. 그래야 모든 게임이 끝까지 진행되어 「내 수」가 화면에 반영되는 경로까지 본다.
 */
async function assist(page, id) {
  const m = /\/r\/([A-Z0-9]+)/i.exec(page.url());
  const code = m?.[1] ?? (await page.evaluate(() => document.querySelector('.code')?.textContent?.trim()).catch(() => null));
  if (!code) return () => {};
  const token = await page.evaluate(({ id, code }) => localStorage.getItem(`bg:${id}:token:${code}`), { id, code });
  if (!token) return () => {};
  const mod = await gameModule(id).catch(() => null);
  const s = gameSocket(id);
  let ver = 0;
  let timer = null;
  const ASSIST_MS = Number(process.env.QA_ASSIST_MS ?? 2500);
  s.on('room', (v) => {
    ver++;
    clearTimeout(timer);
    const mine = v.members?.find((x) => x.id === v.you)?.seat;
    if (!v.game || mine === null || mine === undefined || !v.actors?.includes(mine) || !mod?.bot) return;
    const at = ver;
    timer = setTimeout(() => {
      if (at !== ver) return;
      try {
        const move = mod.bot.choose({ view: v.game, seat: mine, level: 'normal', rng: Math.random });
        s.emit('move', { move }, () => {});
      } catch {
        /* 봇이 못 고르면 그냥 둠 */
      }
    }, ASSIST_MS);
  });
  s.emit('join', { code, name: '나', token }, () => {});
  return () => {
    clearTimeout(timer);
    s.close();
  };
}

const ROOT = new URL('../../', import.meta.url).pathname;
const OUT = join(ROOT, 'out/motion-audit');
mkdirSync(OUT, { recursive: true });
const ORIGIN = process.env.QA_ORIGIN ?? `http://localhost:${process.env.MEDIA_PORT ?? 8099}`;
const SECS = Number(process.env.QA_SECS ?? 75);
const CONCURRENCY = Number(process.env.QA_PARALLEL ?? 4);
const PLAYER = process.env.QA_MODE !== 'watch';
const LATE = Number(process.env.QA_LATE ?? 1200);

/** 앉힐 인원 (나 포함) */
const SEATS = {
  'bluff-dice': 3, 'cipher-ops': 4, 'corner-claim': 4, 'court-intrigue': 3, 'crown-march': 2, 'domain-tiles': 3, 'expedition-lines': 2,
  'five-stones': 2, 'flag-line': 2, 'flare-signals': 3, 'gem-guild': 3, 'go-stop': 3, hearts: 4, hex: 2, 'hidden-thorn': 3, holdem: 4,
  'number-runs': 3, 'number-vault': 3, 'one-card': 4, 'one-word': 4, 'orbit-tasks': 4, 'pass-the-plate': 4, 'row-six': 4,
  'sealed-letter': 4, 'secret-mission': 5, 'silent-count': 3, 'tile-atelier': 3, 'trio-hunt': 4, yacht: 3,
  whist: 4, 'twenty-nine': 4, 'oh-hell': 4, sevens: 4, solitaire: 2, 'bug-run': 4, cuckoo: 6, kalah: 2, 'nine-mens-morris': 2, 'dot-boxes': 2, 'archive-clues': 10,
};
const VIEWS = { wide: { width: 1366, height: 800 }, phone: { width: 390, height: 844 } };

/** 내 차례에 눌러 볼 것 (위에서부터 있으면 하나 골라 누름). 마지막은 판 안의 아무 버튼 */
const POKE = [
  '.fs-cell.open',
  '.row-line.pickable',
  '.hand-panel .can',
  '.hand-panel button.pc:not([disabled])',
  '.hand-area .hand > *:not(.blocked)',
  '.hand-panel .hand-row > *',
  '.cc-cell.anchor',
  '.hand-panel button.btn.primary:not([disabled])',
  '.hand-area button.btn.primary:not([disabled])',
  'main button.btn.primary:not([disabled])',
  'main button.pc:not([disabled])',
  '.deck.drawable',
  '.table-main button:not([disabled])',
  'main button.btn:not([disabled]):not(.ghost)',
];
const AVOID = /기권|던지기|나가기|닫기|중지|포기|항복/;

async function poke(page) {
  if (!(await page.locator('.turn-banner.mine').count())) return;
  for (const sel of POKE) {
    const l = page.locator(sel);
    const n = await l.count();
    if (!n) continue;
    for (let tries = 0; tries < 3; tries++) {
      const el = l.nth(Math.floor(Math.random() * n));
      const text = (await el.textContent({ timeout: 300 }).catch(() => '')) ?? '';
      if (AVOID.test(text)) continue;
      await el.click({ force: true, timeout: 800 }).catch(() => {});
      break;
    }
    await page.waitForTimeout(250);
    const ok = page.locator('.hand-panel button.btn.primary:not([disabled]), .hand-area button.btn.primary:not([disabled]), .actions button.btn.primary:not([disabled])');
    if (await ok.count()) await ok.first().click({ force: true, timeout: 800 }).catch(() => {});
    return;
  }
}

/** 페이지 안 계측 (addInitScript) */
export function instrument(LATE_MS) {
  const W = (window.__ma = { events: [], msgs: 0, lastMsg: 0, start: performance.now() });
  const now = () => performance.now();
  // 서버 상태 도착 (socket.io 웹소켓 프레임 42["room",…])
  const WS = window.WebSocket;
  window.WebSocket = function (...a) {
    const ws = new WS(...a);
    ws.addEventListener('message', (e) => {
      if (typeof e.data === 'string' && e.data.startsWith('42["room"')) {
        W.msgs++;
        W.lastMsg = now();
      }
    });
    return ws;
  };
  window.WebSocket.prototype = WS.prototype;
  Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });

  // 「논리적 자리」: 부모들 안에서의 순서 + 인라인 스타일 (클래스는 차례마다 바뀌는 표시용이 많아 뺌)
  const sig = (el) => {
    const parts = [];
    let e = el;
    for (let i = 0; i < 6 && e && e !== document.body; i++, e = e.parentElement) {
      const p = e.parentElement;
      const idx = p ? Array.prototype.indexOf.call(p.children, e) : 0;
      const st = (e.getAttribute('style') || '').replace(/(transform|visibility|opacity|z-index|animation[\w-]*|transition[\w-]*|zoom)\s*:[^;]*;?/g, '').trim();
      parts.push(`${e.tagName}${e.dataset?.flip ? '[' + e.dataset.flip + ']' : ''}#${idx}{${st}}`);
    }
    return parts.join('<');
  };
  const clean = (el) => {
    const c = el.cloneNode(true);
    const strip = (n) => {
      if (n.removeAttribute) n.removeAttribute('style');
      for (const k of n.children ?? []) strip(k);
    };
    strip(c);
    return c.outerHTML.replace(/\s+/g, ' ');
  };
  const name = (el) => {
    if (!el || !el.tagName) return '?';
    const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
    const f = el.dataset?.flip ? `[data-flip=${el.dataset.flip}]` : '';
    const holder = el.closest?.('[data-flip]');
    return `${el.tagName.toLowerCase()}${c ? '.' + c : ''}${f}${!f && holder ? ` in [data-flip=${holder.dataset.flip}]` : ''}`;
  };
  const onBoard = (el) => !!el.closest?.('.table-main, main') && !el.closest?.('.turn-banner, .turn-splash, .toast, .ticker, .emote-bubble, .emote-palette, .act-callout, .act-stamp, .modal, .overlay, .seat-list, header');

  // 지난번 그려진 화면
  let snap = new Map(); // data-flip id → {node, sig, r}
  const lay = (el) => {
    let x = 0, y = 0;
    for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    return [x, y];
  };
  /** 구역(판 영역·손패·자리) 안에서 다른 카드·말도 담은 가장 바깥 조상 기준 배치 위치 (= 판 위에서의 자리) */
  const BOUND = '.table-main-in, .table-side, .hand-panel, [data-seat], [data-flip-scope], .sr-center, main';
  const relOf = (el, holds) => {
    let found = null;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (a.matches(BOUND)) break;
      if ((holds.get(a) ?? 0) >= 2) found = a;
    }
    if (!found) return null;
    const [ex, ey] = lay(el), [ax, ay] = lay(found);
    return { a: found, x: ex - ax, y: ey - ay };
  };
  const holdsNow = () => {
    const h = new Map();
    document.querySelectorAll('[data-flip]').forEach((el) => {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) h.set(a, (h.get(a) ?? 0) + 1);
    });
    return h;
  };
  W.relNow = (el) => relOf(el, holdsNow());
  const take = () => {
    const m = new Map();
    const holds = holdsNow();
    document.querySelectorAll('[data-flip]').forEach((el) => {
      const r = el.getBoundingClientRect();
      m.set(el.dataset.flip, { node: el, sig: sig(el), x: r.left, y: r.top, rel: relOf(el, holds) });
    });
    snap = m;
    requestAnimationFrame(take);
  };
  requestAnimationFrame(take);

  const reloaded = (() => {
    try {
      return sessionStorage.getItem('ma-reload') === '1';
    } catch {
      return false;
    }
  })();
  W.reloaded = reloaded;
  const push = (e) => {
    e.t = Math.round(now() - W.start);
    e.sinceMsg = W.lastMsg ? Math.round(now() - W.lastMsg) : null;
    if (reloaded) e.afterReload = true;
    // 새로 고친 뒤 첫 상태만 받은 화면(그 뒤 새 상태 없음)에서 판 위 요소가 움직이면 = 지난 일을 다시 재생
    if (reloaded && W.msgs <= 1 && e.board && !e.flag) {
      e.flag = 'mount';
      e.why = '새로 고친 직후 (새 상태 없이) 움직임';
    }
    W.events.push(e);
  };

  // Web Animations
  const orig = Element.prototype.animate;
  Element.prototype.animate = function (kf, opts) {
    try {
      const id = this.dataset?.flip;
      const delay = typeof opts === 'object' ? (opts.delay ?? 0) : 0;
      const first = Array.isArray(kf) ? kf[0] : null;
      const moving = first && /translate\(/.test(String(first.transform ?? '')) && !/translate\(0(px)?, 0(px)?\)/.test(String(first.transform));
      const ev = { kind: 'waapi', el: name(this), board: onBoard(this), delay, move: !!moving, from: first ? String(first.transform ?? first.opacity ?? '') : '' };
      if (id && moving) {
        const prev = snap.get(id);
        const rel = W.relNow(this);
        const sameInGroup = prev?.rel && rel && prev.rel.a === rel.a && Math.abs(prev.rel.x - rel.x) + Math.abs(prev.rel.y - rel.y) < 3;
        if (prev && prev.node === this && prev.sig === sig(this) && (sameInGroup || !rel)) {
          const r = this.getBoundingClientRect();
          ev.flag = 'shift';
          ev.why = `자리는 그대로인데 이동 (${Math.round(r.left - prev.x)}, ${Math.round(r.top - prev.y)})px`;
        }
      }
      if (ev.board && ev.sinceMsg === undefined) void 0;
      push(ev);
      if (ev.board && W.lastMsg && now() - W.lastMsg + delay > LATE_MS && !ev.flag && !(this.dataset?.flipFrom && now() - W.lastMsg < 200) && !/rotateY\(90deg\)/.test(ev.from)) {
        ev.flag = 'late';
        ev.why = `상태 도착 ${Math.round(now() - W.lastMsg)}ms + 지연 ${delay}ms 뒤 시작`;
      }
    } catch {}
    return orig.apply(this, arguments);
  };

  // CSS 애니메이션
  const lastCss = new Map(); // key → {html, t}
  document.addEventListener(
    'animationstart',
    (e) => {
      const el = e.target;
      if (!(el instanceof Element)) return;
      // 그리기 전에 끝내 버린 움직임(처음 그릴 때 정리)은 화면에 안 보이므로 셈하지 않음
      const live = el.getAnimations?.().some((a) => a.animationName === e.animationName && a.playState === "running");
      if (!live) return;
      const holder = el.closest('[data-flip]');
      const key = `${e.animationName}|${holder ? holder.dataset.flip + '>' + (holder === el ? '' : sig(el).split('<').slice(0, 2).join('<')) : sig(el)}`;
      const html = clean(el);
      const ev = { kind: 'css', name: e.animationName, el: name(el), board: onBoard(el) };
      const prev = lastCss.get(key);
      const perAction = /just-acted|act-|pulse|tb-in|notice-in|splash/.test(String(e.animationName) + ' ' + (el.className?.baseVal ?? el.className));
      if (prev && prev.html === html && ev.board && !perAction && W.msgs - prev.m <= 1 && now() - prev.t < 6000) {
        ev.flag = 'replay';
        ev.why = `내용이 같은 요소에 ${e.animationName} 다시 시작 (${Math.round(now() - prev.t)}ms 만에, 그 사이 상태 ${W.msgs - prev.m}번)`;
      } else if (ev.board && W.lastMsg && now() - W.lastMsg > LATE_MS) {
        ev.flag = 'late';
        ev.why = `상태 도착 ${Math.round(now() - W.lastMsg)}ms 뒤 시작`;
      }
      lastCss.set(key, { html, t: now(), m: W.msgs });
      push(ev);
    },
    true,
  );
}

async function run(browser, id, view) {
  const ctx = await browser.newContext({ viewport: VIEWS[view] });
  await ctx.addInitScript(instrument, LATE);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let events = [];
  let msgs = 0;
  let err = null;
  try {
    await page.goto(`${ORIGIN}/${id}/`);
    await page.fill('input[placeholder="예: 민지"]', PLAYER ? '나' : '관전자');
    await page.click('button:has-text("방 만들기")');
    await page.waitForSelector('text=방 코드');
    if (!PLAYER) {
      await page.click('button:has-text("관전하기")');
      await page.waitForTimeout(300);
    }
    for (let i = 0; i < SEATS[id] - (PLAYER ? 1 : 0); i++) {
      await page.click(`button.bot-btn:has-text("${['보통', '어려움', '쉬움'][i % 3]}")`);
      await page.waitForTimeout(100);
    }
    await page.click('button:has-text("게임 시작하기")');
    await page.waitForSelector('.turn-banner, .table-main', { timeout: 15_000 });
    const stopAssist = PLAYER ? await assist(page, id) : () => {};
    const end = Date.now() + SECS * 1000;
    const reloadAt = Date.now() + SECS * 500;
    let before = [];
    while (Date.now() < end) {
      if (reloadAt && Date.now() > reloadAt && !before.length) {
        // 판 중간에 새로 고침: 이미 놓인 것이 다시 움직이지 않는지
        before = await page.evaluate(() => window.__ma.events);
        before.push({ kind: 'mark', el: '--- 새로 고침 ---', t: 0 });
        await page.evaluate(() => sessionStorage.setItem('ma-reload', '1'));
        await page.reload();
        await page.waitForSelector('.turn-banner, .table-main, .page.game', { timeout: 15_000 }).catch(() => {});
        await page.waitForTimeout(1500);
      }
      if (PLAYER) await poke(page);
      await page.waitForTimeout(450);
      if (await page.locator('.overlay .sheet, .result-sheet').count()) {
        // 다음 판이 있으면 넘어가 봄
        const next = page.locator('.overlay button.btn.primary:has-text("다음")');
        if (await next.count()) await next.first().click({ timeout: 800 }).catch(() => {});
        else break;
      }
    }
    stopAssist();
    await page.waitForTimeout(1500);
    ({ events, msgs } = await page.evaluate(() => ({ events: window.__ma.events, msgs: window.__ma.msgs })));
    events = [...before, ...events];
  } catch (e) {
    err = e.message.split('\n')[0];
    events = await page.evaluate(() => window.__ma?.events ?? []).catch(() => []);
  }
  await ctx.close();
  const flagged = events.filter((e) => e.flag);
  writeFileSync(join(OUT, `${id}-${view}.json`), JSON.stringify({ id, view, msgs, err, errors, total: events.length, flagged, events }, null, 1));
  return { id, view, msgs, err, errors, total: events.length, flagged };
}

async function main() {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SEATS);
  const views = (process.env.QA_VIEWS ?? 'wide,phone').split(',');
  const jobs = ids.flatMap((id) => views.map((v) => [id, v]));
  const browser = await chromium.launch({ executablePath: findChromium() });
  let next = 0;
  const results = [];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < jobs.length) {
        const [id, v] = jobs[next++];
        const r = await run(browser, id, v);
        results.push(r);
        const by = {};
        for (const f of r.flagged) {
          const k = `${f.flag} ${f.kind === 'css' ? f.name + ' ' : ''}${f.el}`;
          by[k] = (by[k] ?? 0) + 1;
        }
        const lines = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `    ${n}× ${k}`);
        console.log(`${r.flagged.length ? '✗' : '✓'} ${id} · ${v} · 상태 ${r.msgs}번 · 움직임 ${r.total}개${r.err ? ` · 진행 실패: ${r.err}` : ''}${r.errors.length ? ` · 페이지 오류 ${r.errors.length}` : ''}${lines.length ? '\n' + lines.join('\n') : ''}`);
      }
    }),
  );
  await browser.close();
  console.log(`\n${results.length}개 실행 · 문제 있는 실행 ${results.filter((r) => r.flagged.length).length}개 · 자세히: ${OUT}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
