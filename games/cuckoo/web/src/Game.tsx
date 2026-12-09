import { STARTING_LIVES, type game, type Move, type View } from '@bg/cuckoo-engine';
import { CardBack, PlayingCard, seatColor } from '@bg/ui';
import { ResultSheet, SeatList, TableBanner, TableEmotes, TableLayout, TableTopBar, Ticker, rankOf, usePeek, useTable, type GameScreenProps } from '@bg/web';

type Config = typeof game.defaultConfig;
const ranks = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const playing = g.status === 'playing';
  const matchOver = g.status === 'match-over';
  const t = useTable(view, notify, { title: 'Cuckoo', turn: g.turn, playing, stepKey: `${g.round}-${g.turn}` });
  const [peek, setPeek] = usePeek(`${g.round}-${g.status}`);
  const own = g.cards[t.me];
  const target = g.nextSeat === null ? '덱에서' : `${t.names[g.nextSeat]} 님과`;
  const eligible = g.lives.filter((life) => life > 0).length;
  const latest = g.latest;
  const status = !latest ? 'A가 가장 낮고 K가 가장 높아요' :
    latest.type === 'keep' ? `${t.names[latest.seat]} 님이 카드를 유지했어요` :
    latest.type === 'king' ? 'K가 나와 교환하지 못했어요' :
    latest.target === null ? `${t.names[latest.seat]} 님이 덱에서 카드를 바꿨어요` :
    `${t.names[latest.seat]} 님과 ${t.names[latest.target]} 님이 카드를 바꿨어요`;
  const standings = rankOf(g.lives);
  const move = (type: Move['type']) => { void act('move', { move: { type, round: g.round } }); };

  return <TableLayout mine={t.myTurn} splash={t.splash} className="ck-table"
    top={<>
      <TableTopBar view={view} act={act} round={g.round} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {playing && <TableBanner t={t} act={act} title={t.myTurn ? '내 차례예요' : `${t.names[g.turn]} 님 차례예요`}
        hint={`${target} 카드를 바꿀 수 있어요`} />}
    </>}
    main={<>
      <section className="ck-turn" aria-label="내 카드">
        {own && <div className="ck-own" data-own={`${own.suit}-${own.rank}`}><PlayingCard card={{ ...own, id: `${own.suit}-${own.rank}` }} /></div>}
        <div className="ck-turn-info">
          <b>{t.me < 0 ? '관전 중' : `내 생명 ${g.lives[t.me]}/${STARTING_LIVES}`}</b>
          {t.myTurn && playing && <div className="ck-actions">
            <button type="button" className="btn" onClick={() => move('keep')}>카드 유지하기</button>
            <button type="button" className="btn primary" onClick={() => move('swap')}>{g.nextSeat === null ? '덱에서 바꾸기' : '카드 바꾸기'}</button>
          </div>}
          {t.me >= 0 && g.lives[t.me] === 0 && <span className="small muted">이번 경기에서는 남은 판을 볼 수 있어요</span>}
        </div>
      </section>
      <Ticker text={status} />
      <section className="ck-board" aria-label="참가자 카드" data-round={g.round} data-status={g.status} data-active={eligible}>
        {g.lives.map((life, seat) => {
          const card = g.cards[seat];
          return <div key={seat} className="ck-seat" data-seat={seat} data-live={life} data-turn={playing && g.turn === seat}>
            <b>{t.names[seat]}</b>
            {card ? <span className="ck-rank" data-face={card.rank}>{ranks[card.rank]}</span> :
              life > 0 ? <CardBack size="sm" /> : <span className="small muted">탈락</span>}
            <span className="small">생명 {life}{seat === g.dealer ? ' · 딜러' : ''}</span>
          </div>;
        })}
      </section>
    </>}
    side={<SeatList t={t} view={view} emotes={emotes} rows={g.lives.map((life, seat) => ({
      seat, accent: seatColor(seat), badge: seat === g.dealer ? '딜러' : undefined, score: life ? `생명 ${life}` : '탈락',
    }))} />}
    overlay={!playing && (peek
      ? <button type="button" className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
        headline={matchOver ? `${g.winners.map((seat) => t.names[seat]).join(', ')} 님 ${g.winners.length > 1 ? '공동 ' : ''}우승!` : '이번 판 결과'}
        sub={g.winners.length > 1 ? '마지막 생존자의 카드 순위가 같아서 생명을 유지해요' : `${g.lowest.map((seat) => t.names[seat]).join(', ')} 님이 생명 1개를 잃었어요`}
        columns={['카드 순위']}
        rows={g.lives.map((total, seat) => ({ seat, rank: standings[seat], total, cells: [ranks[g.cards[seat]?.rank ?? 0] || '—'] }))}
        matchOver={matchOver} round={g.round} status={g.status} />)}
  />;
}
