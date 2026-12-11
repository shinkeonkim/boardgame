import { BASE_EMOTES } from '@bg/core';
import type { Config, View } from '@bg/nine-mens-morris-engine';
import type { GameClient } from '@bg/web';
import { meta } from '../../meta';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

export const client: GameClient<View, Config> = {
  id: meta.id, title: meta.title, subtitle: meta.subtitle, accent: meta.accent,
  logo: <span aria-hidden>▣</span>,
  lead: <>돌을 놓거나 옮겨 <b>세 돌을 한 줄로</b> 이어요.</>,
  chips: ['2명', '돌 9개씩', '세 돌로 포획'],
  Demo: () => <div className="mm-demo" aria-hidden><i /><i /><i /></div>,
  emotes: BASE_EMOTES, guide, Game, Cover, ConfigPanel: () => null,
};
