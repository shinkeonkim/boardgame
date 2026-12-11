import { Clip, type GuideDef } from '@bg/web/guide-kit';

export const guide: GuideDef = {
  icon: <span aria-hidden>●</span>, subtitle: '칼라 · 씨앗을 모으는 2인 게임',
  sections: [
    { id: 'sow', title: '씨앗 뿌리기', content: <><p>내 구멍 하나에서 씨앗을 모두 집어 반시계 방향으로 하나씩 놓아요. 내 저장고에는 놓고 상대 저장고는 건너뛰어요.</p><Clip src="guide/play.mp4" caption="씨앗을 한 개씩 뿌려요" /></> },
    { id: 'capture', title: '추가 차례와 포획', content: <p>마지막 씨앗이 내 저장고에 놓이면 한 번 더 둬요. 내 빈 구멍에 놓이고 맞은편에 씨앗이 있으면, 양쪽 씨앗을 내 저장고에 넣어요.</p> },
    { id: 'score', title: '경기 종료', content: <p>한쪽의 구멍이 모두 비면 끝나요. 남은 씨앗은 그쪽 저장고에 넣고, 저장고에 씨앗이 더 많은 사람이 이겨요.</p> },
  ],
};
