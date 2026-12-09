import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'whist', title: 'Whist', subtitle: '휘스트',
  tagline: '맞은편과 한 팀이 되어 카드 묶음을 모아요',
  description: ['딜러의 마지막 카드로 으뜸패가 정해져요. 같은 무늬를 내고, 더 높은 카드로 묶음을 가져와요. 여섯 묶음을 넘긴 팀이 점수를 받아요.'],
  players: { min: 4, max: 4, best: [4] },
  minutes: { min: 15, max: 35 }, weight: 2, tags: ['cards', 'trick-taking', 'team'],
  accent: '#176657',
  icon: '<rect width="64" height="64" rx="14" fill="#176657"/><path d="M12 18h26v35H12z" fill="#dfefdf"/><path d="M26 11h26v37H26z" fill="#fff9e8" stroke="#176657" stroke-width="2"/><path d="M39 18c-4 6-10 8-8 13 1 3 5 4 7 1l-2 6h6l-2-6c3 3 7 2 8-1 2-5-5-8-9-13z" fill="#176657"/>',
  inspiredBy: '고전 파트너십 카드 게임 Whist',
  highlights: ['고정 2대2 팀전', '마지막 카드로 정하는 으뜸패', '13묶음 후 팀 점수'],
  customizable: ['경기 종료 점수 3·5점', '차례 제한시간'],
  status: 'soon', addedAt: '2026-12-09',
};
