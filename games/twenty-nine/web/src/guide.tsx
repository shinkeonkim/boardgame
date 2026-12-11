import { Clip, type GuideDef } from '@bg/web/guide-kit';

export const guide: GuideDef = {
  icon: <span aria-hidden>♦</span>, subtitle: '스물아홉 · 2대2 입찰 카드 게임',
  sections: [
    { id: 'bid', title: '입찰과 으뜸패', content: <><p>먼저 네 장을 받고 15~29점을 불러요. 이긴 사람이 으뜸패를 비공개로 고르면 네 장을 더 받아요.</p><Clip src="guide/play.mp4" caption="부르기 · 으뜸패 고르기 · 카드 내기" /></> },
    { id: 'play', title: '카드 내기', content: <p>먼저 나온 무늬가 있으면 같은 무늬를 내요. 같은 무늬가 없는 첫 사람은 으뜸패를 공개해요. 공개 뒤에는 으뜸패가 다른 무늬보다 강해요.</p> },
    { id: 'score', title: '점수', content: <p>같은 무늬는 J, 9, A, 10, K, Q, 8, 7 순으로 강해요. J는 3점, 9는 2점, A와 10은 1점이에요. 마지막 묶음은 1점을 더 받아요. 낙찰 팀은 입찰 점수를 채우면 경기 점수 1점을 얻고, 못 채우면 1점을 잃어요.</p> },
  ],
};
