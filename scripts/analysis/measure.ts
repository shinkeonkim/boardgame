// 봇끼리 돌려 게임마다 「자리 공정성 · 한 판 길이 · 무승부 · 규칙 위반」을 잰다 (분석 문서 6단계, .claude/skills/new-boardgame/analysis.md).
//
//   npx vite-node scripts/analysis/measure.ts                 # 모든 게임, 기본 설정, meta 의 best 인원
//   npx vite-node scripts/analysis/measure.ts -- kalah hex     # 고른 게임만
//   N=100 LEVEL=hard npx vite-node scripts/analysis/measure.ts -- bug-run
//
// 결과: out/analysis/measure.json, 표는 표준 출력(Markdown).
// - 승자 = totals 가 가장 큰 좌석(lowerWins 면 가장 작은). 가장 좋은 값이 여럿이면 무승부(협력 게임은 늘 무승부).
// - 치우침 z = (가장 많이·적게 이긴 좌석 중 기대값에서 먼 쪽의 차이) ÷ 표준편차. 판 수가 적으면 우연으로도 1.5배가 나오므로
//   z > 3 이면서 몫이 1.5배 넘거나 0.6배 아래일 때만 ⚠.
// - 「첫 자리 몫」 = 첫 자리 승수 ÷ (승부가 난 판 ÷ 인원). 1이면 공평, 1.5를 넘으면 보정을 검토한다.
// - 시간: tick 게임은 tick 수 × tickMs + 봇 생각 시간, 나머지는 「수 × 사람 한 수 평균(HUMAN_SEC, 기본 6초)」 어림값.
import { mkdirSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { playOut, playOutRealtime, seeded, type AnyGameModule, type BotLevel } from '@bg/core';

const N = Number(process.env.N ?? 60);
const LEVEL = (process.env.LEVEL ?? 'normal') as BotLevel;
const HUMAN_SEC = Number(process.env.HUMAN_SEC ?? 6);
const BUDGET_MS = Number(process.env.BUDGET_MS ?? 90_000); // 게임·인원 하나에 쓸 최대 시간
const REALTIME = new Set(['silent-count']); // 지난 시간으로 판단하는 게임 (Date.now)

const pick = process.argv.slice(2).filter((a) => a !== '--');
const ids = (pick.length ? pick : readdirSync('games').sort()).filter((id) => existsSync(`games/${id}/engine/package.json`));

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

interface Row {
  id: string; players: number; games: number; level: BotLevel;
  wins: number[]; z: number; minSeatShare: number; ties: number; illegal: number; movesMedian: number; minutesMedian: number; minutesKind: 'tick' | 'estimate';
  firstSeatShare: number; maxSeatShare: number; metaMinutes: [number, number]; note?: string;
}

const rows: Row[] = [];
for (const id of ids) {
  const mod = await import(`@bg/${id}-engine`);
  // 예전 게임은 이름이 다르다 (crownMarch · expeditionLines)
  const game: AnyGameModule = mod.game ?? Object.values(mod).find((v) => v && typeof v === 'object' && 'newMatch' in (v as object) && 'applyMove' in (v as object));
  if (!game) { console.error(`- ${id}: GameModule 을 못 찾음 → 건너뜀`); continue; }
  const { meta } = await import(`../../games/${id}/meta.ts`);
  if (game.bots === false || !game.bot) {
    console.error(`- ${id}: 봇 없음 → 건너뜀`);
    continue;
  }
  const levels = game.botLevels ?? ['easy', 'normal', 'hard'];
  const level = levels.includes(LEVEL) ? LEVEL : levels[Math.min(1, levels.length - 1)];
  const counts: number[] = [...new Set<number>((meta.players.best as number[]).filter((n: number) => n >= game.players.min && n <= game.players.max))];
  if (!counts.length) counts.push(game.players.min);
  for (const players of counts) {
    const wins = Array(players).fill(0);
    let ties = 0, illegal = 0, games = 0;
    const moves: number[] = [];
    const minutes: number[] = [];
    let kind: Row['minutesKind'] = 'estimate';
    let note: string | undefined;
    const tickMs = game.tick ? game.tickMs?.(game.newMatch(game.defaultConfig, players, seeded(0))) ?? 0 : 0;
    const t0 = Date.now();
    for (let seed = 1; seed <= N && Date.now() - t0 < BUDGET_MS; seed++) {
      let r;
      try {
        r = REALTIME.has(id)
          ? playOutRealtime(game, game.defaultConfig, Array(players).fill(level), seed)
          : playOut(game, game.defaultConfig, Array(players).fill(level), seed);
      } catch (e) {
        note = `시드 ${seed}: ${(e as Error).message.slice(0, 60)}`;
        continue;
      }
      games++;
      illegal += r.illegal;
      moves.push(r.moves);
      const m = r.match as { clock?: number };
      if (tickMs > 0 && typeof m.clock === 'number') {
        kind = 'tick';
        minutes.push((m.clock * tickMs) / 60000);
      } else {
        minutes.push((r.moves * HUMAN_SEC) / 60);
      }
      const t = r.totals;
      const best = game.lowerWins ? Math.min(...t) : Math.max(...t);
      const top = t.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0);
      // 팀 게임은 같은 편 좌석의 점수가 같다 → 이긴 좌석들이 1판을 나눠 가진다. 모두 같으면 무승부(협력 게임 포함)
      if (top.length === players) ties++;
      else for (const i of top) wins[i] += 1 / top.length;
    }
    const decided = games - ties;
    const fair = decided / players;
    rows.push({
      id, players, games, level, ties, illegal,
      movesMedian: median(moves), minutesMedian: Math.round(median(minutes) * 10) / 10, minutesKind: kind,
      wins: wins.map((w) => Math.round(w * 10) / 10),
      // 가장 많이 이긴 좌석과 가장 적게 이긴 좌석 중 기대값에서 더 먼 쪽
      z: fair ? Math.round((Math.max(Math.max(...wins) - fair, fair - Math.min(...wins)) / Math.sqrt(decided * (1 / players) * (1 - 1 / players))) * 10) / 10 : 0,
      minSeatShare: fair ? Math.round((Math.min(...wins) / fair) * 100) / 100 : 0,
      firstSeatShare: fair ? Math.round((wins[0] / fair) * 100) / 100 : 0,
      maxSeatShare: fair ? Math.round((Math.max(...wins) / fair) * 100) / 100 : 0,
      metaMinutes: [meta.minutes.min, meta.minutes.max], note,
    });
    const last = rows[rows.length - 1];
    console.error(`- ${id} ${players}명 ${games}판 (${Math.round((Date.now() - t0) / 1000)}초) 승 ${wins.join('/')} 무 ${ties} 첫자리 ${last.firstSeatShare}`);
  }
}

