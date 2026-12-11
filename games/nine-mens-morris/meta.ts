import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'nine-mens-morris', title: 'Nine Men’s Morris', subtitle: '나인 멘스 모리스',
  tagline: '돌 세 개를 이어 상대 돌을 가져와요',
  description: [
    '돌 아홉 개씩을 들고 선 위에 내 돌 세 개를 한 줄로 만드는 2인 전략 게임이에요. 한 줄을 만들 때마다 상대 돌 하나를 가져와요.',
    '처음에는 돌을 번갈아 놓고, 다 놓으면 선을 따라 한 칸씩 옮겨요. 돌이 세 개만 남으면 아무 곳으로나 날아갈 수 있어요.',
    '상대 돌을 두 개만 남기거나 꼼짝 못 하게 만들면 이겨요. 봇과 둘이서 할 수 있어요.',
  ],
  players: { min: 2, max: 2, best: [2] }, minutes: { min: 10, max: 25 },
  weight: 2, tags: ['abstract', 'two-player', 'open-info'], accent: '#386459',
  icon: '<rect width="64" height="64" rx="14" fill="#386459"/><g stroke="#f6eaca" fill="none" stroke-width="2"><rect x="10" y="10" width="44" height="44"/><rect x="20" y="20" width="24" height="24"/><path d="M32 10v10m22 12H44M32 54V44M10 32h10"/></g><g fill="#f6eaca"><circle cx="10" cy="10" r="3.5"/><circle cx="32" cy="10" r="3.5"/><circle cx="54" cy="10" r="3.5"/></g>',
  inspiredBy: '전통 전략 게임 Nine Men’s Morris', highlights: ['교차점 24개', '세 돌로 만든 줄과 포획', '세 돌이 남으면 자유 이동'],
  customizable: [], status: 'live', addedAt: '2026-12-10',
};
