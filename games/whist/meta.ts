import type { GameMeta } from '@bg/core';

export const meta: GameMeta = {
  id: 'whist', title: 'Whist', subtitle: '휘스트',
  tagline: '맞은편과 한 팀이 되어 카드 묶음을 모아요',
  description: [
    '맞은편 사람과 한 팀이 되어 카드 묶음을 더 많이 가져오는 4인 카드 게임이에요. 하트·스페이드 같은 트릭 게임의 원조예요.',
    '돌아가며 한 장씩 내고, 가장 강한 카드를 낸 사람이 네 장을 한 묶음으로 가져가요. 처음 나온 무늬를 따라 내야 하고, 으뜸패는 어떤 무늬보다 강해요.',
    '한 판 13묶음 중 7묶음 이상을 가져오면 점수를 얻어요. 말없이 짝과 손발을 맞추는 재미가 있어요. 봇으로 빈자리를 채울 수 있어요.',
  ],
  players: { min: 4, max: 4, best: [4] },
  minutes: { min: 15, max: 35 }, weight: 2, tags: ['card', 'trick-taking', 'teams', 'hidden-info'],
  accent: '#176657',
  icon: '<rect width="64" height="64" rx="14" fill="#176657"/><path d="M12 18h26v35H12z" fill="#dfefdf"/><path d="M26 11h26v37H26z" fill="#fff9e8" stroke="#176657" stroke-width="2"/><path d="M39 18c-4 6-10 8-8 13 1 3 5 4 7 1l-2 6h6l-2-6c3 3 7 2 8-1 2-5-5-8-9-13z" fill="#176657"/>',
  inspiredBy: '고전 파트너십 카드 게임 Whist',
  highlights: ['고정 2대2 팀전', '마지막 카드로 정하는 으뜸패', '13묶음 후 팀 점수'],
  customizable: ['경기 종료 점수 3·5점', '차례 제한시간'],
  status: 'live', addedAt: '2026-12-09',
};
