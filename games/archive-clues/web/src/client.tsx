import { BASE_EMOTES } from '@bg/core';
import { LIMITS, type Config, type View } from '@bg/archive-clues-engine';
import { configFields } from '@bg/ui';
import type { GameClient } from '@bg/web';
import { meta } from '../../meta';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

export const client: GameClient<View, Config> = {
  id: meta.id, title: meta.title, subtitle: meta.subtitle, accent: meta.accent,
  logo: <span aria-hidden>▣</span>,
  lead: <>여덟 상자에 흩어진 단서를 맞춰 보세요. <b>과반이 기록 상자</b>를 찾으면 성공해요.</>,
  chips: ['10~12명', '협동 추리', '비공개 지목'],
  Demo: () => <div className="ac-boxes ac-demo" aria-hidden>
    <span><b>A 상자</b>아래층 · 사각 봉인</span><span><b>B 상자</b>위층 · 사각 봉인</span>
    <span><b>C 상자</b>아래층 · 원형 봉인</span>
  </div>,
  emotes: BASE_EMOTES, guide, Game, Cover,
  ConfigPanel({ config, isHost, set }) {
    const f = configFields({ config, isHost, set, limits: LIMITS });
    return <>{f.num('rounds', '판 수')}
      {f.num('turnTimerSec', '차례 제한시간', { step: 5, fmt: (n) => n ? `${n}초` : '없음' })}</>;
  },
};
