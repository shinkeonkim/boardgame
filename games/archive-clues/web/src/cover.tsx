/** 표지: 선반 위 봉인된 상자들과 게시판에 꽂힌 단서 쪽지 */
export function Cover() {
  const boxes = [['A', 'square'], ['B', 'round'], ['C', 'square'], ['D', 'round']] as const;
  return <div className="ac-cover">
    <section className="ac-shelf wood-board dark">
      <div className="ac-boxes">
        {boxes.map(([name, seal]) => <div key={name} className="ac-box" aria-pressed={name === 'B'}>
          <span className="ac-lid"><i className="ac-seal" data-seal={seal} /></span>
          <b>{name} 상자</b>
        </div>)}
      </div>
    </section>
    <ol className="ac-pins ac-cover-note"><li><small>원본 단서</small><span>기록 상자는 원형 봉인이에요.</span></li></ol>
  </div>;
}
