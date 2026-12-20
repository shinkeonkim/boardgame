import { useEffect, useMemo, useRef, useState } from 'react';
import { MARK_GLYPH, MARK_NAMES, crawl, gatesFor, outcome, type Bug, type Config, type Face, type View } from '@bg/bug-run-engine';
import { SeatDot, seatColor } from '@bg/ui';
import {
  ResultSheet, RulesNote, SeatList, TableBanner, TableEmotes, TableLayout, TableTopBar, Ticker, rankOf, sound, usePeek, useTable,
  type GameScreenProps,
} from '@bg/web';
import { Board, useAngles } from './Board';

const STEP_MS = 220;
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const CORNER_NAMES = ['왼쪽 위', '오른쪽 위', '오른쪽 아래', '왼쪽 아래'];

export function Die({ face, rolling = false }: { face: Face | null; rolling?: boolean }) {
  return <span className={`br-die ${rolling ? 'rolling' : ''}`} data-face={face ?? ''} aria-label={face ? (face === 'any' ? '주사위: 아무 문' : `주사위: ${MARK_NAMES[face]}`) : '주사위'}>
    {face ? (face === 'any' ? '★' : MARK_GLYPH[face]) : '?'}
  </span>;
}

/**
 * 벌레가 기어가는 모습: 새 차례(last.n)가 오면 지난 자리에서 path 를 한 칸씩 따라간다.
 * 함정에 빠졌으면 귀퉁이에서 잠깐 빠지는 모습을 보인 뒤 새 자리(가운데)로.
 */
