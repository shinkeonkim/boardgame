import { Clip, type GuideDef } from '@bg/web/guide-kit';

export const guide: GuideDef = {
  icon: <span aria-hidden>▣</span>, subtitle: '나인 멘스 모리스 · 세 돌을 이어 포획',
  sections: [
    { id: 'place', title: '놓기와 옮기기', content: <><p>돌 아홉 개를 번갈아 놓아요. 모두 놓으면 선으로 바로 이어진 빈 교차점으로 돌 하나를 옮겨요. 세 돌만 남으면 어디로든 옮길 수 있어요.</p><Clip src="guide/play.mp4" caption="돌을 놓고 옮기며 한 줄 세 개를 만들어요" /></> },
    { id: 'capture', title: '상대 돌 가져오기', content: <p>가로나 세로로 세 돌을 이으면 상대 돌 하나를 가져와요. 상대 돌이 전부 줄을 이루고 있을 때만 그 줄에서 가져올 수 있어요.</p> },
    { id: 'finish', title: '승리와 무승부', content: <p>배치가 끝나고 돌이 두 개 이하이거나 둘 수 없으면 져요. 이동 단계에서 같은 차례와 배치가 세 번 나오거나 포획 없이 100수를 두면 비겨요.</p> },
  ],
};
