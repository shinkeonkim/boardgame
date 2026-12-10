import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'nine-mens-morris', title: 'Nine Men’s Morris', subtitle: '나인 멘스 모리스',
  tagline: '돌 세 개를 이어 상대 돌을 가져와요',
  description: ['돌 아홉 개를 번갈아 놓은 뒤 선을 따라 움직여요. 세 돌을 이으면 상대 돌을 하나 가져와요.'],
  players: { min: 2, max: 2, best: [2] }, minutes: { min: 10, max: 25 },
  weight: 2, tags: ['abstract', 'strategy'], accent: '#386459',
  icon: '<rect width="64" height="64" rx="14" fill="#386459"/><g stroke="#f6eaca" fill="none" stroke-width="2"><rect x="10" y="10" width="44" height="44"/><rect x="20" y="20" width="24" height="24"/><path d="M32 10v10m22 12H44M32 54V44M10 32h10"/></g><g fill="#f6eaca"><circle cx="10" cy="10" r="3.5"/><circle cx="32" cy="10" r="3.5"/><circle cx="54" cy="10" r="3.5"/></g>',
  inspiredBy: '전통 전략 게임 Nine Men’s Morris', highlights: ['교차점 24개', '세 돌로 만든 줄과 포획', '세 돌이 남으면 자유 이동'],
  customizable: [], status: 'live', addedAt: '2026-12-10',
};
