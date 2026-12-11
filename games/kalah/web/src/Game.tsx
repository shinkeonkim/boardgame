import { game, pits, store, type Config, type State } from '@bg/kalah-engine';
import { ResultSheet, SeatList, SideNote, TableBanner, TableEmotes, TableLayout, TableTopBar, Ticker, rankOf, useChangeSound, usePeek, useTable, type GameScreenProps } from '@bg/web';

const BEADS = ['#2f8f6f', '#3a7fd1', '#d0533a', '#e0a43a', '#7a5bc7', '#2aa0a8'];
/** 씨앗(유리구슬)을 구멍 안에 흩어 놓는 자리: 가운데부터 바깥으로 도는 고정 무늬 (새로 그려도 같은 자리) */
function beadAt(i: number, wide: boolean): [number, number] {
  if (i === 0) return [50, 50];
  const ring = Math.ceil(Math.sqrt(i / 3));
  const angle = i * 2.399;
  const r = Math.min(36, ring * 20);
  return [50 + Math.cos(angle) * r * (wide ? 0.55 : 1), 50 + Math.sin(angle) * r * (wide ? 1.15 : 1)];
}
export function Seeds({ count, wide = false }: { count: number; wide?: boolean }) {
  const shown = Math.min(count, wide ? 40 : 18);
  return <span className="kl-seeds" aria-hidden>
    {Array.from({ length: shown }, (_, i) => {
      const [x, y] = beadAt(i, wide);
      return <i key={i} style={{ left: `${x}%`, top: `${y}%`, ['--bead' as string]: BEADS[(i * 7 + count) % BEADS.length] }} />;
    })}
  </span>;
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<State, Config>) {
  const g = view.game!;
  const t = useTable(view, notify, { title: 'Kalah', turn: g.turn, playing: !g.over, stepKey: g.revision, mySub: '씨앗이 든 내 구멍을 골라요' });
  const [peek, setPeek] = usePeek(String(g.over));
  useChangeSound(g.revision, g.over ? 'win' : g.event?.captured ? 'chips' : 'chip');
  const bottom = t.me === 1 ? 1 : 0;
  const top = 1 - bottom;
  const totals = game.totals(g);
  const standings = rankOf(totals);
  const event = g.event;
  const player = view.members.find(({ id, role }) => id === view.you && role === 'player');
  const message = !event ? '자기 쪽에서 씨앗이 있는 구멍을 골라요' :
    g.over ? `남은 씨앗을 정산했어요 · ${t.names[0]} ${event.swept[0]}개 · ${t.names[1]} ${event.swept[1]}개` :
    event.captured ? `맞은편과 마지막 씨앗을 모두 가져왔어요 · ${event.captured}개` :
    event.extra ? '마지막 씨앗이 저장고에 놓여 한 번 더 둬요' : '마지막 씨앗을 놓았어요';

  function side(seat: number, reverse: boolean) {
    const row = pits(seat);
    if (reverse) row.reverse();
    return <div className={`kl-row ${reverse ? 'far' : 'near'}`} aria-label={`${t.names[seat]} 님의 구멍`}>
      {row.map((pit) => {
        const count = g.board[pit];
        const enabled = !g.over && player?.seat === seat && g.turn === seat && count > 0;
        const contents = <><Seeds count={count} /><b className="kl-count">{count}</b></>;
        const label = `${t.names[seat]} 님 ${pit % 7 + 1}번 구멍, 씨앗 ${count}개`;
        return enabled
          ? <button key={pit} type="button" className="kl-pit" data-pit={pit} data-count={count} data-last={event?.last === pit} aria-label={label}
              onClick={() => act('move', { move: { type: 'sow', pit, revision: g.revision } })}>{contents}</button>
          : <div key={pit} className="kl-pit" data-pit={pit} data-count={count} data-last={event?.last === pit} aria-label={label}>{contents}</div>;
      })}
    </div>;
  }
  const storeBox = (seat: number) => <div className="kl-store" data-store={seat} data-last={event?.last === store(seat)} data-side={seat === bottom ? 'near' : 'far'}
    aria-label={`${t.names[seat]} 님 저장고, 씨앗 ${totals[seat]}개`}>
    <Seeds count={totals[seat]} wide />
    <b className="kl-count">{totals[seat]}개</b>
  </div>;

  return <TableLayout mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={1} rounds={1} over={g.over}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {!g.over && <TableBanner t={t} act={act} title={t.myTurn ? '씨앗이 든 내 구멍을 골라요' : `${t.names[g.turn]} 님 차례예요`}
        hint={event?.extra ? '저장고에 마지막 씨앗을 넣어 한 번 더 둬요' : '고른 구멍의 씨앗을 오른쪽으로 한 개씩 뿌려요'} />}
    </>}
    main={<>
      <div className="table-fit kl-fit"><div className="kl-wrap">
        <div className="kl-name far">{t.names[top]} · 저장고 {totals[top]}개</div>
        <section className="kl-board wood-board dark" aria-label="칼라 판" data-revision={g.revision} data-turn={g.turn} data-captured={event?.captured ?? 0}
          data-extra={event?.extra ?? false} data-swept={event?.swept.join(',') ?? '0,0'}>
          {storeBox(top)}
          {side(top, true)}
          {side(bottom, false)}
          {storeBox(bottom)}
        </section>
        <div className="kl-name near">{t.names[bottom]}{t.me === bottom && t.names[bottom] !== '나' ? ' (나)' : ''} · 저장고 {totals[bottom]}개</div>
      </div></div>
      <Ticker text={message} />
    </>}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={totals.map((n, seat) => ({ seat, score: `저장고 ${n}개` }))} />
      <SideNote title="규칙">
        <div>내 쪽 구멍 하나의 씨앗을 모두 집어 오른쪽으로 한 개씩 뿌려요 (상대 저장고는 건너뛰어요)</div>
        <div>마지막 씨앗이 내 저장고에 들어가면 한 번 더 둬요</div>
        <div>마지막 씨앗이 내 쪽 빈 구멍에 떨어지면 맞은편 씨앗과 함께 가져와요</div>
        <div>한쪽 구멍이 모두 비면 끝, 남은 씨앗은 그쪽 사람 저장고로 · 많이 모은 사람이 이겨요</div>
      </SideNote>
    </>}
    overlay={g.over && (peek
      ? <button type="button" className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
        headline={totals[0] === totals[1] ? '비겼어요!' : `${t.names[standings.indexOf(1)]} 님이 이겼어요!`}
        columns={['마지막 정산']} rows={totals.map((total, seat) => ({ seat, total, rank: standings[seat], cells: [event?.swept[seat] ?? 0] }))}
        matchOver round={1} status="match-over" />)}
  />;
}
