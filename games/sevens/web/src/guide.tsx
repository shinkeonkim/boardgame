import { Clip, type GuideDef } from '@bg/web/guide-kit';
export const guide: GuideDef = {
  icon: <span aria-hidden>7</span>, subtitle: '세븐스 · 7부터 이어 놓기',
  sections: [
    { id: 'turn', title: '카드 놓기', content: <><p>무늬별로 7부터 놓아요. 그다음 같은 무늬의 줄 끝에 바로 이어지는 숫자를 놓아요. A는 K 다음이에요.</p><Clip src="guide/play.mp4" caption="7에서 양옆으로 이어 놓아요" /></> },
    { id: 'pass', title: '넘기기와 승리', content: <p>놓을 카드가 없을 때만 넘길 수 있어요. 손패를 먼저 비운 사람이 이겨요.</p> },
  ],
};
