import { BASE_EMOTES } from '@bg/core';
import type { Config, State } from '@bg/kalah-engine';
import type { GameClient } from '@bg/web';
import { meta } from '../../meta';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

export const client: GameClient<State, Config> = {
  id: meta.id, title: meta.title, subtitle: meta.subtitle, accent: meta.accent,
  logo: <span aria-hidden>●</span>,
  lead: <>구멍에서 씨앗을 옮겨 <b>내 저장고</b>에 더 많이 모아요.</>,
  chips: ['2명', '씨앗 48개', '추가 차례와 포획'],
  Demo: () => <div className="kl-demo" aria-hidden><span>4</span><span>5</span><span>0</span></div>,
  emotes: BASE_EMOTES, guide, Game, Cover, ConfigPanel: () => null,
};
