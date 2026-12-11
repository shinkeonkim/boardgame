import { BASE_EMOTES } from '@bg/core';
import { LIMITS, teamOf, type Config, type View } from '@bg/whist-engine';
import { configFields, PlayingCard } from '@bg/ui';
import type { GameClient } from '@bg/web';
import { meta } from '../../meta';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

export const client: GameClient<View, Config> = {
  id: meta.id, title: meta.title, subtitle: meta.subtitle, accent: meta.accent,
  logo: <span aria-hidden>♠</span>,
  lead: <>맞은편과 한 팀이에요. 으뜸패를 기억하고 <b>묶음을 여섯 번 넘게</b> 가져와요.</>,
  chips: ['4명', '2대2', '한 판 13묶음'],
  Demo: () => <div className="wh-cards" aria-hidden>{[13, 1, 12].map((rank) => <PlayingCard key={rank} card={{ id: String(rank), suit: 0, rank }} />)}</div>,
  emotes: BASE_EMOTES, guide, Game, Cover,
  seatLabel: (seat) => teamOf(seat) === 0 ? '가 팀' : '나 팀',
  teamsEnabled: () => true,
  ConfigPanel({ config, isHost, set }) {
    const f = configFields({ config, set, isHost, limits: LIMITS });
    return <>
      <div className="cfg-row">
        <label htmlFor="wh-target">경기 종료 점수</label>
        <select className="wh-select" id="wh-target" value={config.target} disabled={!isHost} onChange={(e) => set({ target: e.target.value === '3' ? 3 : 5 })}>
          <option value="3">3점</option><option value="5">5점</option>
        </select>
      </div>
      {f.num('turnTimerSec', '차례 제한시간', { step: 5, fmt: (n) => n ? `${n}초` : '없음' })}
    </>;
  },
};
