import type { CSSProperties } from 'react';
import { seatColor } from '@bg/ui';

/** 표지: 모눈 공책 위에 두 사람이 그은 선과 도장 찍은 상자 */
export function Cover() {
  const n = 3;
  const owners = [0, 0, 1, -1, 1, -1, -1, -1, -1];
  const cells = [];
  for (let y = 0; y <= 2 * n; y++) for (let x = 0; x <= 2 * n; x++) {
    const key = `${x}-${y}`;
    if (x % 2 === 0 && y % 2 === 0) cells.push(<span key={key} className="db-dot" />);
    else if (x % 2 === 1 && y % 2 === 1) {
      const seat = owners[(y >> 1) * n + (x >> 1)];
      cells.push(<span key={key} className={`db-box ${seat >= 0 ? 'won' : ''}`} style={seat < 0 ? undefined : { '--seat': seatColor(seat) } as CSSProperties}>{seat < 0 ? '' : <b>{seat + 1}</b>}</span>);
    } else {
      const near = [x - 1, x + 1].flatMap((bx) => [y - 1, y + 1].map((by) => [bx, by])).filter(([bx, by]) => bx >= 0 && by >= 0 && bx < 2 * n && by < 2 * n && bx % 2 === 1 && by % 2 === 1)
        .map(([bx, by]) => owners[(by >> 1) * n + (bx >> 1)]);
      const owner = near.find((o) => o >= 0) ?? ((x + y) % 3 === 0 ? 1 : -1);
      cells.push(<span key={key} className={`db-edge ${y % 2 === 0 ? 'horizontal' : 'vertical'} ${owner >= 0 ? 'taken' : ''}`} style={{ color: owner < 0 ? undefined : seatColor(owner) }} />);
    }
  }
  return <div className="db-cover"><section className="db-paper"><div className="db-grid" style={{ '--db-size': n } as CSSProperties}>{cells}</div></section></div>;
}
