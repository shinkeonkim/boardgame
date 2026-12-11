import { Clip, type GuideDef } from '@bg/web/guide-kit';

export const guide: GuideDef = {
  icon: <span aria-hidden>▦</span>,
  subtitle: '점과 상자 · 네 변을 채워요',
  sections: [
    { id: 'turn', title: '선 긋기', content: <><p>내 차례에 비어 있는 가로선이나 세로선을 하나 눌러요. 그 선으로 상자를 완성하면 상자를 얻고 한 번 더 그어요.</p><Clip src="guide/play.mp4" caption="선을 그어 상자를 닫아요" /></> },
    { id: 'end', title: '판의 끝', content: <p>모든 선을 그으면 판이 끝나요. 상자를 더 많이 얻은 사람이 이겨요. 여러 판을 하면 상자 수를 합쳐요.</p> },
  ],
};
