import { teamOf, type Config, type View } from '@bg/whist-engine';
import { PlayingCard, SUITS, SUIT_NAMES, cardName, seatColor } from '@bg/ui';
import { ResultSheet, SeatList, TableBanner, TableEmotes, TableLayout, TableTopBar, usePeek, useTable, type GameScreenProps } from '@bg/web';

const teams = ['가 팀', '나 팀'];

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const tricks = g.taken[0] + g.taken[1];
  const t = useTable(view, notify, { title: 'Whist', turn: g.turn, playing: g.status === 'playing', stepKey: `${g.round}-${tricks}-${g.trick.length}` });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const matchOver = g.status === 'match-over';
  const shown = g.trick.length ? g.trick : g.lastTrick?.plays ?? [];
  const hand = [...g.hand].sort((a, b) => a.suit - b.suit || (b.rank === 1 ? 14 : b.rank) - (a.rank === 1 ? 14 : a.rank));
  const winTeam = g.taken[0] > g.taken[1] ? 0 : 1;

  return <TableLayout mine={t.myTurn} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={g.round} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {g.status === 'playing' && <TableBanner t={t} act={act} title={t.myTurn ? '내 차례예요' : `${t.names[g.turn]} 님 차례예요`}
        hint={g.trick.length ? '먼저 나온 무늬가 있으면 그 무늬를 내요' : '카드 한 장으로 새 묶음을 시작해요'} />}
    </>}
    main={<>
      <div className="wh-status" aria-label="으뜸패와 점수">
        {teams.map((team, i) => <span key={team} data-team={i}><b>{team}</b> {g.taken[i]}묶음 · 경기 {g.scores[i]}점</span>)}
        <span data-trump={g.trump}>으뜸패 <b>{SUITS[g.trump]} {SUIT_NAMES[g.trump]}</b></span>
        {g.indicator && <span data-indicator={g.indicator.id}>딜러의 공개 카드 <b>{cardName(g.indicator)}</b></span>}
      </div>
      <section className="wh-trick" aria-label="가운데 카드" data-tricks={tricks}>
        <div className="small muted">{g.trick.length ? `${tricks + 1}번째 묶음` : g.lastTrick ? `${t.names[g.lastTrick.winner]} 님이 가져갔어요` : '첫 카드를 기다려요'}</div>
        <div className="wh-cards">{shown.map(({ seat, card }) => <div key={card.id} className="wh-play">
          <PlayingCard card={card} />
          <span className="small">{t.names[seat]}</span>
        </div>)}</div>
      </section>
      {t.me >= 0 && <section className="hand-panel wh-hand" aria-label="내 손패">
        <b className="small">내 손패 · {hand.length}장 · {teams[teamOf(t.me)]}</b>
        <div className="wh-cards">{hand.map((card) => {
          const legal = t.myTurn && g.status === 'playing' && g.legal.includes(card.id);
          return <PlayingCard key={card.id} card={card} playable={legal}
            onClick={legal ? () => { void act('move', { move: { type: 'play', card: card.id } }); } : undefined} />;
        })}</div>
      </section>}
    </>}
    side={<SeatList t={t} view={view} emotes={emotes} rows={g.counts.map((count, seat) => ({
      seat, accent: seatColor(teamOf(seat)), badge: <span>{teams[teamOf(seat)]}{seat === g.dealer ? ' · 딜러' : ''}</span>, score: `${count}장`,
    }))} />}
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
