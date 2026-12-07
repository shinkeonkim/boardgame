/**
 * 화면 움직임 (FLIP). 게임은 움직일 요소에 data-flip="고유id"만 붙이면 된다.
 *  - 같은 id가 다른 자리로 옮겨 가면 → 이전 자리에서 새 자리로 미끄러지듯 이동
 *    (손패 → 줄, 은행 → 내 보석, 공장 → 작업대 …)
 *  - 처음 보이는 id → 남이 둔 것이면 그 사람 자리에서 날아오고, 아니면 살며시 나타남
 *  - data-flip-enter="none"이면 나타남 효과 없음 (자주 생겼다 사라지는 표시용)
 * 실제 손놀림처럼 단계를 나눌 수 있다 (한 번의 상태 변화 안에서):
 *  - data-flip-via="id"   : 그 id가 「있던 자리」를 거쳐 간다 (화투: 손 → 맞춘 바닥 카드 위 → 먹은 패)
 *  - data-flip-delay="ms" : 그만큼 제자리에 머물렀다 움직인다 (먼저 친 카드가 내려앉은 뒤에 쓸어 감)
 *  - data-flip-land="slap": 내려앉을 때 살짝 눌렸다 펴짐 (내리치는 느낌, 번쩍임 없음)
 * TableLayout이 화면 전체에 대해 한 번 건다. 모든 렌더 뒤에 위치를 재고, 스크롤·크기 변화는 다시 잰다.
 * prefers-reduced-motion이면 움직이지 않는다.
 */
import { RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { clearActor, peekActor, peekMe, seatAnchor } from './action-feed';

/** 위치 + 그 카드가 속한 구역(손패·자리·가운데)의 위치. 구역째 밀려난 건 움직임이 아니다 */
interface Spot {
  r: DOMRect;
  scope: Element | null;
  sr: DOMRect | null;
  /** 배치상 위치(transform 제외): 들어 올림·부채꼴 회전 같은 겉모습 변화는 움직임이 아니다 */
  lx: number;
  ly: number;
  /**
   * 구역 안에서 다른 카드·말도 담고 있는 가장 바깥 조상(판 전체 등)과 그 안에서의 배치 위치.
   * 판째 밀려난 건 움직임이 아니다. (안쪽 묶음 — 줄 하나 — 이 판 안에서 옮겨 간 건 움직임이므로 가장 바깥만 본다)
   */
  outer: { a: Element; x: number; y: number } | null;
}

/** offsetParent를 따라 더한 배치 위치 (transform·애니메이션의 영향 없음) */
function layoutXY(el: Element | null): [number, number] {
  let x = 0;
  let y = 0;
  let e = el as HTMLElement | null;
  while (e) {
    x += e.offsetLeft;
    y += e.offsetTop;
    e = e.offsetParent as HTMLElement | null;
  }
  return [x, y];
}
type Snap = Map<string, Spot> & { fit?: string; viewport?: string };
const SCOPE = '[data-flip-scope], .hand-panel, [data-seat], .sr-center';
/** 구역을 따로 정하지 않은 요소의 구역: 판 영역·정보 패널 (위 차례 띠가 생기거나 없어져 판째 밀리는 건 움직임이 아님) */
const FALLBACK_SCOPE = '.table-main-in, .table-side';

/** 새 요소가 날아올 출발점: data-flip-from="선택자"(예: 더미) > 방금 둔 사람 자리 */
function fromOf(node: HTMLElement, actor: number | null): Element | null {
  const sel = node.dataset.flipFrom;
  if (sel) {
    if (sel === 'none') return null;
    if (/^\d+$/.test(sel)) return seatAnchor(Number(sel));
    return document.querySelector(sel);
  }
  return actor === null ? null : seatAnchor(actor);
}

/**
 * 진행 중인 움직임을 잠깐 「끝난 상태」로 돌려 놓고 fn을 부른 뒤 되돌린다 (그리지 않으므로 보이지 않음).
 * 날아가는 중·내려앉는 중(scale)인 요소를 그대로 재면 그 중간 위치가 「이전 자리」로 저장되고,
 * 다음 렌더(타이머·감정 표현·다음 상태 등)에서 그 자리에서 다시 날아오는 움직임이 한 번 더 재생된다.
 * 무한 반복(깜빡임 등)은 위치를 바꾸지 않는 표시용이므로 건드리지 않는다.
 */
function atRest<T>(root: HTMLElement, fn: () => T): T {
  const saved: [Animation, CSSNumberish | null][] = [];
  if (typeof root.getAnimations === 'function') {
    for (const a of root.getAnimations({ subtree: true })) {
      const t = a.effect?.getComputedTiming();
      if (!t || a.playState === 'finished' || !Number.isFinite(Number(t.endTime))) continue;
      saved.push([a, a.currentTime]);
      try {
        a.currentTime = Number(t.endTime);
      } catch {
        saved.pop();
      }
    }
  }
  try {
    return fn();
  } finally {
    for (const [a, ct] of saved) {
      try {
        a.currentTime = ct;
      } catch {
        /* ignore */
      }
    }
  }
}

function measure(root: HTMLElement): Snap {
  return atRest(root, () => measureNow(root));
}

function measureNow(root: HTMLElement): Snap {
  const out: Snap = new Map();
  const win = root.ownerDocument.defaultView;
  if (win) out.viewport = `${win.innerWidth}×${win.innerHeight}`;
  // 판 맞춤 배율(fitMain)이 바뀌면 모든 게 같이 줄거나 커진다 — 그건 움직임이 아님
  out.fit = [root.style.getPropertyValue('--z'), root.querySelector<HTMLElement>('.table-main')?.dataset.fit].join('/');
  const scopes = new Map<Element, DOMRect>();
  const flips = [...root.querySelectorAll<HTMLElement>('[data-flip]')].filter((el) => el.dataset.flip);
  // 조상마다 담고 있는 카드·말 수 (둘 이상 담은 것 = 판·줄·손패 같은 묶음)
  const holds = new Map<Element, number>();
  for (const el of flips) for (let a = el.parentElement; a && a !== root; a = a.parentElement) holds.set(a, (holds.get(a) ?? 0) + 1);
  flips.forEach((el) => {
    const id = el.dataset.flip!;
    const scope = el.parentElement?.closest(SCOPE) ?? el.parentElement?.closest(FALLBACK_SCOPE) ?? null;
    let sr: DOMRect | null = null;
    if (scope) {
      sr = scopes.get(scope) ?? scope.getBoundingClientRect();
      scopes.set(scope, sr);
    }
    const [ex, ey] = layoutXY(el);
    const [sx, sy] = scope ? layoutXY(scope) : [0, 0];
    let outer: Spot['outer'] = null;
    for (let a = el.parentElement; a && a !== root && a !== scope; a = a.parentElement) {
      if ((holds.get(a) ?? 0) < 2) continue;
      const [ax, ay] = layoutXY(a);
      outer = { a, x: ex - ax, y: ey - ay };
    }
    out.set(id, { r: el.getBoundingClientRect(), scope, sr, lx: ex - sx, ly: ey - sy, outer });
  });
  return out;
}

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FLIP_ANIM = 'bg-flip';

/** 끌어다 놓은 요소: 다음 렌더에서 「원래 자리」가 아니라 「놓은 자리」(끌던 그림자 위치)에서 출발 */
const forcedStarts = new Map<string, DOMRect>();
export function flipStartAt(id: string, rect: DOMRect) {
  forcedStarts.set(id, rect);
  setTimeout(() => {
    if (forcedStarts.get(id) === rect) forcedStarts.delete(id);
  }, 1500);
}

/**
 * 이 요소가 아직 끝나지 않은 이동 중이면: 출발 전(나눠 주기 순서를 기다리는 중)이면 그대로 둔다 — 새 자리로 도착하므로.
 * 날아가는 중이면 그 움직임을 멈추고 「지금 보이는 자리」를 돌려준다 (거기서 이어서 새 자리로).
 * 같은 요소에 움직임이 겹쳐 처음부터 다시 날아오거나, 아직 안 나눠 준 카드가 먼저 보이는 일을 막는다.
 */
function inFlight(node: HTMLElement): 'pending' | DOMRect | null {
  if (typeof node.getAnimations !== 'function') return null;
  const mine = node.getAnimations().filter((a) => a.id === FLIP_ANIM && a.playState !== 'finished');
  if (!mine.length) return null;
  const waiting = mine.some((a) => Number(a.currentTime ?? 0) < (Number(a.effect?.getTiming().delay) || 0));
  if (waiting) return 'pending';
  const here = node.getBoundingClientRect();
  mine.forEach((a) => a.cancel());
  return here;
}
const EASE = 'cubic-bezier(0.22, 0.8, 0.28, 1)';

const center = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/**
 * 한 요소를 시작점(from) → (경유점 via) → 제자리로. 좌표는 화면 기준 중심점.
 * 크기는 시작 요소 크기에서 제 크기로 자연스럽게 (손패의 큰 카드가 먹은 패의 작은 카드가 되는 등).
 */
function travel(node: HTMLElement, r: DOMRect, from: DOMRect, o: { via?: DOMRect | null; delay?: number; land?: string | undefined; duration?: number; hidden?: boolean }) {
  const scale = node.offsetWidth ? r.width / node.offsetWidth : 1;
  const z = scale > 0.2 ? scale : 1; // 화면 맞춤 배율(zoom) 보정
  const c = center(r);
  const off = (p: DOMRect) => {
    const q = center(p);
    return { x: (q.x - c.x) / z, y: (q.y - c.y) / z, s: r.width ? Math.max(0.4, Math.min(2.2, p.width / r.width)) : 1 };
  };
  const a = off(from);
  const v = o.via ? off(o.via) : null;
  const dist = Math.hypot(a.x, a.y) + (v ? Math.hypot(a.x - v.x, a.y - v.y) : 0);
  const duration = o.duration ?? Math.min(720, 300 + dist * 0.4) + (v ? 260 : 0);
  const frames: Keyframe[] = [{ transform: `translate(${a.x}px, ${a.y}px) scale(${a.s})`, zIndex: 6, ...(o.hidden ? { opacity: 0 } : {}) }];
  // 나눠 받는 카드: 떠나기 전엔 보이지 않다가(아직 더미 속) 더미를 떠나는 순간부터 보임
  if (o.hidden) frames.push({ transform: `translate(${a.x}px, ${a.y}px) scale(${a.s})`, zIndex: 6, opacity: 1, offset: 0.06 });
  if (v) {
    // 경유점에 내려앉아 잠깐 머무름 (맞춘 카드 위에 탁 → 같이 쓸어 감)
    frames.push({ transform: `translate(${v.x}px, ${v.y - 2}px) scale(${v.s})`, zIndex: 6, offset: 0.38, easing: 'ease-in' });
    frames.push({ transform: `translate(${v.x}px, ${v.y}px) scale(${v.s * 0.98})`, zIndex: 6, offset: 0.46 });
    frames.push({ transform: `translate(${v.x}px, ${v.y}px) scale(${v.s})`, zIndex: 6, offset: 0.62, easing: EASE });
  }
  if (o.land === 'slap') {
    frames.push({ transform: 'translate(0, -3px) scale(1.02)', zIndex: 6, offset: 0.86, easing: 'ease-in' });
    frames.push({ transform: 'translate(0, 0) scale(0.985)', zIndex: 6, offset: 0.93 });
  }
  frames.push({ transform: 'translate(0, 0) scale(1)', zIndex: 6 });
  const anim = node.animate(frames, { duration, delay: o.delay ?? 0, easing: v || o.land ? 'linear' : EASE, fill: 'backwards' });
  anim.id = FLIP_ANIM;
}

export function useFlip(root: RefObject<HTMLElement>) {
  const prev = useRef<Snap | null>(null);

  // 모든 렌더 뒤: 이전 위치와 비교해 움직임
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    if (reduced()) {
      prev.current = null;
      clearActor();
      return;
    }
    const before = prev.current;
    const now = measure(el);
    prev.current = now;
    const actor = peekActor();
    const dealOnMount = el.dataset.dealOnMount === '1';
    if (!before && !dealOnMount) {
      clearActor();
      return;
    }
    // 더미 같은 곳에서 여러 장이 한꺼번에 나오면(나눠 주기) 자리를 번갈아 한 장씩, 차례로
    const dealt = new Map<HTMLElement, number>();
    {
      const groups = new Map<string, HTMLElement[]>();
      el.querySelectorAll<HTMLElement>('[data-flip][data-flip-from]').forEach((node) => {
        const sel = node.dataset.flipFrom;
        if (!sel || sel === 'none' || /^\d+$/.test(sel) || before?.has(node.dataset.flip!) || node.dataset.flipEnter === 'none') return;
        const g = (node.closest('[data-seat]') as HTMLElement | null)?.dataset.seat ?? '_';
        const key = `${sel}|${g}`;
        groups.set(key, [...(groups.get(key) ?? []), node]);
      });
      const list = [...groups.values()];
      const many = list.reduce((a, x) => a + x.length, 0) > 1;
      if (many) list.forEach((nodes, gi) => nodes.forEach((n, k) => dealt.set(n, Math.min(2400, (k * list.length + gi) * 85))));
    }
    el.querySelectorAll<HTMLElement>('[data-flip]').forEach((node) => {
      const id = node.dataset.flip!;
      const spot = now.get(id);
      if (!spot) return;
      const r = spot.r;
      const forced = forcedStarts.get(id);
      if (forced) {
        // 끌어다 놓은 것: 손을 놓은 자리에서 제자리로 (원래 자리로 돌아갔다 다시 날아가지 않게)
        forcedStarts.delete(id);
        inFlight(node);
        travel(node, r, forced, { duration: 260 });
        return;
      }
      const ps = before?.get(id);
      if (ps && before && (before.fit !== now.fit || before.viewport !== now.viewport)) return;
      // 같은 구역 안에서 제자리면(구역째 밀려났을 뿐이면) 움직이지 않음 — 남의 손패가 늘어 내 손이 밀리는 경우 등
      if (ps && ps.scope && ps.scope === spot.scope && Math.abs(ps.lx - spot.lx) + Math.abs(ps.ly - spot.ly) < 3) return;
      // 판 전체처럼 여러 개를 담은 가장 바깥 묶음 안에서 제자리면(판째 밀렸을 뿐이면) 움직이지 않음
      if (ps?.outer && spot.outer && ps.outer.a === spot.outer.a && Math.abs(ps.outer.x - spot.outer.x) + Math.abs(ps.outer.y - spot.outer.y) < 3) return;
      const p = ps?.r;
      const viaId = node.dataset.flipVia;
      const via = viaId ? (before?.get(viaId)?.r ?? null) : null;
      const delay = (Number(node.dataset.flipDelay ?? 0) || 0) + (dealt.get(node) ?? 0);
      const land = node.dataset.flipLand;
      if (p) {
        if (Math.abs(p.left - r.left) + Math.abs(p.top - r.top) < 3) return;
        const fl = inFlight(node);
        if (fl === 'pending') return;
        travel(node, r, fl ?? p, { via: fl ? null : via, delay: fl ? 0 : delay, land });
      } else if (node.dataset.flipEnter !== 'none') {
        // 처음 그리는 화면: 막 시작한 판(dealOnMount)에서 더미에서 나오는 카드만 움직임
        if (!before && !(dealOnMount && node.dataset.flipFrom)) return;
        // 남이 방금 둔 것: 그 사람 자리(또는 data-flip-from이 가리키는 곳)에서 날아온다
        const src = fromOf(node, actor);
        // 남이 한 동작이라도 「내 영역」(내 손패·내 먹은 패·아래 내 자리)에 새로 생긴 건 그 사람 자리에서 날아오지 않는다
        const me = peekMe();
        const mine = !node.dataset.flipFrom && !!node.closest(`.hand-panel, .sr-bottom, .gs-me${me !== null ? `, [data-seat="${me}"]` : ''}`);
        const own = (actor !== null && !node.dataset.flipFrom && !via && node.closest(`[data-seat="${actor}"]`)) || mine;
        if (src && !own) {
          const a = src.getBoundingClientRect();
          // 자리 상자는 카드보다 크므로 카드 크기로 줄여 가운데서 출발
          const w = Math.min(a.width, r.width);
          const h = Math.min(a.height, r.height);
          const start = new DOMRect(a.left + a.width / 2 - w / 2, a.top + a.height / 2 - h / 2, w, h);
          travel(node, r, start, { via, delay, land: land ?? (dealt.has(node) ? undefined : 'slap'), hidden: dealt.has(node) || delay > 0, duration: dealt.has(node) ? 420 : undefined });
        } else node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay, easing: 'ease-out', fill: 'backwards' });
      }
    });
    clearActor();
  });

  // 스크롤·화면 크기 변화로 위치가 바뀐 건 움직임이 아니다 → 다시 재 둔다
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let raf = 0;
    const remeasure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (root.current) prev.current = reduced() ? null : measure(root.current);
      });
    };
    el.addEventListener('scroll', remeasure, true);
    addEventListener('resize', remeasure);
    // 이 화면 전체가 다시 그려지지 않고 바뀐 것(안쪽 부품만의 상태 변화, 판 맞춤 배율 조정, 글자 길이 변화 등)도
    // 「지금 보이는 자리」로 다시 재 둔다. 그러지 않으면 낡은 자리가 남아 다음 상태가 올 때
    // 이미 제자리에 있는 카드가 옛 자리에서 다시 날아온다.
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(remeasure) : null;
    mo?.observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(remeasure) : null;
    ro?.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', remeasure, true);
      removeEventListener('resize', remeasure);
      mo?.disconnect();
      ro?.disconnect();
    };
  }, [root]);
}