mkdirSync('out/analysis', { recursive: true });
writeFileSync('out/analysis/measure.json', JSON.stringify(rows, null, 2));
console.log(`| 게임 | 인원 | 판 | 자리별 승 | 무 | 첫 자리 몫 | 최대·최소 몫 (z) | 수(가운데) | 1인당 수 | 시간(분) | meta(분) | 위반 |`);
console.log(`|---|---|---|---|---|---|---|---|---|---|---|---|`);
for (const r of rows) {
  const coop = r.games > 0 && r.ties === r.games;
  const flag = !coop && (r.maxSeatShare > 1.5 || r.minSeatShare < 0.6) && r.z > 3 ? ' ⚠' : '';
  const time = REALTIME.has(r.id) ? '—' : `${r.minutesMedian}${r.minutesKind === 'estimate' ? '≈' : ''}`;
  const share = coop ? (r.players === 1 ? '혼자' : '협력·전원 무') : `${r.firstSeatShare}${flag}`;
  console.log(`| ${r.id} | ${r.players} | ${r.games} | ${coop ? '—' : r.wins.join('/')} | ${r.ties} | ${share} | ${coop ? '—' : `${r.maxSeatShare}·${r.minSeatShare} (${r.z})`} | ${r.movesMedian} | ${Math.round(r.movesMedian / r.players)} | ${time} | ${r.metaMinutes.join('~')} | ${r.illegal}${r.note ? ` (${r.note})` : ''} |`);
}
