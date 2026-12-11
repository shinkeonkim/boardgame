// 릴리스 계획(out/release-plan.json)의 서브 프로젝트마다 kustomization 이미지 태그와 bundle.sha256 을 갱신한다.
//   node scripts/release/bump.mjs sha-1234567
// 이미지가 모두 올라간 뒤 한 번만 불리고, 워크플로가 결과를 커밋 하나로 남긴다 (예전: 서브 프로젝트마다 커밋 1개씩).
// 앞선 릴리스가 이미 같은 번들을 배포했으면(bundle.sha256 이 같으면) 건너뛴다 — 같은 내용으로 파드를 다시 띄우지 않게.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deployedHash } from './plan.mjs';

const tag = process.argv[2];
if (!/^sha-[0-9a-f]{7,}$/.test(tag ?? '')) throw new Error('usage: node scripts/release/bump.mjs sha-xxxxxxx');
const plan = JSON.parse(readFileSync('out/release-plan.json', 'utf8'));
const force = process.argv.includes('--force');
const bumped = [];
for (const { target, deployDir, hash } of plan) {
  if (!force && deployedHash(deployDir) === hash) { console.log(`  이미 배포됨  ${target}`); continue; }
  const kz = join(deployDir, 'kustomization.yaml');
  const src = readFileSync(kz, 'utf8');
  const image = `ghcr.io/shinkeonkim/boardgame-${target}`;
  if (!src.includes(`name: ${image}`)) throw new Error(`${kz} 에 ${image} 이미지가 없어요`);
  const next = src.replace(/(\n\s*newTag:\s*)\S+/, `$1${tag}`);
  if (next === src && !src.includes(`newTag: ${tag}`)) throw new Error(`${kz} 에 newTag 가 없어요`);
  writeFileSync(kz, next);
  writeFileSync(join(deployDir, 'bundle.sha256'), `${hash}\n`);
  bumped.push(target);
  console.log(`→ ${target} ${tag}`);
}
writeFileSync('out/release-bumped.txt', bumped.join(' '));
console.log(`\n태그를 올린 서브 프로젝트 ${bumped.length}개`);
