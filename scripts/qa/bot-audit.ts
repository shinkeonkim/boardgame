// 봇 점검: 게임마다 봇이 붙어 있는지, 규칙에 맞게 끝까지 두는지, 난이도끼리 실제로 세기가 다른지 잰다.
//   npx tsx scripts/qa/bot-audit.ts [게임id …] [--n 20] [--json out.json]
// 대결은 좌석을 돌려 가며 n판(duel). 「이긴 비율」은 a가 다른 모두보다 잘한 판(동점 0.5).
// 협력 게임(모두 같은 점수)은 대결이 의미 없어서, 같은 난이도끼리 둔 평균 점수를 비교한다.
import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { duel, playOut, playOutRealtime, seeded, type BotLevel } from '@bg/core';
import { isSpy } from '../../games/secret-mission/engine/src/config';
const REALTIME = new Set(['silent-count']);
/**
 * 숨은 팀 게임: 자리를 정하기 전엔 누가 어느 편인지 모른다 → 판을 만든 뒤 편마다 난이도를 정해 직접 둔다.
 * 「이 편만 난이도를 바꾸고 상대 편은 보통」으로 두고, 그 편의 승률이 어려움 > 보통 > 쉬움인지 본다.
 */
const HIDDEN_TEAMS: Record<string, { players: number; sides: string[]; side(m: any, seat: number): string; winner(m: any): string | null }> = {
  'secret-mission': {
    players: 7, sides: ['agents', 'spies'],
    side: (m, s) => (isSpy(m.roles[s]) ? 'spies' : 'agents'),
    winner: (m) => m.winner,
  },
};

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (k: string, d: string) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const N = Number(opt('--n', '16'));
const jsonOut = opt('--json', '');
const ids = args.length ? args : readdirSync(join(ROOT, 'games')).filter((g) => !g.startsWith('.'));

type Row = {
  id: string; bots: 'none' | 'auto' | 'scored' | 'custom'; levelAware: boolean; players: number;
  illegal: Record<BotLevel, number>; coop: boolean; teams?: boolean; sides?: Record<string, Record<string, number>>; realtime?: boolean; lowerWins: boolean;
  hardVsEasy?: number; normalVsEasy?: number; hardVsNormal?: number; expertVsHard?: number; maxChooseMs?: Partial<Record<BotLevel, number>>;
  avg?: Record<BotLevel, number>; ms: number; note?: string;
};

