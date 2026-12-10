import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'go-nine', title: '9×9 Go', subtitle: '9×9 바둑',
  tagline: '돌을 이어 활로를 지키고 더 넓은 영역을 만들어요',
  description: ['흑과 백이 한 수씩 두고 상대 돌의 활로를 막아요. 연속으로 넘긴 뒤 양쪽이 계가를 확인하면 승부가 나요.'],
  players: { min: 2, max: 2, best: [2] }, minutes: { min: 10, max: 30 },
  weight: 3, tags: ['abstract', 'strategy'], accent: '#73512f',
  icon: '<rect width="64" height="64" rx="14" fill="#d8ad72"/><path d="M15 15h34v34H15zM15 32h34M32 15v34" fill="none" stroke="#73512f" stroke-width="2"/><circle cx="32" cy="32" r="8" fill="#252223"/><circle cx="49" cy="49" r="8" fill="#fff9e8"/>',
  inspiredBy: '전통 전략 게임 바둑', highlights: ['9줄 바둑판', '판 전체 반복 금지', '합의 계가'],
  customizable: [], status: 'soon', addedAt: '2026-12-10',
};
