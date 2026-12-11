import { useRef, useState, type KeyboardEvent } from 'react';
import { canSwap, colorOf, game, type Config, type State } from '@bg/hex-engine';
import { ResultSheet, SeatList, SideNote, TableBanner, TableEmotes, TableLayout, TableTopBar, rankOf, useChangeSound, usePeek, useTable, type GameScreenProps } from '@bg/web';

const names = ['주황', '파랑'];
const goals = ['위아래', '좌우'];
const keys: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

export function Board({ state: g, enabled, onPlace }: { state: State; enabled: boolean; onPlace: (i: number) => void }) {
  const [cursor, setCursor] = useState(0);
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const size = g.config.size;
  const width = (3 * size - 1) / 2;
  const height = (3 * size + 1) / 4;
  function navigate(e: KeyboardEvent<HTMLButtonElement>, cell: number) {
    const delta = keys[e.key];
    if (!delta) return;
    e.preventDefault();
    const x = Math.max(0, Math.min(size - 1, cell % size + delta[0]));
    const y = Math.max(0, Math.min(size - 1, Math.floor(cell / size) + delta[1]));
    buttons.current.get(y * size + x)?.focus();
  }
  const ratio = width / (height * 2 / Math.sqrt(3));
  return <div className="hex-frame wood-board" style={{ ['--ar' as string]: ratio }}>
  <section className="hex-board" aria-label="헥스 판" style={{ aspectRatio: ratio }}>
    {g.cells.map((color, i) => {
      const y = Math.floor(i / size);
      const x = i % size;
      const available = enabled && color === -1;
      const edge = y === 0 || y === size - 1 ? 'hex-v' : '';
      const side = x === 0 || x === size - 1 ? 'hex-h' : '';
      return <button type="button" key={i} data-cell={i}
        className={`hex-cell ${edge} ${side} ${g.path.includes(i) ? 'hex-win' : ''}`}
        data-color={color}
        aria-label={`${y + 1}행 ${x + 1}열, ${color < 0 ? '빈 칸' : names[color]}`}
        aria-disabled={!available}
        tabIndex={i === Math.min(cursor, g.cells.length - 1) ? 0 : -1}
        ref={(el) => { if (el) buttons.current.set(i, el); else buttons.current.delete(i); }}
        style={{ left: `${100 * (x + y / 2) / width}%`, top: `${75 * y / height}%`, width: `${100 / width}%`, height: `${100 / height}%` }}
        onFocus={() => setCursor(i)} onKeyDown={(e) => navigate(e, i)}
        onClick={() => { if (available) onPlace(i); }}
      ><span aria-hidden="true" /></button>;
    })}
  </section>
  </div>;
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<State, Config>) {
  const g = view.game!;
  const t = useTable(view, notify, { title: 'Hex', turn: g.turn, playing: g.status === 'playing', stepKey: `${g.round}-${g.moves}-${g.verticalSeat}` });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const totals = game.totals(g);
  const ranks = rankOf(totals);
  const swap = t.myTurn && canSwap(g);
  const matchOver = g.status === 'match-over';
  useChangeSound(`${g.round}-${g.moves}-${g.verticalSeat}`, g.status !== 'playing' ? 'win' : 'stone');
  return <TableLayout mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={g.round} rounds={g.config.rounds} over={matchOver}>
        <TableEmotes emotes={emotes} onEmote={onEmote} small />
      </TableTopBar>
      {g.status === 'playing' && <TableBanner t={t} act={act}
        title={t.myTurn ? '내 차례예요' : `${t.names[g.turn]} 님 차례예요`}
        hint={swap ? '빈 칸에 놓거나 첫 돌의 진영을 가져올 수 있어요' : `${names[colorOf(g, g.turn)]} 돌을 놓아요`} />}
    </>}
    main={<>
      <div className="hex-goals">{[0, 1].map((seat) => {
        const color = colorOf(g, seat);
        return <span key={seat} data-color={color}><b>{names[color]} · {goals[color]}</b> {t.names[seat]}{seat === t.me && t.names[seat] !== '나' ? ' (나)' : ''}</span>;
      })}</div>
      {swap && <div className="action-row"><button className="btn" onClick={() => act('move', { move: { type: 'swap' } })}>진영 바꾸기</button></div>}
      <div className="table-fit hex-fit">
        <Board state={g} enabled={t.myTurn && g.status === 'playing'} onPlace={(cell) => act('move', { move: { type: 'place', cell } })} />
      </div>
    </>}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={totals.map((wins, seat) => ({
        seat, badge: <span className="hex-badge" data-color={colorOf(g, seat)}>{names[colorOf(g, seat)]}</span>, score: `${wins}승`,
      }))} />
      <SideNote title="규칙">
        <div>번갈아 빈 칸에 내 색 돌을 하나씩 놓아요</div>
        <div>주황은 위아래, 파랑은 좌우 같은 색 가장자리를 내 돌로 이으면 이겨요 (비기는 일은 없어요)</div>
        <div>두 번째 사람은 첫 수 대신 첫 돌의 진영을 가져올 수 있어요</div>
      </SideNote>
    </>}
    overlay={g.status !== 'playing' && (peek
      ? <button className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
          headline={matchOver && totals[0] === totals[1] ? '비겼어요!' : `${t.names[matchOver ? ranks.indexOf(1) : g.winners.at(-1)!]} 님이 이겼어요!`}
          columns={g.winners.map((_, i) => `${i + 1}판`)}
          rows={totals.map((total, seat) => ({ seat, rank: ranks[seat], total, cells: g.winners.map((winner) => winner === seat ? '승' : '패') }))}
          matchOver={matchOver} round={g.round} status={g.status} />)}
  />;
}
