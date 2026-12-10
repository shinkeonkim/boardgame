import { PlayingCard } from '@bg/ui';
import { CoverFan } from '@bg/web';

/** 표지: 으뜸패(스페이드) 높은 카드 부채꼴 + 펠트 위 한 트릭 */
export function Cover() {
  return <div className="wh-cover">
    <CoverFan spread={10}>
      {[1, 13, 12, 11, 10].map((r) => <PlayingCard key={r} card={{ id: `s${r}`, suit: 0, rank: r }} size="lg" />)}
    </CoverFan>
    <span className="wh-cover-trick">
      {[[2, 9], [2, 13], [0, 3]].map(([suit, rank], i) => <PlayingCard key={i} card={{ id: `t${i}`, suit, rank }} size="md" />)}
    </span>
  </div>;
}
