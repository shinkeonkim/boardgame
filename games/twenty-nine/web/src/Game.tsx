import { useState } from 'react';
import { MAX_BID, MIN_BID, RANKS, teamOf, type Config, type Move, type View } from '@bg/twenty-nine-engine';
import { PlayingCard, SUITS, SUIT_NAMES, seatColor } from '@bg/ui';
import { ResultSheet, SeatList, TableBanner, TableEmotes, TableLayout, TableTopBar, rankOf, usePeek, useTable, type GameScreenProps } from '@bg/web';

const teams = ['가 팀', '나 팀'];
const hints = { bid: '입찰하거나 넘겨요', trump: '으뜸패 무늬를 고르면 네 장을 더 받아요', play: '같은 무늬가 있으면 그 무늬를 내요' };

function Bid({ min, send }: { min: number; send: (m: Move) => void }) {
  const [points, setPoints] = useState(min);
  return <div className="action-row">
    {min <= MAX_BID && <>
      <label className="tn-bid-label">입찰 점수
        <select className="tn-select" value={points} onChange={(e) => setPoints(Number(e.target.value))}>
          {Array.from({ length: MAX_BID - min + 1 }, (_, i) => <option key={min + i}>{min + i}</option>)}
        </select>
      </label>
      <button className="btn primary" onClick={() => send({ type: 'bid', points })}>입찰하기</button>
    </>}
    <button className="btn" onClick={() => send({ type: 'pass' })}>넘기기</button>
  </div>;
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const t = useTable(view, notify, { title: 'Twenty-Nine', turn: g.turn, playing: g.status === 'playing', stepKey: `${g.round}-${g.phase}-${g.tricks}-${g.trick.length}-${g.revealed}` });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const send = (move: Move) => { void act('move', { move }); };
  const active = t.myTurn && g.status === 'playing';
  const matchOver = g.status === 'match-over';
  const totals = [0, 1, 0, 1].map((team) => g.scores[team]);
  const ranks = rankOf(totals);
  const shown = g.trick.length ? g.trick : g.lastTrick?.plays ?? [];
  const last = g.results.at(-1);
  const hand = [...g.hand].sort((a, b) => a.suit - b.suit || RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank));
  const hint = active && g.reveal ? '같은 무늬가 없어요. 으뜸패를 공개해요.' : hints[g.phase];

  return <TableLayout mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={g.round} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {g.status === 'playing' && <TableBanner t={t} act={act} title={t.myTurn ? '내 차례예요' : `${t.names[g.turn]} 님 차례예요`} hint={hint} />}
    </>}
    main={<>
      <div className="tn-status" aria-label="입찰과 점수">
        {teams.map((name, i) => <span key={name}><b>{name}</b> {g.points[i]}점 · 경기 {g.scores[i]}점</span>)}
        <span>입찰 <b>{g.bid ? `${teams[teamOf(g.bidder)]} ${g.bid}점` : '대기 중'}</b></span>
        <span data-trump={g.trump ?? 'hidden'}>으뜸패 <b>{g.trump === null ? '비공개' : `${SUITS[g.trump]} ${SUIT_NAMES[g.trump]}`}</b></span>
      </div>
      {g.phase === 'play' && <section className="tn-trick" aria-label="가운데 카드">
        <div className="small muted">{g.trick.length ? `${g.tricks + 1}번째 묶음` : g.lastTrick ? `${t.names[g.lastTrick.winner]} 님이 가져갔어요` : '첫 카드를 기다려요'}</div>
        <div className="tn-cards">
          {shown.map(({ seat, card }) => <div key={card.id} className="tn-play">
            <PlayingCard card={card} />
            <span className="small">{t.names[seat]}</span>
          </div>)}
        </div>
      </section>}
      {active && g.phase === 'bid' && <Bid key={`${g.round}-${g.turn}-${g.bid}`} min={Math.max(MIN_BID, g.bid + 1)} send={send} />}
      {active && g.phase === 'trump' && <div className="action-row" aria-label="으뜸패 고르기">
        {([0, 1, 2, 3] as const).map((suit) => <button className="btn" key={suit} data-choose-trump={suit} onClick={() => send({ type: 'trump', suit })}>{SUITS[suit]} {SUIT_NAMES[suit]}</button>)}
      </div>}
      {active && g.reveal && <div className="action-row"><button className="btn primary" onClick={() => send({ type: 'reveal' })}>으뜸패 공개하기</button></div>}
      {t.me >= 0 && <section className="hand-panel tn-hand" aria-label="내 손패">
        <b className="small">내 손패 · {hand.length}장</b>
        <div className="tn-cards">{hand.map((card) => {
          const legal = active && g.legal.includes(card.id);
          return <PlayingCard key={card.id} card={card} className={legal ? 'tn-legal' : ''}
            playable={legal} onClick={legal ? () => send({ type: 'play', card: card.id }) : undefined} />;
        })}</div>
      </section>}
    </>}
    side={<SeatList t={t} view={view} emotes={emotes} rows={g.counts.map((count, seat) => ({
      seat, accent: seatColor(teamOf(seat)), badge: teams[teamOf(seat)], score: `${count}장`,
    }))} />}
    overlay={g.status !== 'playing' && (peek
      ? <button className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
          headline={matchOver ? `${teams[totals[0] > totals[1] ? 0 : 1]}이 이겼어요!`
            : `입찰 ${last?.delta === 1 ? '성공' : '실패'} · ${teams[teamOf(g.bidder)]}`}
          columns={['이번 판 카드 점수']}
          rows={totals.map((total, seat) => ({ seat, rank: ranks[seat], total, cells: [g.points[teamOf(seat)]] }))}
          matchOver={matchOver} round={g.round} status={g.status} />)}
  />;
}
