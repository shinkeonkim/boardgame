import { rank, type Config, type View } from '@bg/oh-hell-engine';
import { PlayingCard, SUITS, SUIT_NAMES, cardName, seatColor } from '@bg/ui';
import { ResultSheet, SeatList, TableBanner, TableEmotes, TableLayout, TableTopBar, rankOf, usePeek, useTable, type GameScreenProps } from '@bg/web';

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const bidding = g.phase === 'bid';
  const playing = g.status === 'playing';
  const tricks = g.taken.reduce((sum, count) => sum + count, 0);
  const trump = g.indicator.suit;
  const t = useTable(view, notify, { title: 'Oh Hell!', turn: g.turn, playing,
    stepKey: `${g.round}-${g.bids.join(',')}-${tricks}-${g.trick.length}` });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const matchOver = g.status === 'match-over';
  const shown = g.trick.length ? g.trick : g.lastTrick?.plays ?? [];
  const hand = [...g.hand].sort((a, b) => a.suit - b.suit || rank(b) - rank(a));
  const ranks = rankOf(g.scores);
  const leaders = ranks.flatMap((value, seat) => value === 1 ? [t.names[seat]] : []);

  return <TableLayout mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={g.round} rounds={g.config.rounds} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {playing && <TableBanner t={t} act={act} title={t.myTurn ? '내 차례예요' : `${t.names[g.turn]} 님 차례예요`}
        hint={bidding ? '가져갈 묶음 수를 고르세요' : '먼저 나온 무늬가 있으면 따라 내요'} />}
    </>}
    main={<>
      <div className="oh-status"><span data-trump={trump}>으뜸 무늬 <b>{SUITS[trump]} {SUIT_NAMES[trump]}</b> · {cardName(g.indicator)}</span>
        <span>이번 판 <b>{g.size}묶음</b></span></div>
      <table className="oh-scores" aria-label="현재 예측과 점수">
        <thead><tr><th scope="col">이름</th><th scope="col">예측</th><th scope="col">획득</th><th scope="col">누적</th></tr></thead>
        <tbody>{g.bids.map((bid, seat) => <tr key={seat} data-seat={seat}>
          <th scope="row">{t.names[seat]}{seat === g.dealer && <small> 딜러</small>}</th>
          <td data-bid={bid ?? ''}>{bid ?? '—'}</td><td data-taken={g.taken[seat]}>{g.taken[seat]}</td><td>{g.scores[seat]}점</td>
        </tr>)}</tbody>
      </table>
      {bidding ? t.myTurn && <section className="oh-bidding" aria-label="묶음 수 예측">
        <b>가져갈 묶음 수</b>
        <div className="oh-cards">{Array.from({ length: g.size + 1 }, (_, bid) => <button key={bid} className="btn" type="button"
          disabled={!g.legalBids.includes(bid)} onClick={() => { void act('move', { move: { type: 'bid', bid } }); }}>{bid}묶음</button>)}</div>
        {g.legalBids.length < g.size + 1 && <p className="small">딜러는 예측 합계를 {g.size}묶음과 같게 만들 수 없어요.</p>}
      </section> : <section className="oh-trick" aria-label="가운데 카드" data-tricks={tricks}>
        <div className="small muted">{g.trick.length ? `${tricks + 1}번째 묶음` : g.lastTrick ? `${t.names[g.lastTrick.winner]} 님이 가져갔어요` : '첫 카드를 기다려요'}</div>
        <div className="oh-cards">{shown.map(({ seat, card }) => <div key={card.id} className="oh-play">
          <PlayingCard card={card} /><span className="small">{t.names[seat]}</span>
        </div>)}</div>
      </section>}
      {t.me >= 0 && <section className="hand-panel oh-hand" aria-label="내 손패">
        <b className="small">내 손패 · {hand.length}장</b>
        <div className="oh-cards">{hand.map((card) => {
          const legal = g.legal.includes(card.id);
          return <PlayingCard key={card.id} card={card} playable={legal}
            onClick={legal ? () => { void act('move', { move: { type: 'play', card: card.id } }); } : undefined} />;
        })}</div>
      </section>}
    </>}
    side={<SeatList t={t} view={view} emotes={emotes} rows={g.counts.map((count, seat) => ({
      seat, accent: seatColor(seat), badge: seat === g.dealer ? '딜러' : undefined, score: `${count}장`,
    }))} />}
    overlay={!playing && (peek
      ? <button className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
        headline={matchOver ? `${leaders.join(', ')} 님 ${leaders.length > 1 ? '공동 ' : ''}우승!` : '이번 판 결과'}
        columns={['예측', '획득', '이번 판 점수']}
        rows={g.scores.map((total, seat) => ({ seat, rank: ranks[seat], total,
          cells: [g.bids[seat] ?? 0, g.taken[seat], g.results.at(-1)?.points[seat] ?? 0] }))}
        matchOver={matchOver} round={g.round} status={g.status} />)}
  />;
}
