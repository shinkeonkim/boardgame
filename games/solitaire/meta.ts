import type { GameMeta } from '@bg/core';
export const meta: GameMeta = {
  id: 'solitaire', title: 'Solitaire', subtitle: '솔리테어',
  tagline: '일곱 줄의 카드를 풀어 네 무늬를 A부터 K까지 쌓아요',
  description: [
    '52장을 모두 무늬별로 A부터 K까지 기초 더미에 쌓으면 이기는 카드 게임이에요. 혼자서 차분히 풀어도 되고, 여럿이 같은 패로 누가 먼저 다 올리는지 겨뤄도 돼요.',
    '일곱 줄에는 색을 번갈아 가며 하나씩 작은 숫자를 이어 놓고, 뒤집힌 카드를 하나씩 드러내요. 막히면 남은 더미에서 카드를 넘겨 새 카드를 꺼내요.',
    '한 장씩 넘길지 세 장씩 넘길지, 더미를 몇 번 다시 넘길지 고를 수 있어요. 1~4명, 봇과 함께 할 수 있어요.',
  ],
  players: { min: 1, max: 4, best: [1, 2] }, minutes: { min: 5, max: 15 },
  weight: 1, tags: ['card', 'simultaneous', 'quick', 'bot-friendly'],
  inspiredBy: '전통 카드 게임 클론다이크(Klondike)',
  original: { ko: '클론다이크', en: 'Klondike', by: '전통 카드 게임' },
  highlights: ['혼자 또는 1~4명이 같은 패로 경주', '한 번 눌러 옮기기 · 끌어다 놓기', '남은 카드 모두 올리기'],
  customizable: ['판 수', '한 장씩 · 세 장씩 넘기기', '더미 다시 넘기기 횟수'],
  accent: '#1f6b45',
  icon: '<rect width="64" height="64" rx="14" fill="#1f6b45"/><rect x="9" y="14" width="22" height="31" rx="4" fill="#24395e" stroke="#fff8e7" stroke-width="2"/><rect x="21" y="19" width="22" height="31" rx="4" fill="#fff8e7"/><path d="M32 27c-3-4-8-1-6 3l6 7 6-7c2-4-3-7-6-3z" fill="#c23a2e"/><rect x="36" y="11" width="20" height="28" rx="4" fill="#fff8e7" opacity=".9"/><text x="46" y="31" font-size="14" font-weight="700" text-anchor="middle" fill="#1d1d1d" font-family="Georgia,serif">A</text>',
  status: 'live', addedAt: '2026-12-12',
};
