import type { CSSProperties, ReactNode } from 'react';
import { game, roundScores, type Config, type State } from '@bg/dot-boxes-engine';
import { seatColor } from '@bg/ui';
import { ResultSheet, SeatList, SideNote, TableBanner, TableEmotes, TableLayout, TableTopBar, rankOf, useChangeSound, usePeek, useTable, type GameScreenProps } from '@bg/web';

function adjacentBoxes(edge: number | null | undefined, n: number): number[] {
  if (edge == null || edge < 0) return [];
  if (edge < n * (n + 1)) {
    const r = Math.floor(edge / n), c = edge % n;
    return [r - 1, r].filter((y) => y >= 0 && y < n).map((y) => y * n + c);
  }
  const e = edge - n * (n + 1), r = Math.floor(e / (n + 1)), c = e % (n + 1);
  return [c - 1, c].filter((x) => x >= 0 && x < n).map((x) => r * n + x);
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<State, Config>) {
  const g = view.game!;
  const n = g.config.size;
  const t = useTable(view, notify, {
    title: 'Dot Boxes', turn: g.turn, playing: g.status === 'playing', stepKey: `${g.round}-${g.lastEdge}`,
  });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const scores = roundScores(g);
  const totals = game.totals(g);
  const ranks = rankOf(totals);
  const matchOver = g.status === 'match-over';
  // 선 하나 = 펜 소리, 상자를 닫은 선 = 칩 소리. 방금 그은 선에 붙은 상자가 주인이 있으면 그 선이 닫은 것
  const closed = adjacentBoxes(g.lastEdge, n).some((b) => g.boxes[b] >= 0);
  useChangeSound(`${g.round}-${g.lastEdge}`, g.status !== 'playing' ? 'win' : closed ? 'stamp' : 'scribble');
  const grid: ReactNode[] = [];
  for (let y = 0; y <= 2 * n; y++) {
    for (let x = 0; x <= 2 * n; x++) {
      const key = `${x}-${y}`;
      const horizontal = y % 2 === 0;
      if (x % 2 === y % 2) {
        if (horizontal) grid.push(<span key={key} className="db-dot" />);
        else {
          const seat = g.boxes[(y >> 1) * n + (x >> 1)];
          grid.push(<span key={key} className={`db-box ${seat >= 0 ? 'won' : ''}`} style={seat < 0 ? undefined : { '--seat': seatColor(seat) } as CSSProperties}
            aria-label={seat < 0 ? undefined : `${t.names[seat]} 님 상자`}>{seat < 0 ? '' : <b>{seat + 1}</b>}</span>);
        }
        continue;
      }
      const edge = horizontal ? (y >> 1) * n + (x >> 1) : n * (n + 1) + (y >> 1) * (n + 1) + (x >> 1);
      const owner = g.edges[edge];
      grid.push(
        <button key={key} className={`db-edge ${horizontal ? 'horizontal' : 'vertical'} ${edge === g.lastEdge ? 'last' : ''} ${owner >= 0 ? 'taken' : ''}`}
          style={{ color: owner < 0 ? undefined : seatColor(owner) }}
          aria-label={`${(y >> 1) + 1}행 ${(x >> 1) + 1}열 ${horizontal ? '가로선' : '세로선'}${owner < 0 ? '' : ', 그은 선'}`}
          disabled={owner >= 0 || !t.myTurn || g.status !== 'playing'}
          onClick={() => act('move', { move: { edge } })}
        />,
      );
    }
  }
  return <TableLayout mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={g.round} rounds={g.config.rounds} over={matchOver}>
        <TableEmotes emotes={emotes} onEmote={onEmote} small />
      </TableTopBar>
      {g.status === 'playing' && <TableBanner t={t} act={act} title={t.myTurn ? '내 차례예요' : `${t.names[g.turn]} 님 차례예요`} hint="빈 선 하나를 골라 그어요" />}
    </>}
    main={<>
      <div className="db-scores">{scores.map((score, seat) => <span key={seat} style={{ '--seat': seatColor(seat) } as CSSProperties} data-turn={g.status === 'playing' && g.turn === seat}>
        <b>{seat + 1}</b> {t.names[seat]} · 상자 {score}개</span>)}</div>
      <div className="table-fit db-fit">
        <section aria-label="점과 상자 판" className="db-paper fit-square"><div className="db-grid" style={{ '--db-size': n } as CSSProperties}>{grid}</div></section>
      </div>
    </>}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={scores.map((score, seat) => ({ seat, accent: seatColor(seat), score: `${score}개` }))} />
      <SideNote title="규칙">
        <div>번갈아 이웃한 두 점 사이에 선을 하나씩 그어요</div>
        <div>상자의 네 번째 선을 그으면 그 상자를 가지고 한 번 더 그어요</div>
        <div>상자가 모두 차면 끝 · 상자를 많이 가진 사람이 이겨요</div>
      </SideNote>
    </>}
    overlay={g.status !== 'playing' && (peek
      ? <button className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
          headline={totals[0] === totals[1] ? '비겼어요!' : `${t.names[ranks.indexOf(1)]} 님이 앞섰어요!`}
          columns={g.scores.map((_, i) => `${i + 1}판`)}
          rows={totals.map((total, seat) => ({ seat, rank: ranks[seat], total, cells: g.scores.map((scores) => scores[seat]) }))}
          matchOver={matchOver} round={g.round} status={g.status}
        />)}
  />;
}
