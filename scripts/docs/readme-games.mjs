// README의 게임 표·미리보기를 games/*/meta.ts 에서 다시 만든다 (게임을 추가하면 이것만 돌리면 됨):
//   node scripts/docs/readme-games.mjs          → README.md 의 <!-- games:start --> … <!-- games:end -->, <!-- gallery:start --> … 교체
//   node scripts/docs/readme-games.mjs --check  → 바꾸지 않고, README 가 낡았으면 실패 (readme.test.ts 가 같은 검사를 한다)
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://boardgame.shinkeonkim.com';

/** 큰 갈래: 위에서부터 먼저 맞는 것 하나 */
export const GROUPS = [
  ['주사위', (g) => g.tags.includes('dice')],
  ['단어 · 그림', (g) => g.tags.some((t) => ['word', 'drawing'].includes(t))],
  ['블러핑 · 추리', (g) => g.tags.some((t) => ['bluffing', 'deduction'].includes(t))],
  ['추상 전략', (g) => g.tags.includes('abstract')],
  ['전략 · 퍼즐', (g) => g.tags.some((t) => ['tile-placement', 'spatial', 'pattern', 'grid-movement', 'engine-building'].includes(t))],
  ['카드', () => true],
];
const groupOf = (g) => GROUPS.find(([, f]) => f(g))[0];
const range = (a, b) => (a === b ? `${a}` : `${a}~${b}`);
const players = (g) => (g.id === 'flag-line' ? '2·4(팀)' : range(g.players.min, g.players.max));
const byTitle = (a, b) => a.title.localeCompare(b.title);
/** 미리보기 표 위에 따로 크게 싣는 두 게임 */
const FEATURED = ['expedition-lines', 'crown-march'];

/**
 * README 본문의 게임 구역을 다시 그린다.
 * @param readme 지금 README 내용
 * @param metas  games/<id>/meta.ts 의 meta 들 (status 상관없이 — 여기서 live 만 고름)
 * @param hasGif (id) => docs/media/<id>/gif/play.gif 가 있는지
 */
export function renderReadme(readme, metas, hasGif) {
  const games = metas.filter((m) => m.status === 'live');

  let table = '';
  for (const [name] of GROUPS) {
    const list = games.filter((g) => groupOf(g) === name).sort(byTitle);
    if (!list.length) continue;
    table += `\n**${name}** (${list.length})\n\n| 게임 | 원작 | 인원 | 시간 | 봇 | 한 줄 소개 |\n|---|---|---|---|---|---|\n`;
    for (const g of list)
      table += `| [${g.title} · ${g.subtitle}](${SITE}/games/${g.id}) | ${g.original?.ko ?? '—'} | ${players(g)} | ${range(g.minutes.min, g.minutes.max)}분 | ${g.bots === false ? '사람끼리' : '○'} | ${g.tagline} |\n`;
  }
  table += `\n모두 ${games.length}종. 규칙 메커니즘은 고전 보드게임에서 빌려 왔고, 이름·그림·화면은 직접 만들었다 (원작 이름은 팬 제작 표시로만 쓴다).\n`;

  const withGif = games.filter((g) => hasGif(g.id) && !FEATURED.includes(g.id)).sort(byTitle);
  let gallery = '\n| | |\n|---|---|\n';
  for (let i = 0; i < withGif.length; i += 2) {
    const cell = (g) => (g ? `**${g.title} · ${g.subtitle}**<br><img src="docs/media/${g.id}/gif/play.gif" alt="${g.title} 플레이" width="420">` : '');
    gallery += `| ${cell(withGif[i])} | ${cell(withGif[i + 1])} |\n`;
  }

  const put = (text, key, body) => {
    const re = new RegExp(`<!-- ${key}:start -->[\\s\\S]*?<!-- ${key}:end -->`);
    if (!re.test(text)) throw new Error(`README에 <!-- ${key}:start --> 표시가 없어요`);
    return text.replace(re, () => `<!-- ${key}:start -->${body}<!-- ${key}:end -->`);
  };
  let text = put(readme, 'games', `\n${table}\n`);
  text = put(text, 'gallery', `\n${gallery}\n`);
  // 본문 첫머리의 「게임 N종」 (한 줄짜리 구역)
  text = put(text, 'count', `${games.length}`);
  return { text, games: games.length, gallery: withGif.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ROOT = new URL('../..', import.meta.url).pathname;
  const metas = [];
  for (const id of readdirSync(join(ROOT, 'games')).sort()) {
    const metaPath = join(ROOT, 'games', id, 'meta.ts');
    if (existsSync(metaPath)) metas.push((await import(metaPath)).meta); // Node 가 타입만 지우고 읽음
  }
  const file = join(ROOT, 'README.md');
  const before = readFileSync(file, 'utf8');
  const out = renderReadme(before, metas, (id) => existsSync(join(ROOT, 'docs/media', id, 'gif/play.gif')));
  if (process.argv.includes('--check')) {
    if (out.text !== before) {
      console.error('README 게임 표가 낡았어요: node scripts/docs/readme-games.mjs');
      process.exit(1);
    }
    console.log(`README 최신 (게임 ${out.games}종)`);
  } else {
    writeFileSync(file, out.text);
    console.log(`README: 게임 ${out.games}종, 미리보기 ${out.gallery}개`);
  }
}
