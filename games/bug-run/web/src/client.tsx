import { BASE_EMOTES } from '@bg/core';
import { EXTRA_EMOTES, LIMITS, PRESETS, SPEED_NAMES, type Config, type View } from '@bg/bug-run-engine';
import { configFields, PresetChips } from '@bg/ui';
import type { GameClient } from '@bg/web';
import { meta } from '../../meta';
import { BugIcon } from './Board';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

export const client: GameClient<View, Config> = {
  id: meta.id, title: meta.title, subtitle: meta.subtitle, accent: meta.accent, original: meta.original,
  logo: <svg viewBox="0 0 64 64" width="48" height="48" aria-hidden dangerouslySetInnerHTML={{ __html: meta.icon }} />,
  lead: <>쉬지 않고 마구 돌아다니는 벌레를, 주사위로 나온 문을 재빨리 돌려 <b>내 함정</b>으로 몰아요.</>,
  chips: ['2~4명', '실시간', '토큰 3개 먼저', '봇과 함께'],
  Demo: () => <div className="br-demo" aria-hidden><svg viewBox="-12 -12 24 24" width="56" height="56"><g className="br-demo-bug"><BugIcon size={14} /></g></svg></div>,
  emotes: [...BASE_EMOTES, ...EXTRA_EMOTES], guide, Game, Cover,
  ConfigPanel({ config, isHost, set }) {
    const f = configFields({ config, isHost, set, limits: LIMITS });
    return <>
      <PresetChips presets={PRESETS} config={config} isHost={isHost} onPick={(c) => set(c)} />
      {f.num('speed', '벌레 빠르기', { fmt: (n) => SPEED_NAMES[n] ?? '' })}
      {f.num('target', '목표 토큰', { fmt: (n) => `${n}개` })}
      {f.num('rounds', '판 수')}
      {f.num('turnTimerSec', '차례 제한시간', { fmt: (n) => (n ? `${n}초` : '없음') })}
    </>;
  },
};
