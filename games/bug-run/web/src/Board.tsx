import { useRef, type CSSProperties, type ReactNode } from 'react';
import { CORNERS, MARK_GLYPH, MARK_NAMES, N, armsOf, type Bug, type Gate } from '@bg/bug-run-engine';
import { seatColor } from '@bg/ui';

/** 한 칸 = 10, 판 둘레 4 */
const C = 10;
const at = (v: number) => v * C;
const mid = (v: number) => v * C + C / 2;
const ARM: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** 벌레 그림: 동글동글한 무당벌레 (새로 그린 그림). 위쪽을 보고 있고, 방향은 바깥에서 돌린다 */
export function BugIcon({ size = 7.4 }: { size?: number }) {
  const s = size / 10;
  return <g className="br-bug-body" transform={`scale(${s})`}>
    {/* 짧고 동그란 다리 · 더듬이 */}
    <g stroke="#3a2a2a" strokeWidth="0.8" strokeLinecap="round" fill="none">
      <path d="M-3.9 -0.4 L-5 -1.2 M-4.1 1.8 L-5.3 2.2 M-3.6 3.9 L-4.6 4.9 M3.9 -0.4 L5 -1.2 M4.1 1.8 L5.3 2.2 M3.6 3.9 L4.6 4.9" />
      <path d="M-0.9 -4.6 Q-1.6 -6.2 -2.6 -6.6 M0.9 -4.6 Q1.6 -6.2 2.6 -6.6" />
    </g>
    <circle cx="-2.7" cy="-6.6" r="0.75" fill="#3a2a2a" />
    <circle cx="2.7" cy="-6.6" r="0.75" fill="#3a2a2a" />
    {/* 머리: 큰 눈 + 볼 */}
    <circle cx="0" cy="-3.3" r="2.4" fill="#3a2a2a" />
    <circle cx="-0.9" cy="-3.6" r="0.75" fill="#fff" />
    <circle cx="0.9" cy="-3.6" r="0.75" fill="#fff" />
    <circle cx="-0.75" cy="-3.5" r="0.35" fill="#3a2a2a" />
    <circle cx="1.05" cy="-3.5" r="0.35" fill="#3a2a2a" />
    {/* 둥근 빨간 등딱지 + 점 */}
    <circle cx="0" cy="1.4" r="4.3" fill="#ef5b4c" stroke="#b8352b" strokeWidth="0.5" />
    <path d="M0 -2.8 V5.6" stroke="#b8352b" strokeWidth="0.55" />
    <g fill="#3a2a2a">
      <circle cx="-2.1" cy="-0.1" r="0.8" />
      <circle cx="2.1" cy="-0.1" r="0.8" />
      <circle cx="-1.9" cy="3" r="0.95" />
      <circle cx="1.9" cy="3" r="0.95" />
    </g>
    <ellipse cx="-1.9" cy="-1.3" rx="1.1" ry="0.6" fill="#fff" opacity="0.45" transform="rotate(-30 -1.9 -1.3)" />
  </g>;
}

/** 돌림문 그림: 꼭짓점의 축 + 날개 (돌아가는 움직임을 위해 각도는 누적 값으로 받는다) */
function GateShape({ g, angle, state, onPick, label }: {
  g: Gate; angle: number; state: 'idle' | 'can' | 'picked'; onPick?: () => void; label: string;
}) {
  const base = armsOf({ shape: g.shape, rot: 0 });
  const interactive = !!onPick;
  return <g className={`br-gate ${state}`} data-gate={`${g.x},${g.y}`} data-mark={g.mark}
    transform={`translate(${at(g.x)} ${at(g.y)})`}
    {...(interactive ? {
      role: 'button', tabIndex: 0, 'aria-label': label, 'aria-pressed': state === 'picked',
      onClick: onPick,
      onKeyDown: (e: { key: string; preventDefault(): void }) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(); } },
    } : { 'aria-label': label })}>
    {interactive && <circle className="br-gate-hit" r={C * 0.95} />}
    {state !== 'idle' && <circle className="br-gate-ring" r={C * 0.72} />}
    <g className="br-gate-spin" style={{ transform: `rotate(${angle}deg)` } as CSSProperties}>
      {base.map((d) => <line key={d} className="br-arm" x1={0} y1={0} x2={ARM[d][0] * C} y2={ARM[d][1] * C} />)}
      {base.map((d) => <line key={`i${d}`} className="br-arm-in" x1={0} y1={0} x2={ARM[d][0] * C * 0.96} y2={ARM[d][1] * C * 0.96} />)}
    </g>
    <circle className="br-hub" r={2.7} />
    <text className="br-mark" data-mark={g.mark} y={1.15} textAnchor="middle">{MARK_GLYPH[g.mark]}</text>
  </g>;
}

/**
 * 판 전체. gates·bug·owners 는 지금 그릴 상태.
 * angles: 문별 누적 각도 (없으면 rot × 90) · stepMs: 벌레가 한 칸 가는 시간 (그동안 미끄러지듯 옮겨 간다)
 */
