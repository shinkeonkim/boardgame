import { PlayingCard } from '@bg/ui';
import { CoverFan } from '@bg/web';

/** 표지: 손패 부채꼴 + 「딱 2번」 약속 */
export function Cover() {
  return <div className="oh-cover">
    <CoverFan spread={9}>
      {[[2, 1], [0, 12], [1, 7], [3, 4], [2, 10]].map(([suit, rank]) => <PlayingCard key={`${suit}-${rank}`} card={{ id: `${suit}-${rank}`, suit, rank }} size="lg" />)}
    </CoverFan>
    <span className="oh-cover-bid"><small>약속</small><b>2</b></span>
  </div>;
}
