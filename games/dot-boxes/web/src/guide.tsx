import { Clip, type GuideDef } from '@bg/web/guide-kit';

export const guide: GuideDef = {
  icon: <span aria-hidden>▦</span>,
  subtitle: '점과 상자 · 네 변을 채워요',
  summary: [
    '상자를 더 많이 차지하면 이겨요.',
    '내 차례에는 이웃한 두 점 사이에 선을 하나 그어요.',
    '상자의 네 번째 변을 그으면 그 상자를 가지고 한 번 더 그어요.',
    '선을 모두 그으면 끝나요.',
  ],
  sections: [
    { id: 'goal', title: '목표', content: <p>모든 선을 그었을 때 <b>상자를 더 많이 가진 사람</b>이 이겨요. 같으면 비겨요. 여러 판을 하면 상자 수를 합쳐요.</p> },
    { id: 'setup', title: '준비', content: <p>점이 바둑판처럼 찍혀 있어요. 기본은 상자 4×4개(16개)이고, 방장이 3×3으로 바꿀 수 있어요.</p> },
    {
      id: 'turn',
      title: '내 차례',
      content: (
        <>
          <ol className="g-steps">
            <li>비어 있는 가로선이나 세로선 하나를 눌러요.</li>
            <li>그 선으로 상자의 네 변이 모두 채워지면 그 상자가 내 색으로 칠해져요.</li>
            <li>상자를 얻었다면 <b>한 번 더</b> 그어요. 얻지 못했다면 차례가 넘어가요.</li>
          </ol>
          <Clip src="guide/play.mp4" caption="선을 그어 상자를 닫아요" />
        </>
      ),
    },
    { id: 'double', title: '한 번에 두 상자', content: <p>두 상자 사이의 선을 그어 양쪽을 동시에 닫으면 두 상자를 모두 가져가요. 그래도 더 긋는 건 한 번이에요.</p> },
    {
      id: 'tip',
      title: '작은 요령',
      content: <p>상자의 세 번째 변을 그으면 상대가 네 번째 변을 그어 가져가요. 세 번째 변은 되도록 남에게 미루고, 길게 이어진 상자 줄은 마지막까지 아껴 두세요.</p>,
    },
  ],
};
