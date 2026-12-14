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
// 결과: out/release-plan.json  [{ target, deployDir, hash }]  (GitHub Actions 에선 outputs: targets · count 도)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export function listTargets() {
  const targets = [];
  if (existsSync('apps/portal/deploy/kustomization.yaml')) targets.push({ target: 'portal', deployDir: 'apps/portal/deploy' });
  for (const id of readdirSync('games').sort()) {
    if (existsSync(`games/${id}/deploy/kustomization.yaml`)) targets.push({ target: id, deployDir: `games/${id}/deploy` });
  }
  return targets;
}

/** 폴더 안 파일 경로·내용으로 만든 sha256 (순서 고정) */
export function hashDir(dir) {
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
    h.update(createHash('sha256').update(readFileSync(f)).digest('hex'));
    h.update('\n');
  }
  return h.digest('hex');
}

export const deployedHash = (deployDir) => {
  const f = join(deployDir, 'bundle.sha256');
  return existsSync(f) ? readFileSync(f, 'utf8').trim() : null;
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const all = args.includes('--all');
  const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',').map((s) => s.trim()).filter(Boolean) : null;
  let targets = listTargets();
  if (only) {
    const unknown = only.filter((t) => !targets.some((x) => x.target === t));
    if (unknown.length) throw new Error(`deploy/ 가 없는 대상: ${unknown.join(', ')}`);
    targets = targets.filter((t) => only.includes(t.target));
  }
  const plan = [];
  for (const t of targets) {
    execFileSync('node', ['scripts/bundle.mjs', t.target], { stdio: ['ignore', 'ignore', 'inherit'] });
    const hash = hashDir(`out/${t.target}`);
    const before = deployedHash(t.deployDir);
    const changed = all || !!only || hash !== before;
    console.log(`${changed ? '→ 배포' : '  그대로'}  ${t.target.padEnd(18)} ${hash.slice(0, 12)}${before ? ` (지난 배포 ${before.slice(0, 12)})` : ' (첫 기록)'}`);
    if (changed) plan.push({ ...t, hash });
  }
  mkdirSync('out', { recursive: true });
  writeFileSync('out/release-plan.json', JSON.stringify(plan, null, 2));
  console.log(`\n배포할 서브 프로젝트 ${plan.length}/${targets.length}개`);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `targets=${JSON.stringify(plan.map((p) => p.target))}\ncount=${plan.length}\n`);
  }
}
