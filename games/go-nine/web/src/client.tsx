import { BASE_EMOTES } from '@bg/core';
import type { Config, View } from '@bg/go-nine-engine';
import type { GameClient } from '@bg/web';
import { meta } from '../../meta';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

export const client: GameClient<View, Config> = {
  id: meta.id, title: meta.title, subtitle: meta.subtitle, accent: meta.accent,
  logo: <span aria-hidden>●</span>,
  lead: <>상대 돌의 활로를 막고 <b>더 넓은 영역</b>을 만들어요.</>,
  chips: ['2명', '9×9', '백 덤 7.5점'], bots: false,
  Demo: () => <div className="go-demo" aria-hidden><i data-stone="1" /><i data-stone="2" /><i data-stone="1" /></div>,
  emotes: BASE_EMOTES, guide, Game, Cover, ConfigPanel: () => null,
};
