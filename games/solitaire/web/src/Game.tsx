import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { foundTotal, type BoardView, type Card, type Config, type Target, type View } from '@bg/solitaire-engine';
import { tapTarget, type Pick } from './tap';
import { CardBack, ConfirmButton, PlayingCard, SUITS, SUIT_NAMES, SeatDot, cardName, isRed, pressable, seatColor } from '@bg/ui';
import {
  ResultSheet, RulesNote, SeatList, TableBanner, TableEmotes, TableLayout, TableTopBar, Ticker, flipStartAt, rankOf, useChangeSound, usePeek, useTable,
  type GameScreenProps,
} from '@bg/web';

type Drag = { pick: Pick; cards: Card[]; x: number; y: number; dx: number; dy: number; w: number };

const SOUND = { draw: 'flip', recycle: 'shuffle', tab: 'card', flip: 'flip', found: 'deal', auto: 'sweep', finish: 'thud', clear: 'win' } as const;
const BAD_DROP = (to: Target) => (to === 'f' ? '기초 더미에는 같은 무늬를 A부터 하나씩 쌓아요' : '색이 다르고 하나 작은 숫자만 이어 놓을 수 있어요. 빈 줄에는 K만 놓아요');

/** 어떤 카드를 골랐는지 → 옮길 카드 묶음 */
function runOf(b: BoardView, pick: Pick): Card[] {
  if (pick.from === 'tab') return b.tab[pick.pile!].slice(pick.index!);
  const [suit, rank] = pick.id.split('-').map(Number);
  return [{ id: pick.id, suit, rank }];
}

