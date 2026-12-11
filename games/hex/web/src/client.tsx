import { BASE_EMOTES } from '@bg/core';
import { LIMITS, type Config, type State } from '@bg/hex-engine';
import { configFields } from '@bg/ui';
import type { GameClient } from '@bg/web';
import { meta } from '../../meta';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

export const client: GameClient<State, Config> = {
  id: meta.id,
  title: meta.title,
  subtitle: meta.subtitle,
  accent: meta.accent,
  logo: <span aria-hidden>⬡</span>,
  lead: <>육각 칸에 돌을 놓아요. <b>내 색의 두 변을 먼저</b> 이으면 이겨요.</>,
  chips: ['2명', '7·9·11줄', '첫 수 뒤 진영 교환'],
  Demo: () => <div className="hex-demo" aria-hidden><span>⬢</span><span>⬢</span><span>⬢</span></div>,
  emotes: BASE_EMOTES,
  ConfigPanel({ config, isHost, set }) {
    const f = configFields({ config, set, isHost, limits: LIMITS });
    return <>
      <div className="cfg-row">
        <label htmlFor="hex-size">판 크기</label>
        <select id="hex-size" disabled={!isHost} value={config.size} onChange={(e) => {
          const size = Number(e.target.value);
          set({ size: size === 9 || size === 11 ? size : 7 });
        }}>
          {[7, 9, 11].map((size) => <option key={size} value={size}>{size}줄</option>)}
        </select>
      </div>
      {f.num('rounds', '판 수')}
      {f.num('turnTimerSec', '차례 제한시간', { step: 5, fmt: (v) => v ? `${v}초` : '없음' })}
    </>;
  },
  Game, Cover,
  guide,
};
