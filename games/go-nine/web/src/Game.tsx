import { useRef, useState, type KeyboardEvent } from 'react';
import { KOMI, SIZE, type Config, type Move, type View } from '@bg/go-nine-engine';
import { ResultSheet, SeatList, SideNote, TableBanner, TableEmotes, TableLayout, TableTopBar, rankOf, useChangeSound, usePeek, useTable, type GameScreenProps } from '@bg/web';

const colors = ['흑', '백'];
const cols = 'ABCDEFGHJ';
const stars = new Set([20, 24, 40, 56, 60]);
const arrows: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};
export function Board({ state, placing, marking, onPoint }: { state: View; placing: boolean; marking: boolean; onPoint: (point: number) => void }) {
  const [cursor, setCursor] = useState(40);
  const refs = useRef(new Map<number, HTMLButtonElement>());
  const legal = new Set(state.legal);
  const dead = new Set(state.dead);
  function navigate(event: KeyboardEvent, x: number, y: number) {
    const offset = arrows[event.key];
    if (!offset) return;
    event.preventDefault();
    const col = Math.min(SIZE - 1, Math.max(0, x + offset[0]));
    const row = Math.min(SIZE - 1, Math.max(0, y + offset[1]));
    refs.current.get(row * SIZE + col)?.focus();
  }
  return <section className="go-board wood-board fit-square" aria-label="9×9 바둑판" data-phase={state.phase}>
    {state.board.map((stone, point) => {
      const x = point % SIZE;
      const y = Math.floor(point / SIZE);
      const enabled = (placing && legal.has(point)) || (marking && stone !== 0);
      const removed = dead.has(point);
      const owner = state.score?.owner[point] ?? 0;
      return <button type="button" key={point} className="go-point" data-point={point} data-stone={stone}
        data-territory={owner} data-dead={removed}
        aria-label={`${cols[x]}${SIZE - y}, ${stone ? `${colors[stone - 1]} 돌${removed ? ', 제거 표시' : ''}` : owner ? `${colors[owner - 1]} 영역` : '빈 교차점'}`}
        aria-pressed={marking && stone ? removed : undefined} aria-disabled={!enabled} tabIndex={cursor === point ? 0 : -1}
        ref={(element) => { if (element) refs.current.set(point, element); else refs.current.delete(point); }}
        onFocus={() => setCursor(point)} onKeyDown={(event) => navigate(event, x, y)}
        onClick={() => { if (enabled) onPoint(point); }}>
        {stone ? <span className={`go-stone stone ${stone === 1 ? 'black' : 'white'}`} data-stone={stone} data-last={state.last === point && state.phase === 'play'} aria-hidden /> :
          owner ? <span className="go-territory" data-stone={owner} aria-hidden /> :
          stars.has(point) ? <span className="go-star" aria-hidden /> : null}
      </button>;
    })}
  </section>;
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const playing = g.phase === 'play';
  const scoring = g.phase === 'score';
  const t = useTable(view, notify, { title: '9×9 Go', turn: playing ? g.turn : -1, playing, stepKey: g.revision });
  const seat = view.members.find((member) => member.id === view.you && member.role === 'player')?.seat ?? -1;
  const [peek, setPeek] = usePeek(g.phase);
  const score = g.score;
  const totals = score?.totals ?? [0, 0];
  const standings = rankOf(totals);
  const action = (type: Move['type'], point?: number) => { void act('move', { move: { type, point, revision: g.revision } }); };
  useChangeSound(g.revision, playing ? (g.passes ? null : 'stone') : 'paper');
  return <TableLayout mine={t.myTurn && playing} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={1} rounds={1} over={g.phase === 'done'}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {playing && <TableBanner t={t} act={act} title={t.myTurn ? `내 차례예요 · ${colors[g.turn]}` : `${t.names[g.turn]} 님 차례예요 · ${colors[g.turn]}`}
        hint={g.passes ? '한 번 더 넘기면 계가해요' : '돌을 놓거나 차례를 넘겨요'} />}
    </>}
    main={<>
      {scoring && <section className="go-score hand-panel" aria-label="계가 확인">
        <div className="go-score-head">
          <b>계가</b>
          {colors.map((color, i) => <span key={color} data-confirm={g.confirmed[i]}>
            <i className={`stone ${i === 0 ? 'black' : 'white'}`} aria-hidden /> {color} <b>{totals[i]}점</b> · {g.confirmed[i] ? '확인함' : '확인 대기'}
          </span>)}
        </div>
        <p className="small muted">죽은 돌을 눌러 무리 전체를 표시해요. 의견이 다르면 대국을 이어가요.</p>
        {seat >= 0 && <div className="action-row">
          <button type="button" className="btn primary" disabled={g.confirmed[seat]} onClick={() => action('confirm')}>이 계가 확인하기</button>
          <button type="button" className="btn" onClick={() => action('resume')}>계속 두기</button>
        </div>}
      </section>}
      <div className="table-fit go-fit">
        <Board state={g} placing={playing && t.myTurn && seat >= 0} marking={scoring && seat >= 0}
          onPoint={(point) => action(scoring ? 'mark' : 'place', point)} />
      </div>
      {playing && seat >= 0 && <div className="action-row go-actions">
        {/* 내 차례가 아니면 자리만 남기고 숨김 (판 크기가 차례마다 들썩이지 않게) */}
        <button type="button" className="btn go-pass" style={t.myTurn ? undefined : { visibility: 'hidden' }} onClick={() => action('pass')}>차례 넘기기</button>
      </div>}
    </>}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={colors.map((color, i) => ({
        seat: i, badge: <span className="go-seat"><i className={`stone ${i === 0 ? 'black' : 'white'}`} aria-hidden /> {color}</span>,
        score: score ? `${totals[i]}점` : `잡은 돌 ${g.captures[i]}`,
      }))} />
      <SideNote title="규칙">
        <div>흑이 먼저, 번갈아 한 수씩 두거나 차례를 넘겨요</div>
        <div>활로가 없어진 돌은 잡혀요. 자충수와 앞서 나온 판으로 되돌리는 수는 둘 수 없어요</div>
        <div>둘 다 연달아 넘기면 계가해요: 살아 있는 돌 + 둘러싼 집, 백은 덤 {KOMI}점</div>
      </SideNote>
    </>}
    overlay={g.phase === 'done' && score && (peek
      ? <button type="button" className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
        headline={`${colors[standings.indexOf(1)]}이 ${Math.abs(totals[0] - totals[1])}점 차이로 이겼어요!`}
        columns={['살아 있는 돌', '영역', '덤']}
        rows={totals.map((total, i) => ({ seat: i, rank: standings[i], total, cells: [score.stones[i], score.territory[i], i === 1 ? KOMI : 0] }))}
        matchOver round={1} status="match-over" />)}
  />;
}
