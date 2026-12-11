import { Clip, type GuideDef } from '@bg/web/guide-kit';

export const guide: GuideDef = {
  icon: <span aria-hidden>▣</span>, subtitle: '사라진 기록 · 창고 상자 추리',
  sections: [
    { id: 'case', title: '기록이 든 상자', content: <><p>여덟 상자의 보관 층, 봉인 모양, 입고 시간을 비교해 전시 기록이 든 상자 하나를 찾아요.</p><Clip src="guide/play.mp4" caption="단서를 공개하고 상자를 지목해요" /></> },
    { id: 'publish', title: '단서 공개', content: <p>차례가 되면 두 단서 중 하나를 공개해요. 원본은 담당별로 중요한 조건을 알려 주고, 요약은 상자를 하나 제외해요. 원본은 방 전체에서 세 번만 공개할 수 있어요.</p> },
    { id: 'vote', title: '상자 지목', content: <p>공개가 끝나면 한 사람씩 상자를 지목해요. 다른 사람의 선택은 진행 중에는 볼 수 없어요. 끝나면 정답과 득표가 공개되고, 과반이 정답이면 팀이 성공해요.</p> },
  ],
};
