import { Clip, type GuideDef } from '@bg/web/guide-kit';

export const guide: GuideDef = {
  icon: <span aria-hidden>♦</span>, subtitle: '오 헬! · 가져갈 묶음 수를 맞혀요',
  sections: [
    { id: 'bid', title: '가져갈 묶음 수 예측', content: <><p>딜러 왼쪽부터 가져갈 묶음 수를 0부터 손패 장수 사이에서 정해요. 마지막 차례인 딜러는 예측 합을 손패 장수와 같게 만들 수 없어요.</p><Clip src="guide/play.mp4" caption="몇 번 이길지 약속하고 카드를 내요" /></> },
    { id: 'play', title: '묶음 가져가기', content: <p>공개 카드가 으뜸 무늬를 정해요. 첫 카드의 무늬가 손에 있으면 따라 내요. 가장 높은 으뜸패, 또는 으뜸패가 없으면 첫 무늬의 가장 높은 카드가 이겨요. A가 가장 높고 이긴 사람이 다음 묶음을 시작해요.</p> },
    { id: 'score', title: '라운드 채점', content: <p>예측을 정확히 맞히면 10점에 얻은 묶음 수를 더해요. 틀리면 0점이에요. 손패는 1장부터 설정한 최대 장수까지 늘었다가 1장까지 줄어요. 최종 누적 최고점이 우승해요.</p> },
  ],
};
