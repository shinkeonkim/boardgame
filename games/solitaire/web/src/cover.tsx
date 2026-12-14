import { CardBack, PlayingCard } from '@bg/ui';

/** 표지: 일곱 줄 중 네 줄과 기초 더미 (A부터 쌓인 모습) */
export function Cover() {
  const piles: [number, [number, number][]][] = [[0, [[0, 13], [1, 12], [3, 11], [2, 10]]], [2, [[3, 9], [1, 8]]], [3, [[1, 13], [0, 12]]], [4, [[2, 7]]]];
  return <div className="sl-cover">
    <div className="sl-cover-found">
      {[[0, 3], [1, 5], [2, 2], [3, 4]].map(([suit, rank]) => <PlayingCard key={suit} card={{ id: `${suit}-${rank}`, suit, rank }} size="md" />)}
    </div>
    <div className="sl-cover-tab">
      {piles.map(([downs, ups], i) => <div key={i} className="sl-cover-pile">
        {Array.from({ length: downs }, (_, k) => <CardBack key={`d${k}`} size="md" />)}
        {ups.map(([suit, rank]) => <PlayingCard key={`${suit}-${rank}`} card={{ id: `${suit}-${rank}`, suit, rank }} size="md" />)}
      </div>)}
    </div>
  </div>;
}
