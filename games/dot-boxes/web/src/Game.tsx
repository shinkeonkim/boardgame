import type { CSSProperties, ReactNode } from 'react';
import { game, roundScores, type Config, type State } from '@bg/dot-boxes-engine';
import { seatColor } from '@bg/ui';
import { ResultSheet, SeatList, TableBanner, TableEmotes, TableLayout, TableTopBar, rankOf, usePeek, useTable, type GameScreenProps } from '@bg/web';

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
  const grid: ReactNode[] = [];
  for (let y = 0; y <= 2 * n; y++) {
    for (let x = 0; x <= 2 * n; x++) {
      const key = `${x}-${y}`;
      const horizontal = y % 2 === 0;
      if (x % 2 === y % 2) {
        if (horizontal) grid.push(<span key={key} className="db-dot" />);
        else {
          const seat = g.boxes[(y >> 1) * n + (x >> 1)];
          grid.push(<span key={key} className="db-box" style={{ color: seat < 0 ? undefined : seatColor(seat) }}>{seat < 0 ? '' : seat + 1}</span>);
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
      <div className="db-scores">{scores.map((score, seat) => <span key={seat}>{seat + 1}. {t.names[seat]} · {score}개</span>)}</div>
      <section aria-label="점과 상자 판" className="db-grid" style={{ '--db-size': n } as CSSProperties}>{grid}</section>
    </>}
    side={<SeatList t={t} view={view} emotes={emotes} rows={scores.map((score, seat) => ({ seat, accent: seatColor(seat), score: `${score}개` }))} />}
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
