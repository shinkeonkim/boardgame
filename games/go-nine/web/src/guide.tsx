import type { GuideDef } from '@bg/web/guide-kit';

export const guide: GuideDef = {
  icon: <span aria-hidden>●</span>, subtitle: '9×9 바둑 · 면적 계가',
  sections: [
    { id: 'capture', title: '돌 놓기와 잡기', content: <p>흑부터 번갈아 빈 교차점에 돌을 놓아요. 가로·세로로 이어진 상대 돌의 빈 이웃 칸을 모두 막으면 잡아요. 상대 돌을 잡은 뒤에도 내 돌에 빈 이웃 칸이 없으면 놓을 수 없어요.</p> },
    { id: 'repeat', title: '반복 금지', content: <p>앞서 나왔던 판 전체 배치가 되는 수는 둘 수 없어요. 넘기기는 가능해요.</p> },
    { id: 'score', title: '계가와 덤', content: <p>두 사람이 연달아 넘기면 계가해요. 죽은 돌 무리를 표시하고 두 사람이 확인해요. 의견이 다르면 계속 두기를 선택하세요. 살아 있는 돌과 한 색으로 둘러싸인 빈 곳을 세고, 백에 7.5점을 더해요.</p> },
  ],
};
