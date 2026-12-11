import { STARTING_LIVES, type game, type Move, type View } from '@bg/cuckoo-engine';
import { CardBack, EmoteBubble, PlayingCard, SeatDot, seatColor } from '@bg/ui';
import { ResultSheet, SeatList, SideNote, TableBanner, TableEmotes, TableLayout, TableTopBar, Ticker, emotesBySeat, rankOf, useChangeSound, usePeek, useTable, type GameScreenProps } from '@bg/web';

type Config = typeof game.defaultConfig;
const ranks = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

/** 생명: 하트 알 (남은 것은 빨강, 잃은 것은 빈 칸) */
function Lives({ life }: { life: number }) {
  return <span className="ck-lives" aria-label={`생명 ${life}`}>
    {Array.from({ length: STARTING_LIVES }, (_, i) => <i key={i} className={i < life ? 'on' : ''} aria-hidden>♥</i>)}
  </span>;
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const playing = g.status === 'playing';
  const matchOver = g.status === 'match-over';
  const t = useTable(view, notify, { title: 'Cuckoo', turn: g.turn, playing, stepKey: `${g.round}-${g.turn}`, mySub: '카드를 지키거나 바꿔요' });
  const [peek, setPeek] = usePeek(`${g.round}-${g.status}`);
  const { bySeat } = emotesBySeat(emotes);
  const latest = g.latest;
  useChangeSound(`${g.round}-${g.turn}-${latest?.type ?? ''}`, !latest ? 'deal' : latest.type === 'keep' ? null : latest.type === 'king' ? 'thud' : 'flip');
  const own = g.cards[t.me];
  const target = g.nextSeat === null ? '덱에서' : g.nextSeat === t.me ? '나와' : `${t.names[g.nextSeat]} 님과`;
  const eligible = g.lives.filter((life) => life > 0).length;
  const status = !latest ? 'A가 가장 낮고 K가 가장 높아요' :
    latest.type === 'keep' ? `${t.names[latest.seat]} 님이 카드를 지켰어요` :
    latest.type === 'king' ? 'K가 나와 바꾸지 못했어요' :
    latest.target === null ? `${t.names[latest.seat]} 님이 덱에서 카드를 바꿨어요` :
    `${t.names[latest.seat]} 님과 ${t.names[latest.target]} 님이 카드를 바꿨어요`;
  const standings = rankOf(g.lives);
  const move = (type: Move['type']) => { void act('move', { move: { type, round: g.round } }); };
  const swapped = (seat: number) => latest?.type === 'swap' && (latest.seat === seat || latest.target === seat);

  return <TableLayout layout="focus" dealIn={!latest} mine={t.myTurn} splash={t.splash} className="ck-table"
    top={<>
      <TableTopBar view={view} act={act} round={g.round} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {playing && <TableBanner t={t} act={act} icon={<SeatDot seat={g.turn} size={16} />}
        title={t.myTurn ? '카드를 지키거나 바꿔요' : `${t.names[g.turn]} 님 차례예요`}
        hint={`${target} 카드를 바꿀 수 있어요 · 남은 사람 ${eligible}명`}
        steps={<span className="small muted nowrap">{g.round}판</span>} />}
    </>}
    main={<>
      <section className="tt-felt ck-felt" aria-label="참가자 카드">
        <div className="ck-board" data-round={g.round} data-status={g.status} data-active={eligible} data-many={g.lives.length > 8}>
          {g.lives.map((life, seat) => {
            const card = g.cards[seat];
            return <div key={seat} className={`ck-seat ${swapped(seat) ? 'swapped' : ''} ${seat === t.me ? 'me' : ''}`} data-seat={seat} data-live={life} data-turn={playing && g.turn === seat}
              style={{ ['--seat' as string]: seatColor(seat) }}>
              <b>{t.names[seat]}</b>
              <EmoteBubble e={bySeat.get(seat)} />
              <span className="ck-card">
                {card ? <span className="ck-face" data-face={card.rank}><PlayingCard card={{ ...card, id: `${card.suit}-${card.rank}` }} size="md" /></span> :
                  life > 0 ? <CardBack size="md" /> : <span className="ck-out small">탈락</span>}
              </span>
              <Lives life={life} />
              {seat === g.dealer && <span className="ck-dealer small">딜러</span>}
            </div>;
          })}
        </div>
      </section>
      {t.me >= 0 && <section className="hand-panel ck-turn" aria-label="내 카드">
        {own && <div className="ck-own" data-own={`${own.suit}-${own.rank}`}><PlayingCard card={{ ...own, id: `${own.suit}-${own.rank}` }} size="lg" /></div>}
        <div className="ck-turn-info">
          <b>내 카드 · <Lives life={g.lives[t.me]} /></b>
          {t.myTurn && playing ? <div className="ck-actions">
            <button type="button" className="btn" onClick={() => move('keep')}>카드 유지하기</button>
            <button type="button" className="btn primary" onClick={() => move('swap')}>{g.nextSeat === null ? '덱에서 바꾸기' : '카드 바꾸기'}</button>
          </div> : <span className="small muted">{g.lives[t.me] === 0 ? '이번 경기에서는 남은 판을 지켜볼 수 있어요' : 'A가 가장 낮고 K가 가장 높아요. K는 바꿀 수 없어요'}</span>}
        </div>
      </section>}
      <Ticker text={status} />
    </>}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={g.lives.map((life, seat) => ({
        seat, accent: seatColor(seat), badge: seat === g.dealer ? '딜러' : undefined, score: life ? `생명 ${life}` : '탈락',
      }))} />
      <SideNote title="규칙">
        <div>한 사람에 카드 한 장. 차례에 다음 사람과 바꾸거나 그대로 지켜요</div>
        <div>바꿀 카드가 K면 바꿀 수 없고 그 K가 공개돼요. 딜러는 덱에서 바꿔요</div>
        <div>모두 두면 공개해서 가장 낮은 카드인 사람이 생명을 1개 잃어요</div>
        <div>생명 {STARTING_LIVES}개를 다 잃으면 탈락, 마지막까지 남으면 이겨요</div>
      </SideNote>
    </>}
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
