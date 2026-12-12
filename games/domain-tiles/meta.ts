import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'domain-tiles',
  title: 'Domain Tiles',
  subtitle: '영지 도미노',
  tagline: '땅 도미노를 골라 5×5 왕국을 짓는 가벼운 타일 게임 — 같은 땅 크기 × 왕관이 점수',
  description: [
    '땅 도미노를 이어 붙여 내 왕국을 짓고, 왕관이 있는 넓은 땅을 만들어 점수를 겨루는 2~4명 타일 게임이에요.',
    '내 차례에는 고른 도미노를 왕국에 놓고, 다음 줄에서 새 도미노를 골라요. 번호가 작은 평범한 도미노를 고르면 다음에 먼저 고르고, 왕관이 있는 좋은 도미노를 고르면 나중에 골라요.',
    '점수는 같은 땅으로 이어진 구역마다 칸 수 × 왕관 수예요. 5×5 안에 땅을 어떻게 이어 붙일지 고민하는 재미가 있어요. 2명은 7×7 큰 왕국도 고를 수 있고, 봇과 함께 할 수 있어요.',
  ],
  players: { min: 2, max: 4, best: [2, 4] },
  minutes: { min: 15, max: 25 },
  weight: 2,
  tags: ['tile-placement', 'drafting', 'spatial', 'open-info', 'bot-friendly'],
  inspiredBy: 'Kingdomino (Bruno Cathala) 메커니즘',
  original: { ko: '킹도미노', en: 'Kingdomino', by: 'Bruno Cathala' },
  accent: '#4a8f3a',
  icon: '<rect width="64" height="64" rx="14" fill="#2b3a22"/><rect x="10" y="10" width="14" height="14" rx="2" fill="#e5c24a"/><rect x="25" y="10" width="14" height="14" rx="2" fill="#e5c24a"/><rect x="40" y="10" width="14" height="14" rx="2" fill="#2f7a3a"/><rect x="10" y="25" width="14" height="14" rx="2" fill="#3b7be0"/><rect x="25" y="25" width="14" height="14" rx="2" fill="#f4ece0"/><rect x="40" y="25" width="14" height="14" rx="2" fill="#2f7a3a"/><rect x="10" y="40" width="14" height="14" rx="2" fill="#3b7be0"/><rect x="25" y="40" width="14" height="14" rx="2" fill="#8ccf5a"/><rect x="40" y="40" width="14" height="14" rx="2" fill="#6b6f78"/><path d="M28 31l2.5 3 1.5-4 1.5 4 2.5-3-1 6h-6z" fill="#d4a017"/>',
  status: 'live',
  addedAt: '2026-11-26',
  highlights: ['칸 두 번 눌러 놓기 (첫 칸 → 옆 칸) · 반대로 돌리기', '놓을 수 있는 칸만 밝게', '지금 줄·다음 줄 한눈에', '땅을 키우는 봇'],
  customizable: ['5×5 / 7×7(2명) 왕국', '성이 가운데면 +10', '꽉 채우면 +5', '판 수·제한시간'],
};
