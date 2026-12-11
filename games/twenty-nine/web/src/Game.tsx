import { useState } from 'react';
import { MAX_BID, MIN_BID, RANKS, teamOf, type Config, type Move, type View } from '@bg/twenty-nine-engine';
import { SUITS, SUIT_NAMES, SeatDot, seatColor } from '@bg/ui';
import { FanHand, OppSeat, ResultSheet, SeatList, SeatRing, SideNote, TableBanner, TableEmotes, TableLayout, TableTopBar, TrickFelt, emotesBySeat, rankOf, useChangeSound, usePeek, useTable, type GameScreenProps } from '@bg/web';

const teams = ['가 팀', '나 팀'];
const hints = { bid: '입찰하거나 넘겨요', trump: '으뜸패 무늬를 고르면 네 장을 더 받아요', play: '같은 무늬가 있으면 그 무늬를 내요' };

function Bid({ min, send }: { min: number; send: (m: Move) => void }) {
  const [points, setPoints] = useState(min);
  return <div className="action-row tn-actions">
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
  const stepKey = `${g.round}-${g.phase}-${g.tricks}-${g.trick.length}-${g.revealed}`;
  const t = useTable(view, notify, { title: 'Twenty-Nine', turn: g.turn, playing: g.status === 'playing', stepKey });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const { bySeat } = emotesBySeat(emotes);
  useChangeSound(stepKey, g.phase === 'play' ? (g.trick.length ? 'card' : g.tricks ? 'sweep' : 'deal') : g.phase === 'trump' ? 'chip' : null);
  const send = (move: Move) => { void act('move', { move }); };
  const active = t.myTurn && g.status === 'playing';
  const matchOver = g.status === 'match-over';
  const flipKey = `tn${g.round}`;
  const totals = [0, 1, 0, 1].map((team) => g.scores[team]);
  const ranks = rankOf(totals);
  const shown = g.phase !== 'play' ? [] : g.trick.length ? g.trick : g.lastTrick?.plays ?? [];
  const winner = g.phase === 'play' && !g.trick.length && g.lastTrick ? g.lastTrick.winner : null;
  const last = g.results.at(-1);
  const hand = [...g.hand].sort((a, b) => a.suit - b.suit || RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank));
  const legal = new Set(g.legal);
  const hint = active && g.reveal ? '같은 무늬가 없어요. 으뜸패를 공개해요.' : hints[g.phase];
  const play = (id: string) => {
    if (!active) return t.warn(t.waitingMsg);
    if (g.phase !== 'play') return t.warn(g.phase === 'bid' ? '먼저 입찰을 끝내요' : '먼저 으뜸패를 골라요');
    if (!legal.has(id)) return t.warn(g.reveal ? '먼저 으뜸패를 공개해요' : '처음 나온 무늬를 먼저 내야 해요');
    send({ type: 'play', card: id });
  };
  const who = t.myTurn ? '내가' : `${t.names[g.turn]} 님이`;
  const empty = g.phase === 'bid' ? `${who} 입찰할 차례예요` : g.phase === 'trump' ? (t.myTurn ? '으뜸패를 몰래 골라요. 다른 사람에게는 안 보여요' : `${t.names[g.bidder]} 님이 으뜸패를 몰래 골라요`) : `${who} 시작해요`;

  return <TableLayout layout="focus" dealIn={g.phase === 'bid' && g.bid === 0} mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={g.round} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {g.status === 'playing' && <TableBanner t={t} act={act} icon={<SeatDot seat={g.turn} size={16} />}
        title={t.myTurn ? (g.phase === 'bid' ? '입찰할 차례예요' : g.phase === 'trump' ? '으뜸패를 골라요' : '카드를 1장 내요') : `${t.names[g.turn]} 님 차례예요`}
        hint={hint} steps={<span className="small muted nowrap">{g.round}판</span>} />}
    </>}
    main={<SeatRing players={4} me={t.me} className="tn-ring"
      seat={(s) => <OppSeat seat={s} name={t.names[s]} count={g.counts[s]} acting={g.turn === s && g.status === 'playing'} emote={bySeat.get(s)} flipKey={flipKey}>
        <span className="tn-team" data-team={teamOf(s)}>{teams[teamOf(s)]}</span>
        {g.bid > 0 && s === g.bidder && <span className="tag">입찰 {g.bid}점</span>}
      </OppSeat>}
      center={<TrickFelt plays={shown} names={t.names} me={t.me} winner={winner} flipKey={flipKey} empty={empty}
        top={<>
          <span>입찰 <b>{g.bid ? `${teams[teamOf(g.bidder)]} ${g.bid}점` : '아직 없음'}</b></span>
          <span data-trump={g.trump ?? 'hidden'}>으뜸패 <b>{g.trump === null ? '비공개' : `${SUITS[g.trump]} ${SUIT_NAMES[g.trump]}`}</b></span>
          {teams.map((name, i) => <span key={name}><b>{name}</b> {g.points[i]}점 · 경기 {g.scores[i]}점</span>)}
        </>}>
        {active && g.phase === 'bid' && <Bid key={`${g.round}-${g.turn}-${g.bid}`} min={Math.max(MIN_BID, g.bid + 1)} send={send} />}
        {active && g.phase === 'trump' && <div className="action-row tn-actions" aria-label="으뜸패 고르기">
          {([0, 1, 2, 3] as const).map((suit) => <button className="btn" key={suit} data-choose-trump={suit} onClick={() => send({ type: 'trump', suit })}>{SUITS[suit]} {SUIT_NAMES[suit]}</button>)}
        </div>}
        {active && g.reveal && <div className="action-row tn-actions"><button className="btn primary" onClick={() => send({ type: 'reveal' })}>으뜸패 공개하기</button></div>}
        {winner !== null && <span className="tt-empty small">{t.names[winner]} 님이 가져갔어요</span>}
      </TrickFelt>}
      bottom={t.me >= 0 && g.status === 'playing' ? <FanHand className="tn-hand" cards={hand} flipKey={flipKey}
        head={<span><SeatDot seat={t.me} size={14} /> 내 손패 · {hand.length}장 · {teams[teamOf(t.me)]}</span>}
        can={(c) => active && g.phase === 'play' && legal.has(c.id)} onPlay={(c) => play(c.id)} /> : null} />}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={g.counts.map((count, seat) => ({
        seat, accent: seatColor(teamOf(seat)), badge: teams[teamOf(seat)], score: `${count}장`, scoreLabel: '남은 카드',
      }))} />
      <SideNote title="규칙">
        <div>맞은편 사람과 한 팀이에요. 카드 세기: J 3 · 9 2 · A 1 · 10 1</div>
        <div>가장 높게 입찰한 사람이 으뜸패를 몰래 골라요</div>
        <div>같은 무늬가 없으면 으뜸패를 공개한 뒤 카드를 내요 · 마지막 묶음은 +1점</div>
        <div>입찰 팀이 입찰 점수 이상을 모으면 경기 점수 +1, 못 모으면 -1</div>
      </SideNote>
    </>}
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
