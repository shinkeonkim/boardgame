import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'dot-boxes',
  title: 'Dot Boxes',
  subtitle: '점과 상자',
  tagline: '점 사이에 선을 그어 상자를 모으는 두 사람의 눈치 싸움',
  description: [
    '점과 점 사이에 선을 하나씩 그어 상자를 만드는 2인 게임이에요. 종이와 연필로 하던 그 놀이예요.',
    '내 차례에는 선 하나를 그어요. 상자의 네 번째 변을 그으면 그 상자를 갖고 한 번 더 그어요.',
    '세 번째 변을 긋는 순간 상대에게 상자를 내주게 돼서, 마지막에 누가 긴 줄을 가져가는지 머리싸움이 벌어져요. 봇과 둘이서 할 수 있어요.',
  ],
  players: { min: 2, max: 2, best: [2] },
  minutes: { min: 5, max: 15 },
  weight: 1,
  tags: ['abstract', 'two-player', 'open-info', 'quick'],
  inspiredBy: '전통 종이 게임 Dots and Boxes',
  highlights: ['한 선으로 상자 두 개 완성', '상자를 얻으면 한 번 더 진행'],
  customizable: ['3×3 · 4×4 상자', '판 수와 차례 제한시간'],
  accent: '#256a87',
  icon: '<rect width="64" height="64" rx="14" fill="#256a87"/><path d="M16 16H48V48H16Z" fill="none" stroke="white" stroke-width="4"/><circle cx="16" cy="16" r="5" fill="white"/><circle cx="48" cy="48" r="5" fill="white"/>',
  status: 'live',
  addedAt: '2026-12-07',
};
