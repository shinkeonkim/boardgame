import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'hex',
  title: 'Hex',
  subtitle: '헥스',
  tagline: '육각 칸에 돌을 놓고 자기 진영의 두 변을 먼저 이어요',
  description: ['주황은 위아래, 파랑은 좌우를 이어요. 첫 돌을 본 뒤 후공이 진영을 바꿀 수 있어요.'],
  players: { min: 2, max: 2, best: [2] },
  minutes: { min: 5, max: 25 },
  weight: 2,
  tags: ['abstract', 'two-player', 'open-info'],
  inspiredBy: 'Piet Hein과 John Nash가 독립적으로 고안한 연결 게임 Hex',
  highlights: ['서로 다른 방향으로 두 변 잇기', '첫 수를 본 뒤 진영 교환'],
  customizable: ['7·9·11줄', '판 수와 차례 제한시간'],
  accent: '#246987',
  icon: '<rect width="64" height="64" rx="14" fill="#246987"/><path d="M32 8l16 9v18l-16 9-16-9V17z" fill="#f4d3ad"/><path d="M47 28l12 7v14l-12 7-12-7V35z" fill="#db8d4f"/>',
  status: 'soon',
  addedAt: '2026-12-08',
};
