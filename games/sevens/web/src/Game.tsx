import { sequence, type Config, type View } from '@bg/sevens-engine';
import { PlayingCard, SUITS, SUIT_NAMES, SeatDot, cardName, isRed, seatColor } from '@bg/ui';
import { FanHand, OppSeat, ResultSheet, SeatList, SeatRing, SideNote, TableBanner, TableEmotes, TableLayout, TableTopBar, Ticker, emotesBySeat, rankOf, useChangeSound, usePeek, useTable, type GameScreenProps } from '@bg/web';

const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const stepKey = `${g.round}-${g.turn}-${g.counts.join('-')}`;
  const t = useTable(view, notify, { title: 'Sevens', turn: g.turn, playing: g.status === 'playing', stepKey,
    mySub: g.legal.length ? '카드를 1장 이어 놓아요' : '놓을 카드가 없어요' });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const { bySeat } = emotesBySeat(emotes);
  useChangeSound(stepKey, g.last?.type === 'play' ? 'card' : g.last?.type === 'pass' ? 'thud' : 'deal');
  const matchOver = g.status === 'match-over';
  const active = t.myTurn && g.status === 'playing';
  const flipKey = `sv${g.round}`;
  const totals = g.counts.map((_, seat) => g.winners.filter((winner) => winner === seat).length);
  const ranking = rankOf(totals);
  const leaders = ranking.flatMap((rank, seat) => rank === 1 ? [t.names[seat]] : []);
  const hand = [...g.hand].sort((a, b) => a.suit - b.suit || sequence(a.rank) - sequence(b.rank));
  const legal = new Set(g.legal);
  const last = g.last;
  const message = !last ? '7부터 시작해요' : last.type === 'pass'
    ? `${t.names[last.seat]} 님이 넘겼어요` : `${t.names[last.seat]} 님이 ${cardName(last.card)}을 놓았어요`;
  const play = (id: string) => {
    if (!active) return t.warn(t.waitingMsg);
    if (!legal.has(id)) return t.warn('7이거나, 같은 무늬 줄의 양 끝에 바로 이어지는 카드만 놓을 수 있어요');
    void act('move', { move: { type: 'play', card: id } });
  };

  return <TableLayout layout="focus" dealIn={!last} mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={g.round} rounds={g.config.rounds} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {g.status === 'playing' && <TableBanner t={t} act={act} icon={<SeatDot seat={g.turn} size={16} />}
        title={t.myTurn ? (g.legal.length ? '카드를 1장 이어 놓아요' : '놓을 카드가 없어요') : `${t.names[g.turn]} 님 차례예요`}
        hint={active && !g.legal.length ? '차례를 넘겨요' : '7을 놓거나 같은 무늬의 끝에 이어 놓아요'}
        steps={<span className="small muted nowrap">{g.round}/{g.config.rounds}판</span>} />}
    </>}
    main={<>
      <SeatRing players={g.players} me={t.me} className="sv-ring"
        seat={(s) => <OppSeat seat={s} name={t.names[s]} count={g.counts[s]} acting={g.turn === s && g.status === 'playing'} emote={bySeat.get(s)} flipKey={flipKey}>
          <span className="muted">{g.counts[s]}장 남음</span>
          {s === g.dealer && <span className="tag">딜러</span>}
          {last?.type === 'pass' && last.seat === s && <span className="tag">넘김</span>}
        </OppSeat>}
        center={<section className="tt-felt sv-felt" aria-label="무늬별 카드 줄">
          <div className="sv-board">
            {g.spans.map((span, suit) => <div key={suit} className={`sv-track ${isRed(suit) ? 'sv-red' : ''}`} aria-label={SUIT_NAMES[suit]}>
              <b className="sv-suit" aria-hidden>{SUITS[suit]}</b>
              {ranks.map((rank, i) => {
                const value = i + 2;
                const filled = span !== null && value >= span.low && value <= span.high;
                const latest = last?.type === 'play' && last.card.suit === suit && sequence(last.card.rank) === value;
                const card = { id: `${suit}-${value === 14 ? 1 : value}`, suit, rank: value === 14 ? 1 : value };
                return <span key={rank} className={`sv-cell ${filled ? 'filled' : ''} ${value === 7 ? 'seed' : ''} ${latest ? 'latest' : ''}`}
                  aria-label={`${rank} ${filled ? '놓음' : '빈 칸'}`}>
                  {filled ? <PlayingCard card={card} size="md" flip={`${flipKey}-${card.id}`} /> : <i aria-hidden>{rank}</i>}
                </span>;
              })}
            </div>)}
          </div>
          {active && !g.legal.length && <div className="action-row sv-pass"><button className="btn primary" onClick={() => act('move', { move: { type: 'pass' } })}>넘기기</button></div>}
        </section>}
        bottom={t.me >= 0 && g.status === 'playing' ? <FanHand className="sv-hand" cards={hand} flipKey={flipKey}
          head={<span><SeatDot seat={t.me} size={14} /> 내 손패 · {hand.length}장</span>}
          can={(c) => active && legal.has(c.id)} onPlay={(c) => play(c.id)} /> : null} />
      <Ticker text={message} />
    </>}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={g.counts.map((count, seat) => ({
        seat, accent: seatColor(seat), score: `${count}장`, scoreLabel: '남은 카드', badge: seat === g.dealer ? '딜러' : undefined,
      }))} />
      <SideNote title="규칙">
        <div>무늬마다 7부터 시작해 양쪽으로 한 장씩 이어 놓아요</div>
        <div>놓을 수 있는 카드가 있으면 꼭 놓아야 하고, 없을 때만 넘겨요</div>
        <div>손패를 가장 먼저 비운 사람이 이겨요</div>
      </SideNote>
    </>}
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
