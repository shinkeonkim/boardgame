import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'dot-boxes',
  title: 'Dot Boxes',
  subtitle: '점과 상자',
  tagline: '점 사이에 선을 그어 상자를 모으는 두 사람의 눈치 싸움',
  description: ['선을 그어 상자의 네 변을 채우면 내 상자가 돼요. 상자를 완성하면 한 번 더 그어요.'],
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
