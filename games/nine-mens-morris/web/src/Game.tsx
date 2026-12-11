import { useRef, useState, type KeyboardEvent } from 'react';
import { POINTS, type Config, type Move, type View } from '@bg/nine-mens-morris-engine';
import { ResultSheet, SeatList, SideNote, TableBanner, TableEmotes, TableLayout, TableTopBar, useChangeSound, usePeek, useTable, type GameScreenProps } from '@bg/web';

const colors = ['초록', '아이보리'];
const arrows: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};
const stages = { place: '돌 배치', slide: '돌 이동', capture: '상대 돌 포획', done: '경기 종료' } as const;

export function Board({ g, legal, submit }: { g: View; legal: Move[]; submit: (move: Move) => void }) {
  const [cursor, setCursor] = useState(0);
  const [selection, setSelection] = useState<{ revision: number; point: number } | null>(null);
  const active = selection?.revision === g.revision ? selection.point : null;
  const refs = useRef(new Map<number, HTMLButtonElement>());
  const slides = legal.filter((move) => move.type === 'slide');
  const from = new Set(slides.map((move) => move.from));
  const destinations = new Map(legal.filter((move) => move.type !== 'slide' || move.from === active).map((move) => [move.to, move]));

  function navigate(event: KeyboardEvent, x: number, y: number) {
    const dir = arrows[event.key];
    if (!dir) return;
    event.preventDefault();
    const distance = ([col, row]: number[]) => Math.abs(col - x) + Math.abs(row - y);
    const points = POINTS.map((point, i) => ({ point, i })).filter(({ point: [col, row] }) =>
      dir[0] ? row === y && (col - x) * dir[0] > 0 : col === x && (row - y) * dir[1] > 0);
    points.sort((a, b) => distance(a.point) - distance(b.point));
    if (points.length) refs.current.get(points[0].i)?.focus();
  }

  return <section className="mm-board wood-board fit-square" aria-label="나인 멘스 모리스 판" data-stage={g.stage} data-revision={g.revision} data-turn={g.turn}>
    <span className="mm-ring" aria-hidden /><span className="mm-ring" aria-hidden /><span className="mm-ring" aria-hidden />
    <span className="mm-axis north" aria-hidden /><span className="mm-axis east" aria-hidden />
    <span className="mm-axis south" aria-hidden /><span className="mm-axis west" aria-hidden />
    {POINTS.map(([x, y], point) => {
      const stone = g.board[point];
      const action = destinations.get(point);
      const selectable = from.has(point);
      const label = `${'ABCDEFG'[x]}${7 - y} · ${stone ? `${colors[stone - 1]} 돌` : '빈 교차점'}`;
      return <button key={point} type="button" className="mm-point" data-point={point} data-stone={stone} data-last={g.last === point}
        data-target={!!action} aria-label={label} aria-disabled={!action && !selectable}
        aria-pressed={selectable ? active === point : undefined} tabIndex={cursor === point ? 0 : -1}
        style={{ left: `${7 + x * 86 / 6}%`, top: `${7 + y * 86 / 6}%` }}
        ref={(el) => { if (el) refs.current.set(point, el); else refs.current.delete(point); }}
        onFocus={() => setCursor(point)} onKeyDown={(event) => navigate(event, x, y)}
        onClick={() => {
          if (action) submit(action);
          else if (selectable) setSelection(active === point ? null : { revision: g.revision, point });
        }}><span aria-hidden /></button>;
    })}
  </section>;
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const playing = g.stage !== 'done';
  const t = useTable(view, notify, { title: 'Nine Men’s Morris', turn: g.turn, playing, stepKey: g.revision });
  const seat = view.members.find(({ id, role }) => id === view.you && role === 'player')?.seat ?? -1;
  const [peek, setPeek] = usePeek(g.stage);
  useChangeSound(g.revision, !playing ? 'win' : g.stage === 'capture' ? 'thud' : 'stone');
  const counts = colors.map((_, i) => g.board.filter((stone) => stone === i + 1).length);
  const totals = colors.map((_, i) => Number(g.winner === i));
  const hint = g.stage === 'capture' ? '표시된 상대 돌 중 하나를 가져와요' : g.stage === 'place' ? '빈 교차점에 돌을 놓아요' :
    counts[g.turn] === 3 ? '돌이 세 개 남아서 빈 교차점 어디로든 옮길 수 있어요' : '내 돌을 고르고 이어진 빈 교차점으로 옮겨요';
  const reason = g.reason === 'blocked' ? '상대가 더 옮길 수 있는 돌이 없어요' : g.reason === 'stones' ? '상대 돌이 두 개 이하로 남았어요' :
    g.reason === 'repeat' ? '같은 차례와 배치가 세 번 나왔어요' : '포획 없이 100수를 두었어요';
  return <TableLayout mine={t.myTurn && playing} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={1} rounds={1} over={!playing}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {playing && <TableBanner t={t} act={act} title={t.myTurn ? '내 차례예요' : `${t.names[g.turn]} 님 차례예요`} hint={hint} />}
    </>}
    main={<>
      <div className="mm-status" aria-label={`${stages[g.stage]} 단계`}>
        <b className="mm-stage" data-stage={g.stage}>{stages[g.stage]}</b>
        {colors.map((color, i) => <span key={color} className="mm-rack" data-seat={i} data-turn={playing && g.turn === i}>
          <span className="mm-rack-name">{t.names[i]} · {color}</span>
          <span className="mm-rack-stones" aria-label={`놓을 돌 ${g.reserves[i]}개, 판에 ${counts[i]}개`}>
            {Array.from({ length: g.reserves[i] }, (_, k) => <i key={k} data-stone={i + 1} />)}
            {g.reserves[i] === 0 && <small>판에 {counts[i]}개</small>}
          </span>
        </span>)}
      </div>
      <div className="table-fit mm-fit">
        <Board g={g} legal={seat === g.turn && playing ? g.legal : []} submit={(move) => { void act('move', { move }); }} />
      </div>
    </>}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={counts.map((count, i) => ({ seat: i, badge: colors[i], score: `${count}개` }))} />
      <SideNote title="규칙">
        <div>각자 돌 9개를 번갈아 빈 교차점에 놓고, 다 놓으면 선을 따라 이웃한 빈 점으로 옮겨요</div>
        <div>한 줄에 내 돌 3개(밀)를 만들면 상대 돌 하나를 가져와요 (밀에 든 돌은 다른 돌이 없을 때만)</div>
        <div>돌이 3개 남으면 아무 빈 점으로 날아갈 수 있어요</div>
        <div>상대 돌이 2개가 되거나 움직일 수 없으면 이겨요</div>
      </SideNote>
    </>}
    overlay={!playing && (peek
      ? <button type="button" className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
        headline={g.winner === null ? '비겼어요!' : `${t.names[g.winner]} 님이 이겼어요!`} sub={reason}
        columns={['남은 돌']} rows={counts.map((count, i) => ({ seat: i, total: totals[i], rank: g.winner === null || g.winner === i ? 1 : 2, cells: [count] }))}
        matchOver round={1} status="match-over" />)}
  />;
}
