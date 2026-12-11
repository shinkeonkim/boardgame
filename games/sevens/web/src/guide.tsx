import { Clip, type GuideDef } from '@bg/web/guide-kit';

export const guide: GuideDef = {
  icon: <span aria-hidden>7</span>,
  subtitle: '세븐스 · 7부터 이어 놓기',
  summary: [
    '손패를 가장 먼저 다 내려놓으면 이겨요.',
    '무늬마다 7을 먼저 놓아야 그 무늬 줄이 시작돼요.',
    '내 차례에는 줄 양 끝에 바로 이어지는 숫자 한 장을 놓아요 (7 옆에는 6이나 8).',
    '놓을 수 있는 카드가 있으면 꼭 놓아야 해요. 없을 때만 넘겨요.',
  ],
  sections: [
    {
      id: 'goal',
      title: '목표',
      content: <p>손패를 <b>가장 먼저 모두 내려놓은 사람</b>이 그 판을 이겨요. 여러 판을 하면 이긴 판 수를 합쳐요.</p>,
    },
    {
      id: 'setup',
      title: '준비',
      content: (
        <ul>
          <li>조커를 뺀 52장을 모두 나눠요. 4명이면 13장씩, 3명이면 18·17·17장이에요.</li>
          <li>딜러 왼쪽 사람부터 시계 방향으로 돌아가요. 여러 판이면 딜러가 바뀌어요.</li>
        </ul>
      ),
    },
    {
      id: 'turn',
      title: '내 차례',
      content: (
        <>
          <ol className="g-steps">
            <li>아직 줄이 없는 무늬는 <b>7</b>로만 시작할 수 있어요.</li>
            <li>줄이 있는 무늬는 양 끝에 바로 이어지는 숫자를 놓아요. 예: ♥5·6·7·8이 놓여 있으면 ♥4나 ♥9를 놓을 수 있어요.</li>
            <li>한 번에 한 장만 놓아요.</li>
          </ol>
          <Clip src="guide/play.mp4" caption="7에서 양옆으로 한 장씩 이어 놓아요" />
        </>
      ),
    },
    {
      id: 'ace',
      title: 'A는 어디에?',
      content: <p>A는 가장 큰 쪽, <b>K 다음</b>에 놓아요. 그래서 ♠A를 내려면 ♠8부터 K까지 먼저 이어져 있어야 해요.</p>,
    },
    {
      id: 'pass',
      title: '넘기기',
      content: <p>놓을 수 있는 카드가 한 장이라도 있으면 꼭 놓아야 해요. 놓을 카드가 하나도 없을 때만 「넘기기」를 눌러요.</p>,
    },
    {
      id: 'tip',
      title: '작은 요령',
      content: <p>내가 6이나 8을 쥐고 있으면 그 무늬 줄은 나를 거쳐야만 이어져요. 남들이 막히도록 일부러 늦게 내는 것도 방법이에요.</p>,
    },
  ],
};
