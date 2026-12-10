import { BASE_EMOTES } from '@bg/core';
import { LIMITS, type Config, type View } from '@bg/oh-hell-engine';
import { configFields, PlayingCard } from '@bg/ui';
import type { GameClient } from '@bg/web';
import { meta } from '../../meta';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

export const client: GameClient<View, Config> = {
  id: meta.id, title: meta.title, subtitle: meta.subtitle, accent: meta.accent,
  logo: <span aria-hidden>♦</span>,
  lead: <>먼저 묶음 수를 예측해요. <b>예측한 수만큼 가져오면</b> 점수를 받아요.</>,
  chips: ['3~4명', '개인전', '묶음 수 예측'],
  Demo: () => <div className="oh-cards" aria-hidden>{[13, 1, 12].map((rank) => <PlayingCard key={rank} card={{ id: String(rank), suit: 2, rank }} />)}</div>,
  emotes: BASE_EMOTES, guide, Game, Cover,
  ConfigPanel({ config, isHost, set }) {
    const f = configFields({ config, isHost, set, limits: LIMITS });
    return <>
      {f.num('rounds', '판 수', { step: 2, fmt: (n) => `${n}판 · 최대 ${(n + 1) / 2}장` })}
      {f.num('turnTimerSec', '차례 제한시간', { step: 5, fmt: (n) => n ? `${n}초` : '없음' })}
    </>;
  },
};
