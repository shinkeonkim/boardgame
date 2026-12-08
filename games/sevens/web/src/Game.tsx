import { sequence, type Config, type View } from '@bg/sevens-engine';
import { PlayingCard, SUITS, SUIT_NAMES, cardName, isRed, seatColor } from '@bg/ui';
import { ResultSheet, SeatList, TableBanner, TableEmotes, TableLayout, TableTopBar, Ticker, rankOf, usePeek, useTable, type GameScreenProps } from '@bg/web';

const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const t = useTable(view, notify, { title: 'Sevens', turn: g.turn, playing: g.status === 'playing',
    stepKey: `${g.round}-${g.turn}-${g.counts.join('-')}` });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const matchOver = g.status === 'match-over';
  const active = t.myTurn && g.status === 'playing';
  const totals = g.counts.map((_, seat) => g.winners.filter((winner) => winner === seat).length);
  const ranking = rankOf(totals);
  const leaders = ranking.flatMap((rank, seat) => rank === 1 ? [t.names[seat]] : []);
  const hand = [...g.hand].sort((a, b) => a.suit - b.suit || sequence(a.rank) - sequence(b.rank));
  const last = g.last;
  const message = !last ? '7부터 시작해요' : last.type === 'pass'
    ? `${t.names[last.seat]} 님이 넘겼어요` : `${t.names[last.seat]} 님이 ${cardName(last.card)}을 놓았어요`;

  return <TableLayout mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={g.round} rounds={g.config.rounds} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {g.status === 'playing' && <TableBanner t={t} act={act} title={t.myTurn ? '내 차례예요' : `${t.names[g.turn]} 님 차례예요`}
        hint={active && !g.legal.length ? '놓을 카드가 없어요. 차례를 넘겨요.' : '7을 놓거나 같은 무늬의 끝에 이어 놓아요'} />}
    </>}
    main={<>
      <div className="sv-counts">{g.counts.map((count, seat) => <span key={seat}>{t.names[seat]} · {count}장</span>)}</div>
      <section className="sv-board" aria-label="무늬별 카드 줄">
        {g.spans.map((span, suit) => <div key={suit} className={`sv-track ${isRed(suit) ? 'sv-red' : ''}`} aria-label={SUIT_NAMES[suit]}>
          <b className="sv-suit" aria-hidden>{SUITS[suit]}</b>
          {ranks.map((rank, i) => {
            const value = i + 2;
            const filled = span !== null && value >= span.low && value <= span.high;
            const latest = last?.type === 'play' && last.card.suit === suit && sequence(last.card.rank) === value;
            return <span key={rank} className={`sv-cell ${filled ? 'filled' : ''} ${value === 7 ? 'seed' : ''} ${latest ? 'latest' : ''}`}
              aria-label={`${rank} ${filled ? '놓음' : '빈 칸'}`}>{rank}</span>;
          })}
        </div>)}
      </section>
      <Ticker text={message} />
      {active && !g.legal.length && <div className="action-row"><button className="btn primary" onClick={() => act('move', { move: { type: 'pass' } })}>넘기기</button></div>}
      {t.me >= 0 && <section className="hand-panel sv-hand" aria-label="내 손패">
        <b className="small">내 손패 · {hand.length}장</b>
        <div className="sv-cards">{hand.map((card) => {
          const available = active && g.legal.includes(card.id);
          return <PlayingCard key={card.id} card={card} playable={available}
            onClick={available ? () => { void act('move', { move: { type: 'play', card: card.id } }); } : undefined} />;
        })}</div>
      </section>}
    </>}
    side={<SeatList t={t} view={view} emotes={emotes} rows={g.counts.map((count, seat) => ({
      seat, accent: seatColor(seat), score: `${count}장`, badge: seat === g.dealer ? '딜러' : undefined,
    }))} />}
    overlay={g.status !== 'playing' && (peek
      ? <button className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
        headline={matchOver && leaders.length > 1 ? `${leaders.join(', ')} 님 공동 우승!`
          : `${matchOver ? leaders[0] : t.names[g.winners.at(-1)!]} 님이 이겼어요!`}
        columns={['남은 카드']}
        rows={totals.map((total, seat) => ({ seat, rank: ranking[seat], total, cells: [g.counts[seat]] }))}
        matchOver={matchOver} round={g.round} status={g.status} />)}
  />;
}