function useCrawl(g: View): { bug: Bug; falling: number | null; busy: boolean } {
  const last = g.last?.type === 'turn' ? g.last : null;
  const seen = useRef(last?.n ?? -1);
  const [frame, setFrame] = useState<{ n: number; i: number } | null>(null);
  useEffect(() => {
    if (!last || last.n === seen.current) return;
    seen.current = last.n;
    if (reduced()) return;
    let i = 0;
    setFrame({ n: last.n, i: 0 });
    const total = last.path.length + (last.corner !== null ? 3 : 0);
    const id = setInterval(() => {
      i++;
      if (i < last.path.length) sound.fx('tick');
      if (i === last.path.length && last.corner !== null) sound.fx(last.captured === g.me ? 'success' : 'thud');
      if (i > total) {
        clearInterval(id);
        setFrame(null);
      } else setFrame({ n: last.n, i });
    }, STEP_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.n]);
  if (!last || !frame || frame.n !== last.n) return { bug: g.bug, falling: null, busy: false };
  const i = Math.min(frame.i, last.path.length);
  const step = i === 0 ? last.from : last.path[i - 1];
  const pref = i === 0 ? last.from.pref : 1;
  const falling = last.corner !== null && i >= last.path.length ? last.corner : null;
  return { bug: { ...step, pref }, falling, busy: true };
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const playing = g.status === 'playing';
  const t = useTable(view, notify, { title: 'Bug Run', turn: g.turn, playing, stepKey: `${g.round}-${g.turn}`, mySub: '주사위를 굴려 문을 돌려요' });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const [picked, setPicked] = useState<number | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const crawlNow = useCrawl(g);
  const turned = g.last?.type === 'turn' ? g.last : null;
  const angles = useAngles(g.gates, turned);
  useEffect(() => setPicked(null), [g.n]);
  useEffect(() => {
    if (g.last?.type === 'roll') sound.fx('dice');
    else if (g.last?.type === 'turn') sound.fx('wood');
  }, [g.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const myTurn = t.myTurn && playing;
  const rolling = myTurn && g.phase === 'roll';
  const can = myTurn && g.phase === 'turn' && !crawlNow.busy ? gatesFor(g.gates, g.face) : [];
  const totals = useMemo(() => Array.from({ length: g.players }, (_, i) => g.history.reduce((a, r) => a + (r[i] ?? 0), 0)), [g.history, g.players]);
  const matchRank = rankOf(totals);
  const myCorner = g.owners.indexOf(t.me);

  // 미리 보기: 문을 고르면 그 방향으로 돌렸을 때의 길, 아니면 아무도 안 건드릴 때 벌레가 갈 길
  const preview = useMemo(() => {
    if (crawlNow.busy || !playing) return null;
    if (picked !== null) return outcome(g, picked, dir);
    return { ...crawl(g.gates, g.owners, g.bug, g.config.steps), captured: null as number | null };
  }, [crawlNow.busy, playing, picked, dir, g]);
  const previewCaught = preview && preview.corner !== null ? g.owners[preview.corner] : null;
  const tone = picked === null ? 'soft' : previewCaught === null ? 'strong' : previewCaught === t.me ? 'mine' : 'theirs';

  const send = (gate: number, d: 1 | -1) => {
    setPicked(null);
    act('move', { move: { type: 'turn', gate, dir: d } });
  };
  const onGate = (i: number) => {
    if (picked === i) return send(i, dir);
    setPicked(i);
  };

  const last = g.last;
  const ticker = !last ? '주사위를 굴려 나온 무늬의 문을 돌리면, 벌레가 그 길로 기어가요'
    : last.type === 'roll' ? `${t.names[last.seat]} 님이 ${last.face === 'any' ? '★(아무 문)' : `${MARK_GLYPH[last.face]} ${MARK_NAMES[last.face]}`}을 굴렸어요`
    : last.captured !== null ? (crawlNow.busy ? `벌레가 ${CORNER_NAMES[last.corner!]} 함정으로…` : `벌레가 ${t.names[last.captured]} 님 함정에 빠졌어요! 토큰 +1`)
    : `${t.names[last.seat]} 님이 문을 돌렸어요 · 벌레가 ${last.path.length}칸 기어갔어요`;

  const title = !playing ? '판이 끝났어요'
    : myTurn ? (g.phase === 'roll' ? '주사위를 굴려요' : g.face === 'any' ? '아무 문이나 하나 골라 돌려요' : `${MARK_GLYPH[g.face!]} ${MARK_NAMES[g.face!]} 문 하나를 골라 돌려요`)
    : `${t.names[g.turn]} 님 차례예요`;
  const hint = myTurn && g.phase === 'turn'
    ? (picked === null ? '빛나는 문을 누르면 벌레가 갈 길을 미리 보여 줘요' : previewCaught === null ? '이 길이 마음에 들면 「돌리기」를 눌러요' : previewCaught === t.me ? '내 함정으로 들어가요!' : `${t.names[previewCaught]} 님 함정으로 들어가요`)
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
          <Board gates={g.gates} angles={angles} bug={crawlNow.bug} owners={g.owners} tokens={g.tokens} names={t.names}
            path={preview?.path ?? null} pathTone={tone} can={can} picked={picked} onGate={onGate} falling={crawlNow.falling} />
        </div>
      </div>
      <div className="action-row br-actions">
        {rolling && <button className="btn primary br-roll" onClick={() => act('move', { move: { type: 'roll' } })}>🎲 주사위 굴리기</button>}
        {myTurn && g.phase === 'turn' && <>
          <button className={`btn ${picked !== null && dir === -1 ? 'on' : ''}`} disabled={picked === null} aria-pressed={dir === -1}
            onMouseEnter={() => setDir(-1)} onFocus={() => setDir(-1)} onClick={() => picked !== null && (dir === -1 ? send(picked, -1) : setDir(-1))}>↺ 반시계</button>
          <button className={`btn primary ${picked === null ? '' : 'go'}`} disabled={picked === null} onClick={() => picked !== null && send(picked, dir)}>
            {picked === null ? '문을 골라요' : `${dir === 1 ? '↻' : '↺'} 돌리기`}
          </button>
          <button className={`btn ${picked !== null && dir === 1 ? 'on' : ''}`} disabled={picked === null} aria-pressed={dir === 1}
            onMouseEnter={() => setDir(1)} onFocus={() => setDir(1)} onClick={() => picked !== null && (dir === 1 ? send(picked, 1) : setDir(1))}>↻ 시계</button>
        </>}
        {!myTurn && playing && <span className="muted small">{t.names[g.turn]} 님이 {g.phase === 'roll' ? '주사위를 굴려요' : '문을 고르고 있어요'}</span>}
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
        <p className="small">이번 판: 벌레 {g.config.steps}칸씩 · 토큰 {g.config.target}개 먼저 · 한 사람당 30차례까지</p>
      </RulesNote>
    </>}
    overlay={!playing && (peek
      ? <button className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
        headline={(() => {
          const r = g.config.rounds > 1 && g.status === 'match-over' ? matchRank : rankOf(lastRound);
          const top = r.flatMap((x, seat) => (x === 1 ? [t.names[seat]] : []));
          return top.length > 1 ? `${top.join(', ')} 님 공동 1등!` : `${top[0]} 님이 벌레를 가장 많이 잡았어요!`;
        })()}
        sub={Math.max(...lastRound) < g.config.target ? '차례가 모두 지나 토큰 수로 정했어요' : undefined}
        columns={['이번 판 토큰']}
        rows={totals.map((total, seat) => ({ seat, rank: matchRank[seat], total, cells: [`${lastRound[seat] ?? 0}개`] }))}
        matchOver={g.status === 'match-over'} round={g.round} status={g.status} />)}
  />;
}

