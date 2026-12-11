import { rank, type Config, type View } from '@bg/oh-hell-engine';
import { SUITS, SUIT_NAMES, SeatDot, cardName, seatColor } from '@bg/ui';
import { FanHand, OppSeat, ResultSheet, SeatList, SeatRing, SideNote, TableBanner, TableEmotes, TableLayout, TableTopBar, TrickFelt, emotesBySeat, rankOf, useChangeSound, usePeek, useTable, type GameScreenProps } from '@bg/web';

/** 예측과 지금까지 가져간 묶음 (맞으면 초록, 넘치면 빨강) */
function BidTag({ bid, taken, live }: { bid: number | null; taken: number; live: boolean }) {
  const state = bid === null || !live ? 'none' : taken === bid ? 'exact' : taken > bid ? 'over' : 'under';
  return <span className="oh-bid" data-state={state}>
    예측 <b data-bid={bid ?? ''}>{bid ?? '—'}</b> · 획득 <b data-taken={taken}>{taken}</b>
  </span>;
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const bidding = g.phase === 'bid';
  const playing = g.status === 'playing';
  const tricks = g.taken.reduce((sum, count) => sum + count, 0);
  const trump = g.indicator.suit;
  const stepKey = `${g.round}-${g.bids.join(',')}-${tricks}-${g.trick.length}`;
  const t = useTable(view, notify, { title: 'Oh Hell!', turn: g.turn, playing, stepKey, mySub: bidding ? '가져갈 묶음 수를 골라요' : '카드를 1장 내요' });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const { bySeat } = emotesBySeat(emotes);
  useChangeSound(stepKey, bidding ? (g.bids.some((b) => b !== null) ? 'chip' : 'deal') : g.trick.length ? 'card' : 'sweep');
  const matchOver = g.status === 'match-over';
  const flipKey = `oh${g.round}`;
  const shown = bidding ? [] : g.trick.length ? g.trick : g.lastTrick?.plays ?? [];
  const winner = !bidding && !g.trick.length && g.lastTrick ? g.lastTrick.winner : null;
  const hand = [...g.hand].sort((a, b) => a.suit - b.suit || rank(b) - rank(a));
  const legal = new Set(g.legal);
  const ranks = rankOf(g.scores);
  const leaders = ranks.flatMap((value, seat) => value === 1 ? [t.names[seat]] : []);
  const bidSum = g.bids.reduce<number>((sum, b) => sum + (b ?? 0), 0);
  const play = (id: string) => {
    if (!t.myTurn) return t.warn(t.waitingMsg);
    if (bidding) return t.warn('먼저 가져갈 묶음 수를 골라요');
    if (!legal.has(id)) return t.warn('처음 나온 무늬가 있으면 그 무늬를 내야 해요');
    void act('move', { move: { type: 'play', card: id } });
  };
  const who = t.myTurn ? '내가' : `${t.names[g.turn]} 님이`;

  return <TableLayout layout="focus" dealIn={bidding && g.bids.every((b) => b === null)} mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={g.round} rounds={g.config.rounds} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {playing && <TableBanner t={t} act={act} icon={<SeatDot seat={g.turn} size={16} />}
        title={t.myTurn ? (bidding ? '가져갈 묶음 수를 골라요' : g.trick.length ? '같은 무늬를 내요' : '카드를 1장 내서 시작해요') : `${t.names[g.turn]} 님 차례예요`}
        hint={bidding ? `이번 판은 ${g.size}묶음 · 지금까지 예측 합계 ${bidSum}` : `${tricks + 1}번째 묶음 · 으뜸 무늬 ${SUITS[trump]} ${SUIT_NAMES[trump]}`}
        steps={<span className="small muted nowrap">{g.round}/{g.config.rounds}판</span>} />}
    </>}
    main={<SeatRing players={g.bids.length} me={t.me} className="oh-ring"
      seat={(s) => <OppSeat seat={s} name={t.names[s]} count={g.counts[s]} acting={g.turn === s && playing} emote={bySeat.get(s)} flipKey={flipKey}>
        <BidTag bid={g.bids[s]} taken={g.taken[s]} live={!bidding} />
        {s === g.dealer && <span className="tag">딜러</span>}
      </OppSeat>}
      center={<TrickFelt className={bidding ? 'oh-bid-felt' : 'oh-trick'} plays={shown} names={t.names} me={t.me} winner={winner} flipKey={flipKey}
        empty={bidding ? `${who} 예측할 차례예요` : `${who} 시작해요`}
        top={<>
          <span data-trump={trump}>으뜸 무늬 <b>{SUITS[trump]} {SUIT_NAMES[trump]}</b> · {cardName(g.indicator)}</span>
          <span>이번 판 <b>{g.size}묶음</b> · 예측 합계 <b>{bidSum}</b></span>
        </>}>
        {bidding && t.myTurn && <section className="oh-bidding" aria-label="묶음 수 예측">
          <b>가져갈 묶음 수</b>
          <div className="oh-cards">{Array.from({ length: g.size + 1 }, (_, bid) => <button key={bid} className="btn" type="button"
            disabled={!g.legalBids.includes(bid)} onClick={() => { void act('move', { move: { type: 'bid', bid } }); }}>{bid}묶음</button>)}</div>
          {g.legalBids.length < g.size + 1 && <p className="small">딜러는 예측 합계를 {g.size}묶음과 같게 만들 수 없어요.</p>}
        </section>}
        {winner !== null && <span className="tt-empty small">{t.names[winner]} 님이 가져갔어요</span>}
      </TrickFelt>}
      bottom={t.me >= 0 && playing ? <FanHand className="oh-hand" cards={hand} flipKey={flipKey}
        head={<><span><SeatDot seat={t.me} size={14} /> <span>내 손패 · {hand.length}장</span></span>
          <span><BidTag bid={g.bids[t.me]} taken={g.taken[t.me]} live={!bidding} /> · {g.scores[t.me]}점</span></>}
        can={(c) => t.myTurn && !bidding && legal.has(c.id)} onPlay={(c) => play(c.id)} /> : null} />}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={g.counts.map((count, seat) => ({
        seat, accent: seatColor(seat), badge: seat === g.dealer ? '딜러' : undefined, score: `${g.scores[seat]}점`, scoreLabel: '누적 점수',
        children: <span className="muted small">손패 {count}장 · 예측 {g.bids[seat] ?? '—'} · 획득 {g.taken[seat]}</span>,
      }))} />
      <SideNote title="규칙">
        <div>판마다 가져갈 묶음 수를 미리 예측해요</div>
        <div>처음 나온 무늬가 있으면 그 무늬를 내요 · 으뜸 무늬가 가장 강해요</div>
        <div>예측을 정확히 맞히면 10점 + 가져간 묶음 수, 틀리면 0점</div>
        <div>마지막에 예측하는 딜러는 합계를 그 판 묶음 수와 같게 만들 수 없어요</div>
      </SideNote>
    </>}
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
