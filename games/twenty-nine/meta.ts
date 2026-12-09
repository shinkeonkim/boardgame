import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'twenty-nine', title: 'Twenty-Nine', subtitle: '스물아홉',
  tagline: '맞은편과 팀을 이루어 입찰하고 으뜸패로 점수를 모아요',
  description: ['처음 받은 카드로 점수를 입찰해요. 으뜸패는 낙찰자만 알고 시작하며, 같은 무늬를 낼 수 없는 첫 순간에 공개돼요.'],
  players: { min: 4, max: 4, best: [4] },
  minutes: { min: 15, max: 40 }, weight: 3, tags: ['cards', 'trick-taking', 'team'],
  accent: '#81512c',
  icon: '<rect width="64" height="64" rx="14" fill="#81512c"/><path d="M17 12h24v35H17z" fill="#f5e3c8"/><path d="M27 19h22v34H27z" fill="#fffbef" stroke="#81512c" stroke-width="2"/><path d="m38 26 6 8-6 8-6-8z" fill="#a03739"/>',
  inspiredBy: '남아시아의 트릭테이킹 카드 게임 Twenty-Nine',
  highlights: ['고정 2대2 팀전', '입찰과 비공개 으뜸패', '마지막 묶음까지 29점'],
  customizable: ['경기 종료 점수 ±3·±6', '차례 제한시간'],
  status: 'live', addedAt: '2026-12-08',
};
