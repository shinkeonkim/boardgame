import { PlayingCard } from '@bg/ui';

/** 표지: 무늬별 7에서 양옆으로 이어 놓은 줄 */
export function Cover() {
  const rows: [number, number[]][] = [[0, [5, 6, 7, 8]], [1, [6, 7, 8, 9, 10]], [2, [7]], [3, [4, 5, 6, 7, 8]]];
  return <div className="sv-cover">
    {rows.map(([suit, ranks]) => <div key={suit} className="sv-cover-row">
      {ranks.map((rank) => <PlayingCard key={rank} card={{ id: `${suit}-${rank}`, suit, rank }} size="md" />)}
    </div>)}
  </div>;
}
