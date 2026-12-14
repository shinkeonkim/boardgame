import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { foundTotal, type BoardView, type Card, type Config, type Target, type View } from '@bg/solitaire-engine';
import { CardBack, ConfirmButton, PlayingCard, SUITS, SUIT_NAMES, SeatDot, cardName, isRed, pressable, seatColor } from '@bg/ui';
import {
  ResultSheet, RulesNote, SeatList, TableBanner, TableEmotes, TableLayout, TableTopBar, Ticker, rankOf, useChangeSound, usePeek, useTable,
  type GameScreenProps,
} from '@bg/web';

type Pick = { id: string; from: 'waste' | 'tab' | 'found'; pile?: number; index?: number };
type Drag = { pick: Pick; cards: Card[]; x: number; y: number; dx: number; dy: number; w: number };

const SOUND = { draw: 'flip', recycle: 'shuffle', tab: 'card', flip: 'flip', found: 'deal', auto: 'sweep', finish: 'thud', clear: 'win' } as const;

/** 어떤 카드를 골랐는지 → 옮길 카드 묶음 */
function runOf(b: BoardView, pick: Pick): Card[] {
  if (pick.from === 'tab') return b.tab[pick.pile!].slice(pick.index!);
  const [suit, rank] = pick.id.split('-').map(Number);
  return [{ id: pick.id, suit, rank }];
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const t = useTable(view, notify, { title: 'Solitaire', turn: view.actors[0] ?? 0, playing: g.status === 'playing', simultaneous: true, quiet: true, stepKey: g.round });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const [watch, setWatch] = useState(0);
  const [pick, setPick] = useState<Pick | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<{ pick: Pick; x: number; y: number; el: HTMLElement } | null>(null);
  const dragged = useRef(false);
  useChangeSound(`${g.round}-${g.moves}`, g.last ? SOUND[g.last.type] : null);
  useEffect(() => setPick(null), [g.moves, g.round]);

  const board = g.board ?? g.boards?.[watch] ?? null;
  const mine = !!g.board && !g.done && g.status === 'playing';
  const matchOver = g.status === 'match-over';
  const totals = g.history.reduce((acc, r) => acc.map((v, i) => v + (r[i] ?? 0)), Array(g.players).fill(0) as number[]);
  const ranking = rankOf(totals);
  const leaders = ranking.flatMap((r, s) => (r === 1 ? [t.names[s]] : []));
  const lastRound = g.history.at(-1) ?? [];
  const winner = g.clearedBy[0];
  const targets = pick ? g.targets[pick.id] ?? [] : [];

  const send = (id: string, to: Target) => void act('move', { move: { type: 'move', card: id, to } });
  const choose = (p: Pick) => {
    if (!mine) return t.warn(g.board ? '이번 판은 끝냈어요. 다른 사람을 기다려요' : '관전 중에는 둘 수 없어요');
    const options = g.targets[p.id] ?? [];
    if (pick?.id === p.id) {
      // 같은 카드를 다시 누르면 갈 수 있는 곳(기초 더미 먼저)으로 바로
      setPick(null);
      if (options.length) return send(p.id, options.includes('f') ? 'f' : options[0]);
      return t.warn('이 카드를 놓을 곳이 없어요');
    }
    if (!options.length) {
      setPick(null);
      return t.warn(p.from === 'tab' && board && p.index! < board.tab[p.pile!].length - 1 ? '이 묶음을 이어 놓을 곳이 없어요' : '이 카드를 놓을 곳이 없어요');
    }
    setPick(p);
  };
  const drop = (to: Target) => {
    if (!pick) return;
    if (!targets.includes(to)) {
      setPick(null);
      return t.warn(to === 'f' ? '기초 더미에는 같은 무늬를 A부터 하나씩 쌓아요' : '색이 다르고 하나 작은 숫자만 이어 놓을 수 있어요. 빈 줄에는 K만 놓아요');
    }
    send(pick.id, to);
    setPick(null);
  };

  // 끌어다 놓기: 6px 넘게 움직이면 손에 든 카드(고스트)를 문서 맨 위에 그리고, 놓은 곳은 data-drop 으로 찾는다
  const onDown = (p: Pick) => (e: RPointerEvent<HTMLElement>) => {
    if (!mine || e.button !== 0) return;
    press.current = { pick: p, x: e.clientX, y: e.clientY, el: e.currentTarget };
  };
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const pr = press.current;
      if (!pr) return;
      if (!drag) {
        if (Math.hypot(e.clientX - pr.x, e.clientY - pr.y) < 6 || !board) return;
        const r = pr.el.getBoundingClientRect();
        setPick(pr.pick);
        setDrag({ pick: pr.pick, cards: runOf(board, pr.pick), x: e.clientX, y: e.clientY, dx: pr.x - r.left, dy: pr.y - r.top, w: r.width });
        return;
      }
      setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY } : d));
    };
    const up = (e: PointerEvent) => {
      const d = drag;
      press.current = null;
      if (!d) return;
      setDrag(null);
      // 손을 뗀 직후 따라오는 click 은 무시
      dragged.current = true;
      setTimeout(() => (dragged.current = false), 0);
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-drop]');
      const to = el?.dataset.drop as Target | undefined;
      if (!to) return setPick(null);
      if (!(g.targets[d.pick.id] ?? []).includes(to)) {
        setPick(null);
        return t.warn(to === 'f' ? '기초 더미에는 같은 무늬를 A부터 하나씩 쌓아요' : '색이 다르고 하나 작은 숫자만 이어 놓을 수 있어요. 빈 줄에는 K만 놓아요');
      }
      send(d.pick.id, to);
      setPick(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  });
  // 카드를 누름: 이미 고른 카드가 있고 누른 카드 자리가 놓을 수 있는 곳이면 거기에 놓고, 아니면 새로 고른다.
  // 바깥 자리(줄·기초 더미)의 누르기와 겹치지 않게 전파를 막는다
  const cardPress = (p: Pick) => {
    const run = () => {
      if (drag || dragged.current) return;
      const zone: Target | null = p.from === 'found' ? 'f' : p.from === 'tab' ? (`t${p.pile}` as Target) : null;
      if (pick && pick.id !== p.id && zone && targets.includes(zone)) return drop(zone);
      choose(p);
    };
    return {
      role: 'button' as const, tabIndex: 0,
      onClick: (e: { stopPropagation(): void }) => { e.stopPropagation(); run(); },
      onKeyDown: (e: { key: string; preventDefault(): void; stopPropagation(): void }) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        run();
      },
    };
  };

  const fk = `sl${g.round}`;
  const dragging = new Set(drag?.cards.map((c) => c.id) ?? []);
  const picked = new Set(pick && board ? runOf(board, pick).map((c) => c.id) : []);
  const cardEl = (c: Card, p: Pick, style?: CSSProperties) => (
    <div key={c.id} className={`sl-card ${picked.has(c.id) ? 'picked' : ''} ${dragging.has(c.id) ? 'lifted' : ''} ${g.targets[c.id] && mine ? 'can' : ''}`} style={style}
      data-flip={`${fk}-${c.id}`} aria-label={cardName(c)} onPointerDown={onDown(p)} {...(mine ? cardPress(p) : {})}>
      <PlayingCard card={c} size="md" />
    </div>
  );

  const ticker = !board ? '' : g.last?.type === 'clear' ? '모두 올렸어요! 🎉'
    : g.last?.type === 'recycle' ? `더미를 다시 넘겼어요 (${g.recycles}번째)`
    : g.last?.type === 'auto' ? `${g.last.n}장을 기초 더미로 올렸어요`
    : g.last?.type === 'flip' ? '뒤집힌 카드가 드러났어요' : '';
  const stuckHint = mine && g.idle >= 1 && !g.canAuto ? '한 바퀴를 돌았어요. 더 놓을 곳이 없으면 「끝내기」를 눌러요' : null;
  const total = board ? foundTotal(board.found) : 0;
  const othersPlaying = view.actors.filter((s) => s !== t.me).map((s) => t.names[s]);

  // 고른 카드 내려놓기: 판의 빈 곳 누르기 · Esc (고른 카드에 초점이 있다)
  const felt = board && (
    <section className={`tt-felt sl-felt ${pick ? 'picking' : ''}`} onClick={(e) => e.target === e.currentTarget && setPick(null)} onKeyDown={(e) => e.key === 'Escape' && setPick(null)} aria-label="솔리테어 판" style={{ ['--seat' as string]: seatColor(g.board ? t.me : watch) }}>
      <div className="sl-top">
        <div className={`sl-slot sl-stock ${g.canDraw && mine ? 'can' : ''}`} {...pressable(mine ? () => (g.canDraw ? act('move', { move: { type: 'draw' } }) : t.warn(board.waste.length ? '더미를 더 다시 넘길 수 없어요' : '넘길 카드가 없어요')) : null, board.stock ? `더미 ${board.stock}장 넘기기` : '더미 다시 넘기기')}>
          {board.stock ? <CardBack size="md" /> : <span className="sl-recycle" aria-hidden>{g.canDraw || !g.board ? '↻' : '✕'}</span>}
          <b className="sl-count">{board.stock}</b>
        </div>
        <div className={`sl-waste draw${g.config.draw}`}>
          {board.waste.slice(-Number(g.config.draw)).map((c, i, arr) => i === arr.length - 1
            ? cardEl(c, { id: c.id, from: 'waste' })
            : <div key={c.id} className="sl-card under" data-flip={`${fk}-${c.id}`}><PlayingCard card={c} size="md" /></div>)}
          {!board.waste.length && <div className="sl-slot empty" aria-hidden />}
        </div>
        <div className="sl-gap" />
        {board.found.map((top, suit) => (
          <div key={suit} data-drop="f" className={`sl-slot sl-found ${pick && targets.includes('f') && runOf(board, pick)[0]?.suit === suit ? 'target' : ''}`} aria-label={`${SUIT_NAMES[suit]} 기초 더미 ${top}장`}
            {...pressable(pick ? () => drop('f') : null, `${SUIT_NAMES[suit]} 기초 더미에 놓기`)}>
            {top ? cardEl({ id: `${suit}-${top}`, suit, rank: top }, { id: `${suit}-${top}`, from: 'found' }) : <span className={`sl-suit ${isRed(suit) ? 'red' : ''}`} aria-hidden>{SUITS[suit]}</span>}
          </div>
        ))}
      </div>
      <div className="sl-tab">
        {board.tab.map((pile, p) => {
          const downs = pile.filter((c) => !c.up).length;
          const ups = pile.length - downs;
          const to = `t${p}` as Target;
          return (
            <div key={p} data-drop={to} className={`sl-pile ${pick && targets.includes(to) ? 'target' : ''}`} style={{ ['--nd' as string]: downs, ['--nu' as string]: Math.max(1, ups - 1) }}
              {...pressable(pick ? () => drop(to) : null, `${p + 1}번째 줄에 놓기`)}>
              {!pile.length && <span className="sl-empty-k" aria-hidden>K</span>}
              {pile.map((c, k) => {
                const style = { ['--dk' as string]: Math.min(k, downs), ['--ku' as string]: Math.max(0, k - downs) } as CSSProperties;
                return c.up ? cardEl(c, { id: c.id, from: 'tab', pile: p, index: k }, style)
                  : <div key={c.id} className="sl-card down" style={style} data-flip={`${fk}-${c.id}`}><CardBack size="md" /></div>;
              })}
            </div>
          );
        })}
      </div>
    </section>
  );

  return <TableLayout layout="right" className="sl-game" dealIn={g.moves === 0} mine={mine} splash={t.splash}
    top={<>
      <TableTopBar view={view} act={act} round={g.round} rounds={g.config.rounds} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {g.status === 'playing' && <TableBanner t={t} act={act} icon={<SeatDot seat={Math.max(0, t.me)} size={16} />}
        title={!g.board ? '관전 중이에요' : g.done ? '이번 판을 끝냈어요' : g.solvable ? '남은 카드를 모두 올릴 수 있어요!' : '카드를 옮겨 기초 더미에 A부터 K까지 쌓아요'}
        hint={g.done ? (othersPlaying.length ? `${othersPlaying.join(', ')} 님을 기다려요` : '') : stuckHint ?? (g.players > 1 ? '같은 패로 모두 동시에 해요. 먼저 52장을 다 올리면 이겨요' : '카드를 눌러 고르고, 놓을 곳을 눌러요. 끌어다 놓아도 돼요')}
        steps={<span className="small nowrap"><b>{total}</b>/52장</span>} />}
    </>}
    main={<>
      {!g.board && g.boards && g.players > 1 && (
        <div className="sl-watch" role="tablist" aria-label="볼 사람">
          {g.boards.map((_, s) => <button key={s} role="tab" aria-selected={watch === s} className={`chip ${watch === s ? 'on' : ''}`} onClick={() => setWatch(s)}><SeatDot seat={s} size={12} /> {t.names[s]}</button>)}
        </div>
      )}
      {felt}
      {mine && (
        <div className="action-row sl-actions">
          {g.canAuto && <button className={`btn ${g.solvable ? 'primary' : ''}`} onClick={() => act('move', { move: { type: 'auto' } })}>{g.solvable ? '남은 카드 모두 올리기' : '올릴 수 있는 카드 올리기'}</button>}
          <ConfirmButton small label="끝내기" warning="정말 끝낼까요? 지금 올린 장수로 순위를 정해요" onConfirm={() => act('move', { move: { type: 'finish' } })} />
        </div>
      )}
      <Ticker text={ticker} />
      {drag && createPortal(
        <div className="sl-ghost" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, ['--gw' as string]: `${drag.w}px` } as CSSProperties} aria-hidden>
          {drag.cards.map((c, i) => <div key={c.id} className="sl-ghost-card" style={{ ['--i' as string]: i } as CSSProperties}><PlayingCard card={c} size="md" /></div>)}
        </div>, document.body)}
    </>}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={g.rivals.map((r, seat) => ({
        seat, accent: seatColor(seat), score: `${r.total}/52`, scoreLabel: '올린 카드',
        badge: r.cleared ? '다 올림 🎉' : r.done ? '끝냄' : undefined, dim: r.done && !r.cleared,
        children: <span className="sl-mini" aria-label={`기초 더미 ${r.found.map((n, s) => `${SUIT_NAMES[s]} ${n}`).join(', ')}`}>
          {r.found.map((n, s) => <i key={s} className={isRed(s) ? 'red' : ''} style={{ ['--p' as string]: n / 13 } as CSSProperties}>{SUITS[s]}</i>)}
        </span>,
      }))} />
      <RulesNote>
        <p className="small">이번 판: {g.config.draw}장씩 넘기기 · {g.redealsLeft === null ? '더미 다시 넘기기 무제한' : `다시 넘기기 ${g.redealsLeft}번 남음`}</p>
      </RulesNote>
    </>}
    overlay={g.status !== 'playing' && (peek
      ? <button className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <ResultSheet view={view} act={act} onLeave={onLeave} onPeek={() => setPeek(true)}
        headline={winner !== undefined ? `${t.names[winner]} 님이 52장을 모두 올렸어요!`
          : g.players === 1 ? `${lastRound[0] ?? 0}장을 올렸어요` : matchOver && leaders.length > 1 ? `${leaders.join(', ')} 님 공동 1등!` : `${leaders[0]} 님이 가장 많이 올렸어요!`}
        sub={g.players === 1 && winner === undefined ? '더미를 다른 순서로 다시 넘기거나, 빈 줄에 K를 먼저 옮겨 보세요' : undefined}
        columns={['이번 판', '수']}
        rows={totals.map((total, seat) => ({ seat, rank: ranking[seat], total, cells: [`${lastRound[seat] ?? 0}장`, g.rivals[seat].moves] }))}
        matchOver={matchOver} round={g.round} status={g.status} />)}
  />;
}
