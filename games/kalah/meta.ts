import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'kalah', title: 'Kalah', subtitle: '칼라',
  tagline: '씨앗을 한 알씩 옮겨 내 저장고를 채워요',
  description: ['구멍에서 씨앗을 집어 한 알씩 나눠요. 마지막 씨앗이 떨어지는 곳에 따라 한 번 더 두거나 맞은편 씨앗을 가져와요.'],
  players: { min: 2, max: 2, best: [2] }, minutes: { min: 10, max: 20 },
  weight: 2, tags: ['abstract', 'strategy'], accent: '#784a2a',
  icon: '<rect width="64" height="64" rx="14" fill="#784a2a"/><rect x="6" y="18" width="52" height="28" rx="12" fill="#ebcf9a"/><path d="M20 18v28m24-28v28" stroke="#784a2a"/><g fill="#196e59"><circle cx="27" cy="27" r="4"/><circle cx="37" cy="37" r="4"/><circle cx="35" cy="26" r="3"/></g>',
  inspiredBy: '전통 만칼라 계열의 칼라',
  highlights: ['씨앗 48개', '저장고에 놓으면 추가 차례', '맞은편 씨앗 포획'],
  customizable: [], status: 'soon', addedAt: '2026-12-10',
};
