import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'oh-hell', title: 'Oh Hell!', subtitle: '오 헬!',
  tagline: '예측한 수만큼 카드 묶음을 가져와요',
  description: ['가져갈 묶음 수를 먼저 정해요. 으뜸 무늬와 손패를 보고, 예측한 수를 맞혀 점수를 얻어요.'],
  players: { min: 3, max: 4, best: [3, 4] },
  minutes: { min: 10, max: 30 }, weight: 2, tags: ['cards', 'trick-taking'],
  accent: '#4546a0',
  icon: '<rect width="64" height="64" rx="14" fill="#4546a0"/><rect x="18" y="10" width="28" height="44" rx="5" fill="#fcf5eb"/><path d="M32 19l9 13-9 13-9-13z" fill="#4546a0"/>',
  inspiredBy: '고전 카드 게임 Oh Hell!',

  highlights: ['3~4인 개인전', '마지막 예측 제한', '예측과 실제 비교'],
  customizable: ['판 수', '차례 제한시간'],
  status: 'live', addedAt: '2026-12-09',
};