export function Board({ gates, angles, bug, bugAngle, stepMs = 0, owners, tokens, names, can = [], picked = null, onGate, falling = null, walking = false, children, label = '벌레 몰이 판' }: {
  gates: Gate[]; angles?: number[]; bug: Bug | null; bugAngle?: number; stepMs?: number; owners: number[]; tokens?: number[]; names?: string[];
  can?: number[]; picked?: number | null; onGate?: (i: number) => void;
  /** 벌레가 빠지는 중인 귀퉁이 */
  falling?: number | null; walking?: boolean; children?: ReactNode; label?: string;
}) {
  // 한 칸보다 멀리 옮겨지면(함정에서 가운데로 다시 놓일 때) 미끄러지지 않고 바로
  const prev = useRef(bug);
  const jump = !!bug && !!prev.current && Math.abs(prev.current.x - bug.x) + Math.abs(prev.current.y - bug.y) > 1;
  prev.current = bug;
  return <svg className="br-board" viewBox={`-4 -4 ${N * C + 8} ${N * C + 8}`} role="group" aria-label={label}>
    <rect className="br-floor" x={0} y={0} width={N * C} height={N * C} rx={2} />
    {Array.from({ length: N * N }, (_, i) => {
      const x = i % N;
      const y = Math.floor(i / N);
      return <rect key={i} className={`br-cell ${(x + y) % 2 ? 'odd' : ''}`} x={at(x) + 0.35} y={at(y) + 0.35} width={C - 0.7} height={C - 0.7} rx={1.2} />;
    })}
    {CORNERS.map(([x, y], k) => {
      const owner = owners[k];
      if (owner < 0) return <g key={k} className="br-closed" aria-label="막힌 귀퉁이">
        <rect x={at(x) + 0.6} y={at(y) + 0.6} width={C - 1.2} height={C - 1.2} rx={1.6} />
        <path d={`M${at(x) + 3} ${at(y) + 3} L${at(x) + 7} ${at(y) + 7} M${at(x) + 7} ${at(y) + 3} L${at(x) + 3} ${at(y) + 7}`} />
      </g>;
      return <g key={k} className={`br-trap ${falling === k ? 'falling' : ''}`} data-corner={k} data-owner={owner} style={{ ['--seat' as string]: seatColor(owner) } as CSSProperties}
        aria-label={`${names?.[owner] ?? `${owner + 1}번`} 님 함정${tokens ? `, 토큰 ${tokens[owner]}개` : ''}`}>
        <rect className="br-trap-rim" x={at(x) + 0.4} y={at(y) + 0.4} width={C - 0.8} height={C - 0.8} rx={2} />
        <circle className="br-trap-hole" cx={mid(x)} cy={mid(y)} r={3.4} />
        {tokens && <text className="br-trap-count" x={mid(x)} y={mid(y) + 1.4} textAnchor="middle">{tokens[owner]}</text>}
      </g>;
    })}
    <rect className="br-rim" x={0} y={0} width={N * C} height={N * C} rx={2} />
    {gates.map((g, i) => <GateShape key={i} g={g} angle={angles?.[i] ?? g.rot * 90}
      state={picked === i ? 'picked' : can.includes(i) ? 'can' : 'idle'}
      onPick={onGate && can.includes(i) ? () => onGate(i) : undefined}
      label={`${MARK_NAMES[g.mark]} 문`} />)}
    {bug && <g className={`br-bug ${falling !== null ? 'falling' : ''} ${walking ? 'walking' : ''}`} data-x={bug.x} data-y={bug.y}
      style={{ transform: `translate(${mid(bug.x)}px, ${mid(bug.y)}px)`, transitionDuration: jump ? '0ms' : stepMs ? `${stepMs}ms` : undefined } as CSSProperties} aria-label="벌레">
      <g className="br-bug-turn" style={{ transform: `rotate(${bugAngle ?? bug.d * 90}deg)` } as CSSProperties}>
        <g className="br-bug-wob"><BugIcon /></g>
      </g>
    </g>}
    {children}
  </svg>;
}

/** 벌레가 도는 각도: 늘 가까운 쪽으로 (왼쪽 → 위 가 270° 거꾸로 돌지 않게) */
export function useBugAngle(d: number): number {
  const ref = useRef(d * 90);
  const now = ((ref.current % 360) + 360) % 360;
  let delta = d * 90 - now;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  ref.current += delta;
  return ref.current;
}

/** 문이 돌아가는 움직임: 바뀐 문만 dir 쪽으로 90° 더 돌리고, 섞일 때는 가까운 각도로 (3 → 0 이 거꾸로 270° 돌지 않게) */
export function useAngles(gates: Gate[], turned: { gate: number; dir: 1 | -1; n: number } | null): number[] {
  const ref = useRef<{ angles: number[]; n: number | null }>({ angles: gates.map((g) => g.rot * 90), n: turned?.n ?? null });
  const cur = ref.current;
  const out = gates.map((g, i) => {
    const prev = cur.angles[i] ?? g.rot * 90;
    const want = ((g.rot * 90) % 360 + 360) % 360;
    const now = ((prev % 360) + 360) % 360;
    if (now === want) return prev;
    if (turned && turned.n !== cur.n && turned.gate === i) return prev + turned.dir * 90;
    let delta = want - now;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    return prev + delta;
  });
  ref.current = { angles: out, n: turned?.n ?? cur.n };
  return out;
}
