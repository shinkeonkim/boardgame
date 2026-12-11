import { Clip, type GuideDef } from '@bg/web/guide-kit';

export const guide: GuideDef = {
  icon: <span aria-hidden>⬡</span>,
  subtitle: '헥스 · 두 변 잇기',
  sections: [
    { id: 'goal', title: '두 변 잇기', content: <><p>빈 칸에 돌을 하나씩 놓아요. 주황은 위아래, 파랑은 좌우를 먼저 이으면 이겨요. 옆 변이 닿는 내 돌끼리 이어져요.</p><Clip src="guide/play.mp4" caption="내 색 가장자리를 이어요" /></> },
    { id: 'swap', title: '진영 바꾸기', content: <p>첫 돌을 본 뒤 두 번째 사람은 빈 칸에 돌을 놓거나 진영을 바꿀 수 있어요. 진영을 바꾸면 첫 돌은 그대로 있고, 처음 둔 사람이 파랑으로 놓아요.</p> },
  ],
};
