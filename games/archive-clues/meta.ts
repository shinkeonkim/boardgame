import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'archive-clues', title: 'Archive Clues', subtitle: '사라진 기록',
  tagline: '세 번의 원본 공개로 기록 상자를 찾아요',
  description: [
    '10~12명이 한 팀이 되어 창고의 상자 8개 중 전시 기록이 든 상자 하나를 찾는 협력 추리 게임이에요.',
    '각자 비밀 단서 두 개를 받아, 차례마다 하나씩 모두에게 공개해요. 확실한 원본 단서는 방 전체에서 세 번만 쓸 수 있어서, 누가 언제 원본을 꺼낼지가 관건이에요.',
    '마지막에 한 사람씩 몰래 상자를 지목하고 과반이 정답에 모이면 성공이에요. 큰 모임에서 모두가 한 번씩 역할을 맡는 게임이에요.',
  ],
  players: { min: 10, max: 12, best: [10, 12] },
  minutes: { min: 10, max: 25 }, weight: 2, tags: ['deduction', 'cooperative', 'party', 'big-group'],
  accent: '#226c60',
  inspiredBy: '보드게임 사이트 독자 규칙',
  icon: '<rect width="64" height="64" rx="14" fill="#226c60"/><path d="M14 24h36v27H14zM12 15h40v10H12z" fill="#f0ead5"/><path d="M24 33h16v7H24z" fill="#226c60"/>',
  highlights: ['네 가지 단서 담당', '세 번의 원본 공개', '비공개 지목 후 과반 판정'],
  customizable: ['판 수', '차례 제한시간'],
  status: 'live', addedAt: '2026-12-09',
};
