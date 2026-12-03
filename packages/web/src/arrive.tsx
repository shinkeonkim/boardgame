/**
 * 「날아가서 도착한 뒤에」 숫자가 바뀌게.
 *
 * 금화·칩이 날아가는 움직임(flyClone)은 상태가 도착한 뒤 0.5초쯤 걸린다. 숫자를 바로 바꾸면 받는 쪽 숫자가 먼저 늘고
 * 그 뒤에 금화가 날아와 순서가 거꾸로 보인다. 그래서 늘어나는 값은 도착 시간만큼 늦게 보이고,
 * 줄어드는 값(내주는 쪽 — 먼저 떠나 보냄)은 바로 보인다.
 *
 *   const shown = useArrival(g.coins[s], 640)
 *   <Arrive value={g.pot} ms={560}>{(v) => <b>팟 {v}</b>}</Arrive>   (목록 안처럼 훅을 못 쓸 때)
 */
import { ReactNode, useEffect, useState } from 'react';

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useArrival(value: number, ms: number): number {
  const [shown, setShown] = useState(value);
  // 줄어들면 바로 (렌더 중에 맞춤)
  if (value < shown) setShown(value);
  useEffect(() => {
    if (value <= shown) return;
    if (reduced() || ms <= 0) {
      setShown(value);
      return;
    }
    const t = window.setTimeout(() => setShown(value), ms);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return Math.min(value, shown);
}

export function Arrive({ value, ms, children }: { value: number; ms: number; children: (v: number) => ReactNode }) {
  return <>{children(useArrival(value, ms))}</>;
}
