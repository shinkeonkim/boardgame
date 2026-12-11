import { BASE_EMOTES } from '@bg/core';
import { LIMITS, type Config, type State } from '@bg/dot-boxes-engine';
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
  logo: <span aria-hidden>▦</span>,
  lead: <>점 사이에 선을 그어 내 상자를 모아요. <b>상자를 완성하면 한 번 더</b> 그어요.</>,
  chips: ['2명', '3×3 · 4×4 상자'],
  Demo: () => <div className="db-demo" aria-hidden>▦</div>,
  emotes: BASE_EMOTES,
  ConfigPanel({ config, isHost, set }) {
    const f = configFields({ config, set, isHost, limits: LIMITS });
    return <>
      <div className="cfg-row">
        <label htmlFor="db-size">판 크기</label>
        <select id="db-size" disabled={!isHost} value={config.size} onChange={(e) => set({ size: e.target.value === '3' ? 3 : 4 })}>
          <option value="3">3×3 상자</option>
          <option value="4">4×4 상자</option>
        </select>
      </div>
      {f.num('rounds', '판 수')}
      {f.num('turnTimerSec', '차례 제한시간', { step: 5, fmt: (v) => v ? `${v}초` : '없음' })}
    </>;
  },
  Game, Cover,
  guide,
};
