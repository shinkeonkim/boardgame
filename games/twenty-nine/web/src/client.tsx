import { BASE_EMOTES } from '@bg/core';
import { LIMITS, teamOf, type Config, type View } from '@bg/twenty-nine-engine';
import { configFields, PlayingCard } from '@bg/ui';
import type { GameClient } from '@bg/web';
import { meta } from '../../meta';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

export const client: GameClient<View, Config> = {
  id: meta.id, title: meta.title, subtitle: meta.subtitle, accent: meta.accent,
  logo: <span aria-hidden>♦</span>,
  lead: <>맞은편과 한 팀이에요. 처음 받은 카드로 입찰하고 <b>으뜸패를 골라 점수를 모아요.</b></>,
  chips: ['4명', '2대2', '입찰 · 으뜸패'],
  Demo: () => <div className="tn-demo" aria-hidden>{[11, 9, 1].map((rank) => <PlayingCard key={rank} card={{ id: String(rank), suit: 2, rank }} />)}</div>,
  emotes: BASE_EMOTES, guide, Game, Cover,
  seatLabel: (seat) => `${teamOf(seat) === 0 ? '가' : '나'} 팀`,
  teamsEnabled: () => true,
  ConfigPanel({ config, isHost, set }) {
    const f = configFields({ config, isHost, set, limits: LIMITS });
    return <>
      <div className="cfg-row">
        <label htmlFor="tn-target">경기 종료 점수</label>
        <select className="tn-select" id="tn-target" value={config.target} disabled={!isHost} onChange={(e) => set({ target: e.target.value === '3' ? 3 : 6 })}>
          <option value="3">±3점</option><option value="6">±6점</option>
        </select>
      </div>
      {f.num('turnTimerSec', '차례 제한시간', { step: 5, fmt: (n) => n ? `${n}초` : '없음' })}
    </>;
  },
};
