import { LIMITS, PRESETS, type Config, type View } from '@bg/solitaire-engine';
import { configFields, PlayingCard, PresetChips } from '@bg/ui';
import type { GameClient } from '@bg/web';
import { EXTRA_EMOTES } from '@bg/solitaire-engine';
import { BASE_EMOTES } from '@bg/core';
import { meta } from '../../meta';
import { Game } from './Game';
import { Cover } from './cover';
import { guide } from './guide';

export const client: GameClient<View, Config> = {
  id: meta.id, title: meta.title, subtitle: meta.subtitle, accent: meta.accent, original: meta.original,
  // 메타 아이콘(게임 찾기 · 게임 바꾸기와 같은 그림)을 첫 화면 로고로
  logo: <svg viewBox="0 0 64 64" width="48" height="48" aria-hidden dangerouslySetInnerHTML={{ __html: meta.icon }} />,
  lead: <>일곱 줄을 풀어 네 무늬를 <b>A부터 K까지</b> 쌓아요. 혼자 해도, 같은 패로 겨뤄도 돼요.</>,
  chips: ['1~4명', '52장', '같은 패로 경주'],
  Demo: () => <div className="sl-demo" aria-hidden>{[[0, 13], [1, 12], [3, 11]].map(([suit, rank]) => <PlayingCard key={rank} card={{ id: `${suit}-${rank}`, suit, rank }} />)}</div>,
  emotes: [...BASE_EMOTES, ...EXTRA_EMOTES], guide, Game, Cover,
  ConfigPanel({ config, isHost, set }) {
    const f = configFields({ config, isHost, set, limits: LIMITS });
    return <>
      <PresetChips presets={PRESETS} config={config} isHost={isHost} onPick={(c) => set(c)} />
      {f.choice('draw', '넘기는 장수', [{ value: '1', label: '한 장씩' }, { value: '3', label: '세 장씩' }], '세 장씩이면 맨 위 카드만 쓸 수 있어 더 어려워요')}
      {f.bool('unlimited', '더미를 몇 번이든 다시 넘기기')}
      {!config.unlimited && f.num('redeals', '다시 넘기기 횟수', { fmt: (n) => (n ? `${n}번` : '없음') })}
      {f.num('rounds', '판 수')}
    </>;
  },
};
