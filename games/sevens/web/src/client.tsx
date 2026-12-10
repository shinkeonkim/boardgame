import { BASE_EMOTES } from '@bg/core';
import { LIMITS, type Config, type View } from '@bg/sevens-engine';
import { configFields, PlayingCard } from '@bg/ui';
import type { GameClient } from '@bg/web';
import { meta } from '../../meta';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

export const client: GameClient<View, Config> = {
  id: meta.id, title: meta.title, subtitle: meta.subtitle, accent: meta.accent,
  logo: <span aria-hidden>7</span>,
  lead: <>네 무늬의 7을 놓고 숫자를 이어요. <b>손패를 먼저 비우면</b> 이겨요.</>,
  chips: ['3~4명', '52장', '7부터 잇기'],
  Demo: () => <div className="sv-cards" aria-hidden>{[6, 7, 8].map((rank) => <PlayingCard key={rank} card={{ id: String(rank), suit: 1, rank }} />)}</div>,
  emotes: BASE_EMOTES, guide, Game, Cover,
  ConfigPanel({ config, isHost, set }) {
    const f = configFields({ config, isHost, set, limits: LIMITS });
    return <>
      {f.num('rounds', '판 수')}
      {f.num('turnTimerSec', '차례 제한시간', { step: 5, fmt: (n) => n ? `${n}초` : '없음' })}
    </>;
  },
};
