import { Seeds } from './Game';

/** 표지: 파낸 나무 판에 유리구슬 씨앗 */
export function Cover() {
  const far = [4, 0, 6, 5, 2, 7];
  const near = [3, 5, 0, 8, 4, 6];
  const pit = (n: number, i: number) => <div key={i} className="kl-pit" data-count={n}><Seeds count={n} /></div>;
  return <div className="kl-cover">
    <section className="kl-board wood-board dark">
      <div className="kl-store" data-side="far"><Seeds count={11} wide /></div>
      <div className="kl-row far">{far.map(pit)}</div>
      <div className="kl-row near">{near.map(pit)}</div>
      <div className="kl-store" data-side="near"><Seeds count={16} wide /></div>
    </section>
  </div>;
}
