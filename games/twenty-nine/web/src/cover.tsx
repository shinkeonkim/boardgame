import { CardBack, PlayingCard } from '@bg/ui';
import { CoverFan } from '@bg/web';

/** 표지: 점수가 큰 순서(J · 9 · A · 10) 하트 부채꼴 + 엎어 둔 으뜸패 */
export function Cover() {
  return <div className="tn-cover">
    <CoverFan spread={11}>
      {[11, 9, 1, 10].map((r) => <PlayingCard key={r} card={{ id: `h${r}`, suit: 1, rank: r }} size="lg" />)}
    </CoverFan>
    <span className="tn-cover-trump"><CardBack size="md" /></span>
  </div>;
}
