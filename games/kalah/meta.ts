import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'kalah', title: 'Kalah', subtitle: '칼라',
  tagline: '씨앗을 한 알씩 옮겨 내 저장고를 채워요',
  description: [
    '구멍에 든 씨앗을 한 알씩 옮겨 내 저장고에 더 많이 모으는 2인 게임이에요. 아프리카·아시아에서 오래 즐겨 온 만칼라 놀이 중 가장 널리 알려진 방식이에요.',
    '내 차례에는 내 쪽 구멍 하나를 골라 그 안의 씨앗을 오른쪽으로 한 알씩 나눠 놓기만 하면 돼요. 마지막 씨앗이 내 저장고에 들어가면 한 번 더 두고, 내 쪽 빈 구멍에 떨어지면 맞은편 씨앗까지 가져와요.',
    '규칙은 1분이면 익히지만, 몇 수 앞을 세어 한 번 더 두기와 가져오기를 이어 가는 맛이 있어요. 봇과 둘이서 연습할 수 있어요.',
  ],
  players: { min: 2, max: 2, best: [2] }, minutes: { min: 10, max: 20 },
  weight: 2, tags: ['abstract', 'two-player', 'open-info', 'quick'], accent: '#784a2a',
  icon: '<rect width="64" height="64" rx="14" fill="#784a2a"/><rect x="6" y="18" width="52" height="28" rx="12" fill="#ebcf9a"/><path d="M20 18v28m24-28v28" stroke="#784a2a"/><g fill="#196e59"><circle cx="27" cy="27" r="4"/><circle cx="37" cy="37" r="4"/><circle cx="35" cy="26" r="3"/></g>',
  inspiredBy: '전통 만칼라 계열의 칼라',
  highlights: ['씨앗 48개', '저장고에 놓으면 추가 차례', '맞은편 씨앗 포획'],
  customizable: [], status: 'live', addedAt: '2026-12-10',
};
