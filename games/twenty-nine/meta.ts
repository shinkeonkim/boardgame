import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'twenty-nine', title: 'Twenty-Nine', subtitle: '스물아홉',
  tagline: '맞은편과 팀을 이루어 입찰하고 으뜸패로 점수를 모아요',
  description: [
    '맞은편 사람과 한 팀이 되어, 약속한 점수만큼 카드를 모으는 4인 입찰 카드 게임이에요. 인도에서 널리 즐기는 게임이에요.',
    '카드 4장만 보고 우리 팀이 모을 점수(15~29)를 불러요. 가장 높게 부른 사람이 으뜸패를 몰래 정하고, 그 무늬는 누군가 따라 낼 무늬가 없을 때 비로소 공개돼요.',
    'J와 9가 가장 강하고 점수도 큰 독특한 순서 덕분에, 짝과 함께 J를 지키고 빼앗는 맛이 있어요. 봇으로 빈자리를 채울 수 있어요.',
  ],
  players: { min: 4, max: 4, best: [4] },
  minutes: { min: 15, max: 40 }, weight: 3, tags: ['card', 'trick-taking', 'teams', 'hidden-info'],
  accent: '#81512c',
  icon: '<rect width="64" height="64" rx="14" fill="#81512c"/><path d="M17 12h24v35H17z" fill="#f5e3c8"/><path d="M27 19h22v34H27z" fill="#fffbef" stroke="#81512c" stroke-width="2"/><path d="m38 26 6 8-6 8-6-8z" fill="#a03739"/>',
  inspiredBy: '남아시아의 트릭테이킹 카드 게임 Twenty-Nine',
  highlights: ['고정 2대2 팀전', '입찰과 비공개 으뜸패', '마지막 묶음까지 29점'],
  customizable: ['경기 종료 점수 ±3·±6', '차례 제한시간'],
  status: 'live', addedAt: '2026-12-08',
};
