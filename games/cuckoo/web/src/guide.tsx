import { Clip, type GuideDef } from '@bg/web/guide-kit';

export const guide: GuideDef = {
  icon: <span aria-hidden>K</span>, subtitle: '쿠쿠 · 낮은 카드를 피하는 생존 게임',
  sections: [
    { id: 'turn', title: '유지 또는 교환', content: <><p>카드를 한 장씩 받아요. 딜러 다음 사람부터 시계 방향으로 카드 한 장을 유지하거나 다음 생존자와 바꿔요. 마지막 차례인 딜러는 덱에서 바꿔요.</p><Clip src="guide/play.mp4" caption="바꾸거나 지키며 가장 낮은 카드를 피해요" /></> },
    { id: 'king', title: 'K가 교환을 막아요', content: <p>상대 카드가 K면 그 카드를 공개하고 교환을 막아요. 딜러가 덱에서 K를 뽑아도 기존 카드를 유지해요.</p> },
    { id: 'life', title: '생명과 우승', content: <p>A가 가장 낮고 K가 가장 높아요. 모두 선택하면 가장 낮은 사람들은 생명 하나를 잃어요. 마지막 생존자가 이겨요. 전원이 마지막 생명을 동시에 잃을 상황이면 남은 사람들이 공동 우승해요.</p> },
  ],
};
