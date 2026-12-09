import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'archive-clues', title: 'Archive Clues', subtitle: '사라진 기록',
  tagline: '세 번의 원본 공개로 기록 상자를 찾아요',
  description: ['담당별 단서로 여덟 상자 중 전시 기록이 든 상자를 찾아요. 원본 공개 기회를 아껴 쓰고, 과반이 같은 정답을 지목하면 성공해요.'],
  players: { min: 10, max: 12, best: [10, 12] },
  minutes: { min: 10, max: 25 }, weight: 2, tags: ['deduction', 'cooperative', 'party'],
  accent: '#226c60',
  inspiredBy: '보드게임 사이트 독자 규칙',
  icon: '<rect width="64" height="64" rx="14" fill="#226c60"/><path d="M14 24h36v27H14zM12 15h40v10H12z" fill="#f0ead5"/><path d="M24 33h16v7H24z" fill="#226c60"/>',
  highlights: ['네 가지 단서 담당', '세 번의 원본 공개', '비공개 지목 후 과반 판정'],
  customizable: ['판 수', '차례 제한시간'],
  status: 'soon', addedAt: '2026-12-09',
};
