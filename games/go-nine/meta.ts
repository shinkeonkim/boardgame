import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'go-nine', title: '9×9 Go', subtitle: '9×9 바둑',
  tagline: '돌을 이어 활로를 지키고 더 넓은 영역을 만들어요',
  description: [
    '흑과 백이 번갈아 돌을 놓아 판 위 땅을 더 많이 차지하는 바둑이에요. 9×9 작은 판이라 한 판이 10~30분이면 끝나요.',
    '내 차례에는 빈 교차점에 돌 하나를 놓아요. 상대 돌 무리의 숨 쉴 곳(활로)을 모두 막으면 그 돌을 잡아요.',
    '두 사람이 연달아 넘기면 죽은 돌을 함께 표시하고, 살아 있는 돌과 둘러싼 빈 곳을 세어 승부를 가려요. 백은 덤 7.5점을 받아요. 봇과 둘이서 할 수 있어요.',
  ],
  players: { min: 2, max: 2, best: [2] }, minutes: { min: 10, max: 30 },
  weight: 3, tags: ['abstract', 'two-player', 'open-info', 'area-control'], accent: '#73512f',
  icon: '<rect width="64" height="64" rx="14" fill="#d8ad72"/><path d="M15 15h34v34H15zM15 32h34M32 15v34" fill="none" stroke="#73512f" stroke-width="2"/><circle cx="32" cy="32" r="8" fill="#252223"/><circle cx="49" cy="49" r="8" fill="#fff9e8"/>',
  inspiredBy: '전통 전략 게임 바둑', highlights: ['9줄 바둑판', '판 전체 반복 금지', '합의 계가'],
  customizable: [], status: 'live', addedAt: '2026-12-10',
};