/**
 * 고유 id가 없는 것(공장의 타일, 불꽃 더미 등)을 「날려 보내는」 움직임.
 * 도착한 요소(to)의 모양을 복제해 문서 맨 위(배율 밖)에 띄우고 from 자리에서 to 자리로 보낸다.
 * count개면 조금씩 늦게 차례로. 끝나면 복제본은 지운다.
 */
export function flyClone(
  from: Element | DOMRect | null | undefined,
  to: Element | null | undefined,
  opts: { count?: number; delay?: number; duration?: number; /** 도착 요소 대신 이 요소의 모양으로 날림 (도착 칸 가운데에 내려앉음) */ like?: Element | null } = {},
) {
  if (!from || !to || reduced() || typeof document === 'undefined') return;
  const a = from instanceof Element ? from.getBoundingClientRect() : from;
  const look = (opts.like ?? to) as HTMLElement;
  const tb = to.getBoundingClientRect();
  const lb = look.getBoundingClientRect();
  if (!tb.width || !a.width || !lb.width) return;
  // 모양 요소 크기로, 도착 칸 가운데에
  const b = opts.like ? new DOMRect(tb.left + tb.width / 2 - lb.width / 2, tb.top + tb.height / 2 - lb.height / 2, lb.width, lb.height) : tb;
  const n = Math.max(1, Math.min(opts.count ?? 1, 6));
  for (let i = 0; i < n; i++) {
    const ghost = look.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('data-flip');
    Object.assign(ghost.style, {
      position: 'fixed',
      left: `${b.left}px`,
      top: `${b.top}px`,
      width: `${b.width}px`,
      height: `${b.height}px`,
      margin: '0',
      zIndex: '60',
      pointerEvents: 'none',
      boxSizing: 'border-box',
      animation: 'none',
    });
    // 배율(zoom) 안의 크기 그대로 보이게: 복제본은 배율 밖이므로 원래 글자·테두리 크기를 배율만큼 키운다
    const z = look.offsetWidth ? lb.width / look.offsetWidth : 1;
    if (Math.abs(z - 1) > 0.02) ghost.style.zoom = String(z);
    if (Math.abs(z - 1) > 0.02) Object.assign(ghost.style, { left: `${b.left / z}px`, top: `${b.top / z}px`, width: `${b.width / z}px`, height: `${b.height / z}px` });
    document.body.appendChild(ghost);
    const dx = (a.left + a.width / 2 - (b.left + b.width / 2)) / z + (i - (n - 1) / 2) * 6;
    const dy = (a.top + a.height / 2 - (b.top + b.height / 2)) / z;
    const anim = ghost.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(0.9)`, opacity: 0.95 },
        { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 10}px) scale(1.02)`, opacity: 1, offset: 0.55 },
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      ],
      { duration: opts.duration ?? 520, delay: (opts.delay ?? 0) + i * 70, easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)', fill: 'backwards' },
    );
    // 날아가는 동안 진짜 도착 요소는 잠깐 숨긴다 (두 개로 보이지 않게)
    const target = to as HTMLElement;
    if (i === 0 && !opts.like) target.style.visibility = 'hidden';
    anim.onfinish = anim.oncancel = () => {
      ghost.remove();
      if (i === n - 1 && !opts.like) target.style.visibility = '';
    };
  }
}
