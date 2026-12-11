import { Clip, type GuideDef } from '@bg/web/guide-kit';
export const guide: GuideDef = {
  icon: <span aria-hidden>♠</span>, subtitle: '휘스트 · 맞은편과 한 팀',
  sections: [
    { id: 'trump', title: '으뜸패', content: <><p>딜러가 받는 마지막 카드의 무늬가 가장 강해요. 딜러가 처음 카드를 내기 전까지 그 카드를 모두 볼 수 있어요.</p><Clip src="guide/play.mp4" caption="봇 넷이 한 판을 두는 모습" /></> },
    { id: 'play', title: '카드 내기', content: <p>먼저 나온 무늬가 있으면 같은 무늬를 내요. 으뜸패가 있으면 가장 높은 으뜸패가, 없으면 첫 무늬 중 가장 높은 카드가 이겨요. 이긴 사람이 새 묶음을 시작해요.</p> },
    { id: 'score', title: '팀 점수', content: <p>13묶음이 끝나면 여섯 묶음을 넘긴 팀만 초과한 수만큼 점수를 받아요. 먼저 목표 점수에 닿은 팀이 이겨요.</p> },
  ],
};
