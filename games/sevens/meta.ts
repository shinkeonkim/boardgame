import type { GameMeta } from '@bg/core';
export const meta: GameMeta = {
  id: 'sevens', title: 'Sevens', subtitle: '세븐스',
  tagline: '네 무늬의 7부터 줄을 이어 손패를 먼저 비워요',
  description: [
    '무늬마다 7에서 시작해 숫자를 한 칸씩 이어 놓는 카드 게임이에요. 손패를 가장 먼저 비우면 이겨요.',
    '내 차례에는 줄 양 끝에 바로 이어지는 숫자 한 장을 놓아요. 놓을 수 있으면 꼭 놓아야 하고, 하나도 없을 때만 넘겨요.',
    '규칙은 단순하지만, 다른 사람이 기다리는 카드를 언제 풀어 줄지 고민하는 재미가 있어요. 3~4명, 봇과 함께 할 수 있어요.',
  ],
  players: { min: 3, max: 4, best: [4] }, minutes: { min: 5, max: 15 },
  weight: 1, tags: ['card', 'quick', 'hand-management'],
  inspiredBy: '전통 카드 게임 Fan Tan',
  highlights: ['3~4명', '네 무늬를 7부터 연결', '손패를 먼저 비우면 승리'],
  customizable: ['판 수', '차례 제한시간'],
  accent: '#176652',
  icon: '<rect width="64" height="64" rx="14" fill="#176652"/><rect x="18" y="10" width="29" height="44" rx="5" fill="#fff8e7"/><path d="M24 23h17l-11 22" fill="none" stroke="#176652" stroke-width="5"/>',
  status: 'live', addedAt: '2026-12-09',
};
