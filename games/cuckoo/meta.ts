import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'cuckoo', title: 'Cuckoo', subtitle: '쿠쿠',
  tagline: '카드 한 장으로 마지막까지 살아남아요',
  description: ['카드를 유지하거나 다음 사람과 바꿔요. 가장 낮은 카드를 가진 사람은 생명을 하나 잃어요. 생명을 끝까지 지키면 이겨요.'],
  players: { min: 3, max: 12, best: [10, 12] },
  minutes: { min: 10, max: 35 }, weight: 1, tags: ['cards', 'party'],
  accent: '#8b5140',
  icon: '<rect width="64" height="64" rx="14" fill="#8b5140"/><rect x="18" y="10" width="28" height="44" rx="4" fill="#fff5e7"/><path d="m22 25 6 6 4-9 4 9 6-6-3 13H25z" fill="#8b5140"/>',
  inspiredBy: '전통 카드 게임 Cuckoo (Chase the Ace)',
  highlights: ['한 사람당 카드 한 장', 'K가 교환을 막아요', '생명 3개로 시작'],
  customizable: [],
  status: 'live', addedAt: '2026-12-09',
};
