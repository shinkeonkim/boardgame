// 릴리스 계획: 배포할 서브 프로젝트를 「바뀐 것」만 고른다 (GENERAL-116).
//
//   node scripts/release/plan.mjs            # 모든 서브 프로젝트를 번들하고, 지난 배포와 결과가 다른 것만
//   node scripts/release/plan.mjs --all      # 모두 (강제)
//   node scripts/release/plan.mjs --only kalah,hex
//
// 서브 프로젝트 = deploy/kustomization.yaml 이 있는 곳 (apps/portal, games/*). 새 게임은 deploy/ 만 있으면 저절로 들어온다.
// 「바뀌었다」= 번들 결과(out/<target>: server.cjs + web/)의 sha256 이 <deploy-dir>/bundle.sha256 과 다름.
// 그래서 packages/** 를 고쳐도 실제로 그 게임의 번들이 바뀐 경우에만 다시 배포된다 (테스트·문서·다른 게임만 쓰는 코드 변경은 배포 0건).
// 그러려면 게임 번들에 다른 게임의 파일이 들어가면 안 된다: 게임 바꾸기 목록은 포털의 /catalog.json 을 받는다
// (packages/web/src/bundle-isolation.test.ts 가 지킨다). 빌드 날짜처럼 매번 바뀌는 값도 번들에 넣지 않는다.
//
// 서버 번들(server.cjs)은 esbuild 가 주석을 남긴 채 묶는다. 그래서 packages/server 의 주석 한 줄만 고쳐도 모든 게임이
// 다시 배포됐다. 해시는 주석·공백을 지운 코드로 잰다(이미지에는 원래 파일이 그대로 들어간다) — 동작이 같으면 배포 0건.
// 해시 형식이 바뀐 것은 bundle.sha256 앞의 `v2:` 로 구분한다. 예전 형식이면 예전 방법으로도 재서 같으면 「그대로」로 보고
// 형식만 v2 로 올린다(태그는 그대로 → 파드 재시작 없음).
//
// 결과: out/release-plan.json  [{ target, deployDir, hash }]  (GitHub Actions 에선 outputs: targets · count 도)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { transformSync } from 'esbuild';

export const HASH_VERSION = 'v2';

/** 해시에 쓸 내용: 서버 번들(맨 위 server.cjs)은 주석·공백을 지운 코드, 나머지(이미 압축된 web/)는 파일 그대로 */
export function hashContent(rel, buf) {
  if (rel !== 'server.cjs') return buf;
  return transformSync(buf.toString('utf8'), { minifyWhitespace: true, legalComments: 'none', loader: 'js' }).code;
}

export function listTargets() {
  const targets = [];
  if (existsSync('apps/portal/deploy/kustomization.yaml')) targets.push({ target: 'portal', deployDir: 'apps/portal/deploy' });
  for (const id of readdirSync('games').sort()) {
    if (existsSync(`games/${id}/deploy/kustomization.yaml`)) targets.push({ target: id, deployDir: `games/${id}/deploy` });
  }
  return targets;
}

/** 폴더 안 파일 경로·내용으로 만든 sha256 (순서 고정). v2 는 서버 JS 의 주석·공백을 뺀다 */
export function hashDir(dir, version = HASH_VERSION) {
  const files = [];
  const walk = (d) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else files.push(p);
    }
  };
  walk(dir);
  const h = createHash('sha256');
  for (const f of files) {
    h.update(relative(dir, f).split('\\').join('/'));
    h.update('\0');
    const rel = relative(dir, f).split('\\').join('/');
    const buf = readFileSync(f);
    h.update(createHash('sha256').update(version === 'v1' ? buf : hashContent(rel, buf)).digest('hex'));
    h.update('\n');
  }
  const hex = h.digest('hex');
  return version === 'v1' ? hex : `${version}:${hex}`;
}

/** 지난 배포와 같은 번들인가. 예전(v1) 기록이면 v1 으로 재서 비교한다 */
export function sameAsDeployed(dir, hash, before) {
  if (!before) return false;
  if (before === hash) return true;
  if (!before.includes(':')) return hashDir(dir, 'v1') === before;
  return false;
}

export const deployedHash = (deployDir) => {
  const f = join(deployDir, 'bundle.sha256');
  return existsSync(f) ? readFileSync(f, 'utf8').trim() : null;
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const all = args.includes('--all');
  const dry = args.includes('--dry'); // PR 확인용: 계획만 보여 주고 GITHUB_OUTPUT 은 쓰지 않는다
  const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',').map((s) => s.trim()).filter(Boolean) : null;
  let targets = listTargets();
  if (only) {
    const unknown = only.filter((t) => !targets.some((x) => x.target === t));
    if (unknown.length) throw new Error(`deploy/ 가 없는 대상: ${unknown.join(', ')}`);
    targets = targets.filter((t) => only.includes(t.target));
  }
  const plan = [];
  const rehash = []; // 번들은 그대로, 기록 형식만 v2 로 (bump 가 태그는 두고 bundle.sha256 만 고친다)
  for (const t of targets) {
    execFileSync('node', ['scripts/bundle.mjs', t.target], { stdio: ['ignore', 'ignore', 'inherit'] });
    const hash = hashDir(`out/${t.target}`);
    const before = deployedHash(t.deployDir);
    const same = sameAsDeployed(`out/${t.target}`, hash, before);
    const changed = all || !!only || !same;
    if (!changed && before !== hash) rehash.push({ ...t, hash });
    const short = (x) => x.replace(/^v\d+:/, '').slice(0, 12);
    console.log(`${changed ? '→ 배포' : '  그대로'}  ${t.target.padEnd(18)} ${short(hash)}${before ? ` (지난 배포 ${short(before)})` : ' (첫 기록)'}`);
    if (changed) plan.push({ ...t, hash });
  }
  mkdirSync('out', { recursive: true });
  writeFileSync('out/release-plan.json', JSON.stringify(plan, null, 2));
  writeFileSync('out/release-rehash.json', JSON.stringify(rehash, null, 2));
  console.log(`\n배포할 서브 프로젝트 ${plan.length}/${targets.length}개`);
  if (process.env.GITHUB_STEP_SUMMARY && dry) {
    const lines = [`### 이 PR 을 머지하면 배포될 서브 프로젝트: ${plan.length}/${targets.length}개`, ''];
    if (plan.length) lines.push(plan.map((p) => `\`${p.target}\``).join(' '), '');
    if (plan.length > 3) lines.push('> 공용 코드(packages/server·core·web·ui)의 **동작**이 바뀌면 그 코드가 든 모든 게임 번들이 달라져 전부 다시 배포돼요. 주석·공백만 바뀐 것은 배포하지 않아요.');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  }
  if (process.env.GITHUB_OUTPUT && !dry) {
    appendFileSync(process.env.GITHUB_OUTPUT, `targets=${JSON.stringify(plan.map((p) => p.target))}\ncount=${plan.length}\n`);
  }
}