const area = (a: DOMRect, b: DOMRect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const inside = (r: DOMRect, x: number, y: number) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

/**
 * 끌던 카드를 놓은 곳: 손끝 아래가 놓을 수 있는 곳이면 거기, 아니면 들고 있던 카드가 가장 많이 걸친 「놓을 수 있는 곳」(카드 넓이의 1/5 이상).
 * 손끝이 놓을 수 없는 곳(원래 자리 말고)에 있으면 그곳을 bad 로 돌려 이유를 알려 준다.
 */
function dropZone(ghost: DOMRect, x: number, y: number, valid: readonly Target[], home: Target | null): { to?: Target; bad?: Target } {
  let best: Target | undefined;
  let most = 0;
  let pointed: Target | undefined;
  for (const el of document.querySelectorAll<HTMLElement>('.sl-felt [data-drop]')) {
    const to = el.dataset.drop as Target;
    const r = el.getBoundingClientRect();
    if (inside(r, x, y)) pointed = to;
    if (!valid.includes(to)) continue;
    const a = area(ghost, r);
    if (a > most) [best, most] = [to, a];
  }
  if (pointed && valid.includes(pointed)) return { to: pointed };
  if (best && most >= ghost.width * ghost.height * 0.2) return { to: best };
  return pointed && pointed !== home ? { bad: pointed } : {};
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const t = useTable(view, notify, { title: 'Solitaire', turn: view.actors[0] ?? 0, playing: g.status === 'playing', simultaneous: true, quiet: true, stepKey: g.round });
  const [peek, setPeek] = usePeek(`${g.status}-${g.round}`);
  const [watch, setWatch] = useState(0);
  // 키보드로 고른 카드 (Enter → 놓을 곳에서 Enter). 마우스·손가락은 한 번 누르기와 끌기만 쓴다
  const [pick, setPick] = useState<Pick | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<{ pick: Pick; x: number; y: number; el: HTMLElement; touch: boolean } | null>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  // 놓아서 보낸 수: 서버가 받아 판이 바뀔 때까지 손에 든 카드를 놓은 자리에 그대로 둔다 (원래 자리로 돌아갔다 다시 날아가지 않게)
  const sent = useRef<number | null>(null);
  const dragged = useRef(false);
  useChangeSound(`${g.round}-${g.moves}`, g.last ? SOUND[g.last.type] : null);
  useEffect(() => setPick(null), [g.moves, g.round]);
  useEffect(() => {
    if (sent.current !== null && sent.current !== g.moves) {
      sent.current = null;
      setDrag(null);
    }
  }, [g.moves]);

  const board = g.board ?? g.boards?.[watch] ?? null;
  const mine = !!g.board && !g.done && g.status === 'playing';
  const matchOver = g.status === 'match-over';
  const totals = g.history.reduce((acc, r) => acc.map((v, i) => v + (r[i] ?? 0)), Array(g.players).fill(0) as number[]);
  const ranking = rankOf(totals);
  const leaders = ranking.flatMap((r, s) => (r === 1 ? [t.names[s]] : []));
  const lastRound = g.history.at(-1) ?? [];
  const winner = g.clearedBy[0];
  // 판이 바뀐 이번 그림부터는 손에 든 카드를 지운다 (놓은 카드는 놓은 자리에서 제자리로 미끄러져 들어감)
  const held = drag && !(sent.current !== null && sent.current !== g.moves) ? drag : null;
  const active = held?.pick ?? pick;
  const targets = active ? g.targets[active.id] ?? [] : [];

  const send = (id: string, to: Target) => void act('move', { move: { type: 'move', card: id, to } });
  const notMine = () => t.warn(g.board ? '이번 판은 끝냈어요. 다른 사람을 기다려요' : '관전 중에는 둘 수 없어요');
  const nowhere = (p: Pick) => t.warn(p.from === 'tab' && board && p.index! < board.tab[p.pile!].length - 1 ? '이 묶음을 이어 놓을 곳이 없어요' : '이 카드를 놓을 곳이 없어요');
  // 키보드: 고르기 → 놓을 곳. 같은 카드에서 한 번 더 Enter 면 한 번 누르기와 같은 곳으로
  const choose = (p: Pick) => {
    if (!mine) return notMine();
    const options = g.targets[p.id] ?? [];
    if (pick?.id === p.id) {
      setPick(null);
      const to = board && tapTarget(board, p, options);
      return to ? send(p.id, to) : nowhere(p);
    }
    if (!options.length) {
      setPick(null);
      return nowhere(p);
    }
    setPick(p);
  };
  const drop = (to: Target) => {
    if (!pick) return;
    setPick(null);
    if (!targets.includes(to)) return t.warn(BAD_DROP(to));
    send(pick.id, to);
  };
  // 마우스·손가락으로 한 번 누르기: 고르지 않고 바로 갈 곳(기초 더미 → 카드가 있는 줄 → 빈 줄)으로
  const tap = (p: Pick) => {
    if (!mine) return notMine();
    if (p.from === 'found') return t.warn('기초 더미의 카드는 끌어서 줄로 내릴 수 있어요');
    const to = board && tapTarget(board, p, g.targets[p.id] ?? []);
    return to ? send(p.id, to) : nowhere(p);
  };

  // 끌어다 놓기: 조금 움직이면(마우스 4px · 손가락 8px) 손에 든 카드를 문서 맨 위에 그린다.
  // 움직이는 동안은 React 를 다시 그리지 않고 손에 든 카드의 transform 만 바꾼다 (판 전체를 매번 다시 그리면 끊긴다)
  const onDown = (p: Pick) => (e: RPointerEvent<HTMLElement>) => {
    if (!mine || e.button !== 0 || sent.current !== null) return;
    press.current = { pick: p, x: e.clientX, y: e.clientY, el: e.currentTarget, touch: e.pointerType !== 'mouse' };
  };
  const live = useRef({ drag, board, g, t, fk: '' });
  live.current = { drag, board, g, t, fk: `sl${g.round}` };
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const pr = press.current;
      const { drag, board } = live.current;
      if (!pr || !board) return;
      if (!drag) {
        if (Math.hypot(e.clientX - pr.x, e.clientY - pr.y) < (pr.touch ? 8 : 4)) return;
        const r = pr.el.getBoundingClientRect();
        const d = { pick: pr.pick, cards: runOf(board, pr.pick), x: pr.x, y: pr.y, dx: pr.x - r.left, dy: pr.y - r.top, w: r.width };
        live.current.drag = d;
        setDrag(d);
      }
      const gh = ghostRef.current;
      const d = live.current.drag!;
      if (gh) gh.style.transform = `translate3d(${e.clientX - d.x}px, ${e.clientY - d.y}px, 0)`;
      else requestAnimationFrame(() => ghostRef.current && (ghostRef.current.style.transform = `translate3d(${e.clientX - d.x}px, ${e.clientY - d.y}px, 0)`));
    };
    const up = (e: PointerEvent) => {
      const { drag: d, g, t, fk } = live.current;
      press.current = null;
      if (!d || sent.current !== null) return;
      // 손을 뗀 직후 따라오는 click 은 무시
      dragged.current = true;
      setTimeout(() => (dragged.current = false), 0);
      const gh = ghostRef.current;
      const rects = gh ? [...gh.querySelectorAll('.sl-ghost-card')].map((el) => el.getBoundingClientRect()) : [];
      const home: Target | null = d.pick.from === 'tab' ? (`t${d.pick.pile}` as Target) : d.pick.from === 'found' ? 'f' : null;
      const valid = g.targets[d.pick.id] ?? [];
      const { to, bad } = rects[0] ? dropZone(rects[0], e.clientX, e.clientY, valid, home) : {};
      // 놓은 자리에서 출발: 성공이면 새 자리로, 아니면 원래 자리로 미끄러져 돌아간다
      d.cards.forEach((c, i) => rects[i] && flipStartAt(`${fk}-${c.id}`, rects[i]));
      if (to) {
        sent.current = g.moves;
        send(d.pick.id, to);
        // 서버가 답하지 않으면 원래 자리로
        setTimeout(() => {
          if (sent.current === g.moves) {
            sent.current = null;
            setDrag(null);
          }
        }, 1500);
        return;
      }
      setDrag(null);
      if (bad) t.warn(BAD_DROP(bad));
    };
    const cancel = () => {
      press.current = null;
      if (live.current.drag && sent.current === null) setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 카드를 누름: 키보드로 고른 카드가 있고 누른 카드 자리가 놓을 수 있는 곳이면 거기에 놓고, 아니면 한 번 누르기.
  // 바깥 자리(줄·기초 더미)의 누르기와 겹치지 않게 전파를 막는다
  const cardPress = (p: Pick) => {
    const zone: Target | null = p.from === 'found' ? 'f' : p.from === 'tab' ? (`t${p.pile}` as Target) : null;
    const placed = () => {
      if (pick && pick.id !== p.id && zone && targets.includes(zone)) {
        drop(zone);
        return true;
      }
      return false;
    };
    return {
      role: 'button' as const, tabIndex: 0,
      onClick: (e: { stopPropagation(): void }) => {
        e.stopPropagation();
        if (held || dragged.current || placed()) return;
        setPick(null);
        tap(p);
      },
      onKeyDown: (e: { key: string; preventDefault(): void; stopPropagation(): void }) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        if (!placed()) choose(p);
      },
    };
  };

  const fk = `sl${g.round}`;
  const dragging = new Set(held?.cards.map((c) => c.id) ?? []);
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

  // 키보드로 고른 카드 내려놓기: 판의 빈 곳 누르기 · Esc (고른 카드에 초점이 있다)
  const felt = board && (
    <section className={`tt-felt sl-felt ${active ? 'picking' : ''}`} onClick={(e) => e.target === e.currentTarget && setPick(null)} onKeyDown={(e) => e.key === 'Escape' && setPick(null)} aria-label="솔리테어 판" style={{ ['--seat' as string]: seatColor(g.board ? t.me : watch) }}>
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
          <div key={suit} data-drop="f" className={`sl-slot sl-found ${active && targets.includes('f') && runOf(board, active)[0]?.suit === suit ? 'target' : ''}`} aria-label={`${SUIT_NAMES[suit]} 기초 더미 ${top}장`}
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
            <div key={p} data-drop={to} className={`sl-pile ${active && targets.includes(to) ? 'target' : ''}`} style={{ ['--nd' as string]: downs, ['--nu' as string]: Math.max(1, ups - 1) }}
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
        hint={g.done ? (othersPlaying.length ? `${othersPlaying.join(', ')} 님을 기다려요` : '') : stuckHint ?? (g.players > 1 ? '같은 패로 모두 동시에 해요. 먼저 52장을 다 올리면 이겨요' : '카드를 누르면 갈 수 있는 곳으로 바로 옮겨요. 원하는 곳에 끌어다 놓아도 돼요')}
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
      {held && createPortal(
        <div ref={ghostRef} className="sl-ghost" style={{ left: held.x - held.dx, top: held.y - held.dy, ['--gw' as string]: `${held.w}px` } as CSSProperties} aria-hidden>
          {held.cards.map((c, i) => <div key={c.id} className="sl-ghost-card" style={{ ['--i' as string]: i } as CSSProperties}><PlayingCard card={c} size="md" /></div>)}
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
