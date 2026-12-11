import { teamOf, type Config, type View } from '@bg/whist-engine';
import { SUITS, SUIT_NAMES, SeatDot, cardName, seatColor } from '@bg/ui';
import { FanHand, OppSeat, ResultSheet, SeatList, SeatRing, SideNote, TableBanner, TableEmotes, TableLayout, TableTopBar, TrickFelt, emotesBySeat, useChangeSound, usePeek, useTable, type GameScreenProps } from '@bg/web';

const teams = ['가 팀', '나 팀'];
const order = (rank: number) => (rank === 1 ? 14 : rank);

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const tricks = g.taken[0] + g.taken[1];
  const t = useTable(view, notify, { title: 'Whist', turn: g.turn, playing: g.status === 'playing', stepKey: `${g.round}-${tricks}-${g.trick.length}`, mySub: '카드를 1장 내요' });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const { bySeat } = emotesBySeat(emotes);
  useChangeSound(`${g.round}-${tricks}-${g.trick.length}`, g.trick.length ? 'card' : tricks ? 'sweep' : 'deal');
  const matchOver = g.status === 'match-over';
  const flipKey = `wh${g.round}`;
  const shown = g.trick.length ? g.trick : g.lastTrick?.plays ?? [];
  const winner = !g.trick.length && g.lastTrick ? g.lastTrick.winner : null;
  const hand = [...g.hand].sort((a, b) => a.suit - b.suit || order(b.rank) - order(a.rank));
  const legal = new Set(g.legal);
  const led = g.trick[0]?.card.suit;
  const winTeam = g.taken[0] > g.taken[1] ? 0 : 1;
  const play = (id: string) => {
    if (!t.myTurn) return t.warn(t.waitingMsg);
    if (!legal.has(id)) return t.warn(led !== undefined ? `처음 나온 ${SUIT_NAMES[led]}를 먼저 내야 해요` : '지금은 낼 수 없는 카드예요');
    void act('move', { move: { type: 'play', card: id } });
  };
  const teamTag = (seat: number) => <span className="wh-team" data-team={teamOf(seat)}>{teams[teamOf(seat)]}{seat === g.dealer ? ' · 딜러' : ''}</span>;

  return <TableLayout layout="focus" dealIn={tricks === 0 && g.trick.length === 0} mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={g.round} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {g.status === 'playing' && <TableBanner t={t} act={act} icon={<SeatDot seat={g.turn} size={16} />}
        title={t.myTurn ? (g.trick.length ? '같은 무늬를 내요' : '카드를 1장 내서 시작해요') : `${t.names[g.turn]} 님 차례예요`}
        hint={`${tricks + 1}번째 묶음 · 으뜸패 ${SUITS[g.trump]} ${SUIT_NAMES[g.trump]}`}
        steps={<span className="small muted nowrap">{g.round}판</span>} />}
    </>}
    main={<SeatRing players={4} me={t.me} className="wh-ring"
      seat={(s) => <OppSeat seat={s} name={t.names[s]} count={g.counts[s]} acting={g.turn === s && g.status === 'playing'} emote={bySeat.get(s)} flipKey={flipKey}>{teamTag(s)}</OppSeat>}
      center={<TrickFelt plays={shown} names={t.names} me={t.me} winner={winner} flipKey={flipKey}
        empty={`${t.names[g.turn]} 님이 시작해요`}
        top={<>
          <span className="wh-trump" data-trump={g.trump}>으뜸패 <b>{SUITS[g.trump]} {SUIT_NAMES[g.trump]}</b></span>
          {teams.map((team, i) => <span key={team} data-team={i}><b>{team}</b> {g.taken[i]}묶음 · {g.scores[i]}점</span>)}
          {g.indicator && <span data-indicator={g.indicator.id}>딜러의 공개 카드 <b>{cardName(g.indicator)}</b></span>}
        </>}>
        <span className="tt-empty small">{winner !== null ? `${t.names[winner]} 님이 가져갔어요` : ''}</span>
      </TrickFelt>}
      bottom={t.me >= 0 && g.status === 'playing' ? <FanHand className="wh-hand" cards={hand} flipKey={flipKey}
        head={<span><SeatDot seat={t.me} size={14} /> 내 손패 · {hand.length}장 · {teams[teamOf(t.me)]}</span>}
        can={(c) => t.myTurn && legal.has(c.id)} onPlay={(c) => play(c.id)} /> : null} />}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={g.counts.map((count, seat) => ({
        seat, accent: seatColor(teamOf(seat)), badge: teamTag(seat), score: `${count}장`, scoreLabel: '남은 카드',
      }))} />
      <SideNote title="규칙">
        <div>맞은편 사람과 한 팀이에요</div>
        <div>처음 나온 무늬가 있으면 그 무늬를 내요</div>
        <div>으뜸패가 가장 강하고, 없으면 처음 무늬 중 높은 카드가 가져가요</div>
        <div>13묶음 중 6묶음을 넘긴 만큼 팀 점수를 얻어요 · {g.config.target}점이면 끝나요</div>
      </SideNote>
    </>}
    overlay={g.status !== 'playing' && (peek
      ? <button className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
          headline={`${teams[winTeam]}이 이겼어요!`}
          columns={['이번 판 묶음', '얻은 경기 점수']}
          rows={[0, 1, 2, 3].map((seat) => ({
            seat, rank: teamOf(seat) === winTeam ? 1 : 2, total: g.scores[teamOf(seat)],
            cells: [g.taken[teamOf(seat)], g.results.at(-1)?.[teamOf(seat)] ?? 0],
          }))} matchOver={matchOver} round={g.round} status={g.status} />)}
  />;
}
