import { useEffect, useMemo, useState } from 'react';
import { MARK_GLYPH, MARK_NAMES, ROUND_SECONDS, SPEED_NAMES, gatesFor, tickMs, type Config, type Face, type View } from '@bg/bug-run-engine';
import { SeatDot, seatColor } from '@bg/ui';
import {
  ResultSheet, RulesNote, SeatList, TableBanner, TableEmotes, TableLayout, TableTopBar, Ticker, rankOf, sound, usePeek, useTable,
  type GameScreenProps,
} from '@bg/web';
import { Board, useAngles, useBugAngle } from './Board';

const CORNER_NAMES = ['왼쪽 위', '오른쪽 위', '오른쪽 아래', '왼쪽 아래'];

export function Die({ face }: { face: Face | null }) {
  return <span className="br-die" data-face={face ?? ''} aria-label={face ? (face === 'any' ? '주사위: 아무 문' : `주사위: ${MARK_NAMES[face]}`) : '주사위'}>
    {face ? (face === 'any' ? '★' : MARK_GLYPH[face]) : '?'}
  </span>;
}

/** 판이 끝나도 벌레가 빠지는 모습을 잠깐 보여 준 뒤 결과 창을 띄운다 */
function useLate(on: boolean, ms: number) {
  const [late, setLate] = useState(on);
  useEffect(() => {
    if (!on) return setLate(false);
    const id = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(id);
  }, [on, ms]);
  return late;
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const playing = g.status === 'playing';
  const t = useTable(view, notify, { title: 'Bug Run', turn: g.turn, playing, stepKey: `${g.round}-${g.turn}`, mySub: '주사위를 굴려 문을 돌려요' });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const [dir, setDir] = useState<1 | -1>(1);
  const turned = g.last?.type === 'turn' ? g.last : null;
  const angles = useAngles(g.gates, turned);
  const bugAngle = useBugAngle(g.bug.d);
  const showEnd = useLate(!playing, 1100);

  useEffect(() => {
    if (g.last?.type === 'roll') sound.fx('dice');
    else if (g.last?.type === 'turn') sound.fx('wood');
  }, [g.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const fallKey = g.fall ? `${g.round}-${g.fall.clock}` : '';
  useEffect(() => {
    if (g.fall) sound.fx(g.fall.seat === t.me ? 'success' : 'thud');
  }, [fallKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const myTurn = t.myTurn && playing;
  const can = myTurn && g.phase === 'turn' ? gatesFor(g.gates, g.face) : [];
  const totals = useMemo(() => Array.from({ length: g.players }, (_, i) => g.history.reduce((a, r) => a + (r[i] ?? 0), 0)), [g.history, g.players]);
  const matchRank = rankOf(totals);
  const myCorner = g.owners.indexOf(t.me);
  const falling = g.fall && (g.pause > 0 || !playing) ? g.fall.corner : null;

  // 빛나는 문을 누르면 바로 돌아간다 (방향은 아래 버튼으로 미리 골라 둔다) — 벌레는 기다려 주지 않으니까
  const turn = (gate: number) => act('move', { move: { type: 'turn', gate, dir } });

  const last = g.last;
  const fellNow = g.fall && g.pause > 0;
  const ticker = fellNow ? `🐞 벌레가 ${t.names[g.fall!.seat]} 님 함정에 빠졌어요! 토큰 +1`
    : !last ? '벌레가 쉬지 않고 돌아다녀요. 주사위를 굴려 나온 무늬의 문을 돌려 길을 바꿔요'
    : last.type === 'roll' ? `${t.names[last.seat]} 님이 ${last.face === 'any' ? '★(아무 문)' : `${MARK_GLYPH[last.face]} ${MARK_NAMES[last.face]}`}을 굴렸어요`
    : `${t.names[last.seat]} 님이 ${MARK_GLYPH[g.gates[last.gate].mark]} 문을 ${last.dir === 1 ? '시계' : '반시계'} 방향으로 돌렸어요`;

  const title = !playing ? '판이 끝났어요'
    : myTurn ? (g.phase === 'roll' ? '주사위를 굴려요' : g.face === 'any' ? '빛나는 문 아무거나 눌러 돌려요' : `빛나는 ${MARK_GLYPH[g.face!]} ${MARK_NAMES[g.face!]} 문을 눌러 돌려요`)
    : `${t.names[g.turn]} 님 차례예요`;
  const hint = myTurn && g.phase === 'turn'
    ? `누르면 ${dir === 1 ? '↻ 시계' : '↺ 반시계'} 방향으로 바로 돌아가요 · 벌레가 어디로 갈지 보고 얼른!`
    : myCorner >= 0 ? `벌레가 내 함정(${CORNER_NAMES[myCorner]})에 빠지면 토큰을 받아요 · ${g.config.target}개 먼저`
    : `벌레가 빠진 함정의 주인이 토큰을 받아요 · ${g.config.target}개 먼저 모으면 이겨요`;

  const lastRound = g.history.at(-1) ?? g.tokens;

  return <TableLayout mine={myTurn} splash={t.splash} className="br-game"
    top={<>
      <TableTopBar view={view} act={act} round={g.round} rounds={g.config.rounds} over={g.status === 'match-over'}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {playing && <TableBanner t={t} act={act} icon={<SeatDot seat={g.turn} size={16} />} title={title} hint={hint}
        steps={<Die face={g.face} />} />}
    </>}
    main={<>
      <div className="table-fit br-fit">
        <div className="br-frame fit-square wood-board" style={{ ['--me' as string]: t.me >= 0 ? seatColor(t.me) : 'transparent' }}>
          <Board gates={g.gates} angles={angles} bug={g.bug} bugAngle={bugAngle} stepMs={tickMs(g.config)} walking={playing && g.pause === 0}
            owners={g.owners} tokens={g.tokens} names={t.names} can={can} onGate={turn} falling={falling} />
        </div>
      </div>
      <div className="action-row br-actions">
        {myTurn && g.phase === 'roll' && <button className="btn primary br-roll" onClick={() => act('move', { move: { type: 'roll' } })}>🎲 주사위 굴리기</button>}
        {myTurn && g.phase === 'turn' && <div className="br-dir" role="group" aria-label="돌릴 방향">
          <button className={`btn ${dir === -1 ? 'on' : ''}`} aria-pressed={dir === -1} onClick={() => setDir(-1)}>↺ 반시계</button>
          <button className={`btn ${dir === 1 ? 'on' : ''}`} aria-pressed={dir === 1} onClick={() => setDir(1)}>↻ 시계</button>
        </div>}
        {!myTurn && playing && <span className="muted small">{t.names[g.turn]} 님이 {g.phase === 'roll' ? '주사위를 굴려요' : '돌릴 문을 고르고 있어요'}</span>}
      </div>
      <Ticker text={ticker} />
    </>}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={g.tokens.map((n, seat) => ({
        seat, accent: seatColor(seat), score: `토큰 ${n}/${g.config.target}`, scoreLabel: '토큰',
        badge: CORNER_NAMES[g.owners.indexOf(seat)],
        children: <span className="br-pips" aria-hidden>{Array.from({ length: g.config.target }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>,
      }))} />
      <RulesNote>
        <p className="small">이번 판: 벌레 {SPEED_NAMES[g.config.speed]} · 토큰 {g.config.target}개 먼저 · 한 판 최대 {ROUND_SECONDS / 60}분</p>
      </RulesNote>
    </>}
    overlay={!playing && showEnd && (peek
      ? <button className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
        headline={(() => {
          const r = g.config.rounds > 1 && g.status === 'match-over' ? matchRank : rankOf(lastRound);
          const top = r.flatMap((x, seat) => (x === 1 ? [t.names[seat]] : []));
          return top.length > 1 ? `${top.join(', ')} 님 공동 1등!` : `${top[0]} 님이 벌레를 가장 많이 잡았어요!`;
        })()}
        sub={Math.max(...lastRound) < g.config.target ? `${ROUND_SECONDS / 60}분이 지나 토큰 수로 정했어요` : undefined}
        columns={['이번 판 토큰']}
        rows={totals.map((total, seat) => ({ seat, rank: matchRank[seat], total, cells: [`${lastRound[seat] ?? 0}개`] }))}
        matchOver={g.status === 'match-over'} round={g.round} status={g.status} />)}
  />;
}
