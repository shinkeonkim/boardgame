import { game, pits, store, type Config, type State } from '@bg/kalah-engine';
import { ResultSheet, SeatList, TableBanner, TableEmotes, TableLayout, TableTopBar, Ticker, rankOf, usePeek, useTable, type GameScreenProps } from '@bg/web';

function Seeds({ count }: { count: number }) {
  return <span className="kl-seeds" aria-hidden>{Array.from({ length: Math.min(count, 9) }, (_, i) => <i key={i} />)}</span>;
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<State, Config>) {
  const g = view.game!;
  const t = useTable(view, notify, { title: 'Kalah', turn: g.turn, playing: !g.over, stepKey: g.revision });
  const [peek, setPeek] = usePeek(String(g.over));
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
    return <div className="kl-row" aria-label={`${t.names[seat]} 님의 구멍`}>
      {row.map((pit) => {
        const count = g.board[pit];
        const enabled = !g.over && player?.seat === seat && g.turn === seat && count > 0;
        const contents = <><Seeds count={count} /><b>{count}</b></>;
        const label = `${t.names[seat]} 님 ${pit % 7 + 1}번 구멍, 씨앗 ${count}개`;
        return enabled
          ? <button key={pit} type="button" className="kl-pit" data-pit={pit} data-count={count} data-last={event?.last === pit} aria-label={label}
              onClick={() => act('move', { move: { type: 'sow', pit, revision: g.revision } })}>{contents}</button>
          : <div key={pit} className="kl-pit" data-pit={pit} data-count={count} data-last={event?.last === pit} aria-label={label}>{contents}</div>;
      })}
    </div>;
  }

  return <TableLayout mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={1} over={g.over}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {!g.over && <TableBanner t={t} act={act} title={t.myTurn ? '내 차례예요' : `${t.names[g.turn]} 님 차례예요`}
        hint={event?.extra ? '저장고에 마지막 씨앗을 넣어 한 번 더 둬요' : '씨앗이 든 내 구멍을 골라요'} />}
    </>}
    main={<>
      <div className="kl-stores">
        {[top, bottom].map((seat) => <div key={seat} className="kl-store" data-store={seat} data-last={event?.last === store(seat)}>
          <span>{t.names[seat]} 님 저장고</span><b>{totals[seat]}개</b>
        </div>)}
      </div>
      <section className="kl-board" aria-label="칼라 판" data-revision={g.revision} data-turn={g.turn} data-captured={event?.captured ?? 0}
        data-extra={event?.extra ?? false} data-swept={event?.swept.join(',') ?? '0,0'}>
        <div className="kl-label">{t.names[top]} 님</div>{side(top, true)}
        {side(bottom, false)}<div className="kl-label">{t.names[bottom]} 님{t.me === bottom ? ' · 나' : ''}</div>
      </section>
      <Ticker text={message} />
    </>}
    side={<SeatList t={t} view={view} emotes={emotes} rows={totals.map((n, seat) => ({ seat, score: `저장고 ${n}개` }))} />}
    overlay={g.over && (peek
      ? <button type="button" className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
        headline={totals[0] === totals[1] ? '비겼어요!' : `${t.names[standings.indexOf(1)]} 님이 이겼어요!`}
        columns={['마지막 정산']} rows={totals.map((total, seat) => ({ seat, total, rank: standings[seat], cells: [event?.swept[seat] ?? 0] }))}
        matchOver round={1} status="match-over" />)}
  />;
}