async function load(id: string) {
  const entry = ['engine/src/index.ts', 'engine/src/module.ts'].map((f) => join(ROOT, 'games', id, f)).find(existsSync)!;
  const mod = await import(pathToFileURL(entry).href);
  return Object.values(mod).find((v: any) => v && typeof v === 'object' && typeof v.newMatch === 'function' && typeof v.viewFor === 'function') as any;
}
function botSource(id: string) {
  const dir = join(ROOT, 'games', id, 'engine/src');
  return readdirSync(dir).filter((f) => /\.ts$/.test(f) && !f.includes('.test.')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
}

const rows: Row[] = [];
for (const id of ids) {
  const t0 = Date.now();
  let game: any;
  try { game = await load(id); } catch (e) { console.log(`✗ ${id}: 엔진을 못 읽음 ${(e as Error).message}`); continue; }
  const src = botSource(id);
  const kind: Row['bots'] = game.bots === false ? 'none' : !game.bot ? 'auto' : /scoredBot\s*\(/.test(src) ? 'scored' : 'custom';
  // 난이도를 점수 계산·고르기에 쓰는지 (pickByLevel만 쓰면 「얼마나 자주 최선을 고르나」만 다름)
  const levelAware = /level\s*===|level\s*!==|\.level\b[^:]|LEVEL|byLevel\[|depth/i.test(src.replace(/pickByLevel/g, ''));
  const players = Math.max(2, game.players.min);
  const row: Row = { id, bots: kind, levelAware, players, illegal: { easy: 0, normal: 0, hard: 0 }, coop: false, lowerWins: !!game.lowerWins, ms: 0 };
  // 실제 시계로 기다리는 게임(뷰의 sinceMs = Date.now() - …)은 playOut(시계 없음)로 끝까지 둘 수 없다
  if (HIDDEN_TEAMS[id]) {
    const h = HIDDEN_TEAMS[id];
    const res: Record<string, Record<string, number>> = {};
    for (const side of h.sides) {
      res[side] = {};
      for (const level of ['easy', 'normal', 'hard'] as BotLevel[]) res[side][level] = sideRate(game, game.defaultConfig, h, side, level, Math.max(N, 60));
    }
    row.sides = res;
    row.ms = Date.now() - t0; rows.push(row);
    console.log(`✓ ${id.padEnd(18)} 숨은 팀 ${h.players}인 (상대 편은 보통) ` + h.sides.map((sd) => `${sd} 승률 쉬움 ${Math.round(res[sd].easy * 100)}% 보통 ${Math.round(res[sd].normal * 100)}% 어려움 ${Math.round(res[sd].hard * 100)}%`).join(' · '));
    continue;
  }
  // 실시간 게임: 서버처럼 「틱(botPaceMs)마다 카드를 쥔 봇 모두에게 물음」을 가상 시계로 돌린다 (Date.now 를 바꿔 끼움)
  if (REALTIME.has(id)) {
    row.realtime = true;
    const avg = {} as Record<BotLevel, number>;
    const runs = Math.max(N, 30);
    for (const level of ['easy', 'normal', 'hard'] as BotLevel[]) {
      let sum = 0;
      for (let i = 0; i < runs; i++) sum += playOutRealtime(game, game.defaultConfig, Array(players).fill(level), 700 + i).totals[0];
      avg[level] = sum / runs;
    }
    row.avg = avg;
    row.coop = true;
    row.ms = Date.now() - t0; rows.push(row);
    console.log(`✓ ${id.padEnd(18)} 실시간·협력 ${players}인 (가상 시계) 평균 깬 단계 쉬움 ${avg.easy.toFixed(2)} 보통 ${avg.normal.toFixed(2)} 어려움 ${avg.hard.toFixed(2)}`);
    continue;
  }
  if (kind === 'none') { row.ms = Date.now() - t0; rows.push(row); console.log(`- ${id}: 봇 없음 (bots: false)`); continue; }
  const config = game.defaultConfig;
  try {
    const avg = { easy: 0, normal: 0, hard: 0 } as Record<BotLevel, number>;
    let coop = true;
    let teams = players === 4;
    for (const level of ['easy', 'normal', 'hard'] as const) {
      for (let i = 0; i < 4; i++) {
        const r = playOut(game, config, Array(players).fill(level), 500 + i);
        row.illegal[level] += r.illegal;
        avg[level] += r.totals.reduce((a, b) => a + b, 0) / r.totals.length / 4;
        if (new Set(r.totals).size > 1) coop = false;
        if (r.totals[0] !== r.totals[2] || r.totals[1] !== r.totals[3]) teams = false;
      }
    }
    row.coop = coop;
    row.avg = avg;
    if (!coop) {
      const o = { players, lowerWins: !!game.lowerWins };
      // 2:2 팀 게임(맞은편이 같은 편, 점수도 같음)은 한 팀 둘 다 a, 상대 팀 둘 다 b로 겨룬다
      const vs = (a: BotLevel, b: BotLevel) => teams ? teamDuel(game, config, a, b, N) : duel(game, config, a, b, N, o);
      row.teams = teams;
      row.hardVsEasy = vs('hard', 'easy');
      row.normalVsEasy = vs('normal', 'easy');
      row.hardVsNormal = vs('hard', 'normal');
      if (game.botLevels?.includes('expert')) row.expertVsHard = vs('expert', 'hard');
    }
    // 한 수 고르는 데 걸리는 시간 (서버는 한 프로세스라 오래 걸리면 다른 방도 멈춤)
    if (game.bot) {
      row.maxChooseMs = {};
      const levels = (game.botLevels ?? ['easy', 'normal', 'hard']) as BotLevel[];
      const timed = { ...game, bot: { ...game.bot, choose(ctx: any) { const t = performance.now(); const m = game.bot.choose(ctx); const d = performance.now() - t; row.maxChooseMs![ctx.level as BotLevel] = Math.max(row.maxChooseMs![ctx.level as BotLevel] ?? 0, Math.round(d)); return m; } } };
      for (const level of levels) for (let i = 0; i < 2; i++) playOut(timed, config, Array(players).fill(level), 900 + i);
    }
  } catch (e) { row.note = (e as Error).message.slice(0, 120); }
  row.ms = Date.now() - t0;
  rows.push(row);
  const pct = (x?: number) => (x === undefined ? '  -' : `${Math.round(x * 100)}%`.padStart(4));
  console.log(`${row.note ? '✗' : '✓'} ${id.padEnd(18)} ${kind.padEnd(6)} lv:${levelAware ? 'y' : 'n'} ${players}인 ` +
    (row.coop ? `협력 평균 쉬움 ${avg2(row.avg!.easy)} 보통 ${avg2(row.avg!.normal)} 어려움 ${avg2(row.avg!.hard)}` :
      `어려움>쉬움 ${pct(row.hardVsEasy)} 보통>쉬움 ${pct(row.normalVsEasy)} 어려움>보통 ${pct(row.hardVsNormal)}`) +
    (row.expertVsHard !== undefined ? ` 아주>어려움 ${pct(row.expertVsHard)}` : '') +
    (row.maxChooseMs ? ` 최대 ${Object.entries(row.maxChooseMs).map(([k, v]) => `${k[0]}${v}`).join('/')}ms` : '') +
    (row.teams ? ' (팀 대결)' : '') + ` 반칙 ${row.illegal.easy}/${row.illegal.normal}/${row.illegal.hard} ${(row.ms / 1000).toFixed(1)}s${row.note ? ` · ${row.note}` : ''}`);
}
function avg2(x: number) { return x.toFixed(1); }
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(rows, null, 2));

function teamDuel(game: any, config: unknown, a: BotLevel, b: BotLevel, n: number) {
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const aTeam = i % 2;
    const { totals } = playOut(game, config, [0, 1, 2, 3].map((s) => (s % 2 === aTeam ? a : b)), 1000 + i);
    const mine = totals[aTeam];
    const theirs = totals[1 - aTeam];
    wins += mine > theirs ? 1 : mine === theirs ? 0.5 : 0;
  }
  return wins / n;
}

function sideRate(game: any, config: unknown, h: (typeof HIDDEN_TEAMS)[string], side: string, level: BotLevel, n: number) {
  let won = 0;
  for (let k = 0; k < n; k++) {
    const rng = seeded(2000 + k);
    const m = game.newMatch(config, h.players, rng);
    for (let guard = 0; game.status(m) === 'playing' && guard < 2000; guard++) {
      const seat = (game.actors ? game.actors(m) : [game.turn(m)])[0];
      const lv = h.side(m, seat) === side ? level : 'normal';
      let move = game.bot.choose({ view: game.viewFor(m, seat), seat, level: lv, rng });
      try { game.applyMove(m, seat, move); } catch { move = game.autoMove(m, seat); game.applyMove(m, seat, move); }
    }
    if (h.winner(m) === side) won++;
  }
  return won / n;
}

