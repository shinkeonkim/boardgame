import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'cuckoo', title: 'Cuckoo', subtitle: '쿠쿠',
  tagline: '카드 한 장으로 마지막까지 살아남아요',
  description: [
    '카드 한 장으로 하는 3~12명 생존 게임이에요. 판마다 가장 낮은 카드를 든 사람이 생명을 잃고, 마지막까지 살아남으면 이겨요.',
    '내 차례에는 카드를 그대로 지키거나 옆 사람과 바꾸기만 하면 돼요. 상대가 K를 들고 있으면 바꿀 수 없어요.',
    '규칙은 30초면 익히지만, 누가 카드를 넘겨 왔는지 보며 눈치싸움이 벌어져요. 여럿이 모일수록 재미있고, 봇으로 인원을 채울 수 있어요.',
  ],
  players: { min: 3, max: 12, best: [10, 12] },
  minutes: { min: 10, max: 35 }, weight: 1, tags: ['card', 'party', 'big-group', 'player-elimination'],
  accent: '#8b5140',
  icon: '<rect width="64" height="64" rx="14" fill="#8b5140"/><rect x="18" y="10" width="28" height="44" rx="4" fill="#fff5e7"/><path d="m22 25 6 6 4-9 4 9 6-6-3 13H25z" fill="#8b5140"/>',
  inspiredBy: '전통 카드 게임 Cuckoo (Chase the Ace)',
  highlights: ['한 사람당 카드 한 장', 'K가 교환을 막아요', '생명 3개로 시작'],
  customizable: [],
  status: 'live', addedAt: '2026-12-09',
};
