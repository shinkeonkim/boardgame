import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'oh-hell', title: 'Oh Hell!', subtitle: '오 헬!',
  tagline: '예측한 수만큼 카드 묶음을 가져와요',
  description: [
    '판마다 「이번엔 묶음을 몇 개 가져가겠다」고 예측하고, 딱 그만큼만 가져와야 점수를 받는 3~4인 카드 게임이에요.',
    '돌아가며 한 장씩 내고 가장 강한 카드가 묶음을 가져가요. 처음 나온 무늬를 따라 내야 하고, 공개된 카드의 무늬가 으뜸이에요.',
    '더 이기고 싶지 않을 때 일부러 지는 수가 필요해서, 다른 트릭 게임과는 반대 고민이 재미있어요. 손패는 1장에서 4장까지 늘었다가 줄어들어요. 봇과 함께 할 수 있어요.',
  ],
  players: { min: 3, max: 4, best: [3, 4] },
  minutes: { min: 10, max: 30 }, weight: 2, tags: ['card', 'trick-taking', 'hidden-info'],
  accent: '#4546a0',
  icon: '<rect width="64" height="64" rx="14" fill="#4546a0"/><rect x="18" y="10" width="28" height="44" rx="5" fill="#fcf5eb"/><path d="M32 19l9 13-9 13-9-13z" fill="#4546a0"/>',
  inspiredBy: '고전 카드 게임 Oh Hell!',

  highlights: ['3~4인 개인전', '마지막 예측 제한', '예측과 실제 비교'],
  customizable: ['판 수', '차례 제한시간'],
  status: 'live', addedAt: '2026-12-09',
};
