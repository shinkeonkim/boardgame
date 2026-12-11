import { BASE_EMOTES } from '@bg/core';
import type { game, View } from '@bg/cuckoo-engine';
import { PlayingCard } from '@bg/ui';
import type { GameClient } from '@bg/web';
import { meta } from '../../meta';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

type Config = typeof game.defaultConfig;
export const client: GameClient<View, Config> = {
  id: meta.id, title: meta.title, subtitle: meta.subtitle, accent: meta.accent,
  logo: <span aria-hidden>K</span>,
  lead: <>카드를 그대로 둘까요, 바꿀까요? <b>가장 낮은 카드</b>를 피해서 생명을 지켜요.</>,
  chips: ['3~12명', '카드 한 장', '생명 3개'],
  Demo: () => <div className="ck-actions" aria-hidden>
    <PlayingCard card={{ id: "heart-ace", suit: 1, rank: 1 }} /><PlayingCard card={{ id: "spade-king", suit: 0, rank: 13 }} />
  </div>,
  emotes: BASE_EMOTES, guide, Game, Cover, ConfigPanel: () => null,
};
