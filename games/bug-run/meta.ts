import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'bug-run', title: 'Bug Run', subtitle: '벌레 몰이',
  tagline: '마구 돌아다니는 벌레를, 문을 재빨리 돌려 내 함정으로 몰아요',
  description: [
    '판 위를 쉬지 않고 마구 돌아다니는 벌레를 내 함정으로 몰아넣는 2~4인 실시간 게임이에요. 판 네 귀퉁이가 함정이고, 각자 하나씩 맡아요.',
    '내 차례에는 주사위를 굴려 나온 무늬의 문 하나를 90° 돌려요. 벌레는 차례를 기다려 주지 않고, 갈림길에서 어디로 꺾을지 아무도 몰라요. 움직임을 보고 재빨리 내 함정 길을 열고 남의 함정 길을 막아요.',
    '누가 돌렸든 벌레가 빠진 함정의 주인이 토큰을 받아요. 토큰 3개를 먼저 모으면 이겨요. 봇과 함께 할 수 있어요.',
  ],
  players: { min: 2, max: 4, best: [3, 4] }, minutes: { min: 3, max: 8 },
  weight: 1, tags: ['dice', 'grid-movement', 'open-info', 'quick', 'luck'], accent: '#3d7a3a',
  icon: '<rect width="64" height="64" rx="14" fill="#3d7a3a"/><rect x="8" y="8" width="48" height="48" rx="6" fill="#e9d9b4"/><circle cx="14" cy="14" r="5" fill="#2a1a10"/><circle cx="50" cy="50" r="5" fill="#2a1a10"/><path d="M32 22v20M22 32h10" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="32" r="3.4" fill="#f4ead8" stroke="#8a5a2b" stroke-width="1.6"/><g transform="translate(44 22) rotate(30) scale(1.3)"><path d="M-3.9 -0.4L-5 -1.2M-4.1 1.8L-5.3 2.2M-3.6 3.9L-4.6 4.9M3.9 -0.4L5 -1.2M4.1 1.8L5.3 2.2M3.6 3.9L4.6 4.9" stroke="#3a2a2a" stroke-width="0.9" stroke-linecap="round"/><circle cx="0" cy="-3.3" r="2.4" fill="#3a2a2a"/><circle cx="-0.9" cy="-3.6" r="0.75" fill="#fff"/><circle cx="0.9" cy="-3.6" r="0.75" fill="#fff"/><circle cx="0" cy="1.4" r="4.3" fill="#ef5b4c" stroke="#b8352b" stroke-width="0.5"/><path d="M0 -2.8V5.6" stroke="#b8352b" stroke-width="0.55"/><g fill="#3a2a2a"><circle cx="-2.1" cy="-0.1" r="0.8"/><circle cx="2.1" cy="-0.1" r="0.8"/><circle cx="-1.9" cy="3" r="0.95"/><circle cx="1.9" cy="3" r="0.95"/></g></g>',
  inspiredBy: '라쿠카라차(La Cucaracha) 메커니즘',
  original: { ko: '라쿠카라차', en: 'La Cucaracha', by: 'Peter-Paul Joopen' },
  highlights: ['쉬지 않고 마구 돌아다니는 벌레', '문을 돌려 길을 막고 열기', '2~4명 · 봇과 함께'],
  customizable: ['벌레 빠르기', '목표 토큰 수', '판 수', '차례 제한시간'],
  status: 'live', addedAt: '2026-12-20',
};
