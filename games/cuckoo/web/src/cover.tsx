import { CardBack, PlayingCard } from '@bg/ui';

/** 표지: 엎어 둔 카드들 사이에서 바꿀 수 없는 K 한 장 + 하트 생명 */
export function Cover() {
  return <div className="ck-cover">
    <span className="ck-cover-back"><CardBack size="md" /></span>
    <span className="ck-cover-king"><PlayingCard card={{ id: 'k', suit: 2, rank: 13 }} size="lg" /></span>
    <span className="ck-cover-back"><CardBack size="md" /></span>
    <span className="ck-cover-lives" aria-hidden>♥ ♥ ♡</span>
  </div>;
}
