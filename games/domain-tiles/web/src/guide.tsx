import { type GuideDef } from '@bg/web/guide-kit';
import { DominoView, Logo } from './theme';

export const guide: GuideDef = {
  subtitle: '영지 도미노 · 땅을 이어 왕국 짓기',
  icon: <Logo size={28} />,
  summary: [
    '땅 도미노로 내 왕국을 지어 점수를 가장 많이 내면 이겨요.',
    '내 차례에는 ① 지난번에 고른 도미노를 왕국에 놓고 ② 다음 줄에서 새 도미노 하나를 골라요.',
    '도미노는 성이나 같은 땅에 한 칸 이상 닿게 놓아요. 왕국은 5×5를 넘을 수 없어요.',
    '점수 = 같은 땅으로 이어진 구역마다 칸 수 × 왕관 수. 왕관이 없는 구역은 0점이에요.',
  ],
  sections: [
    {
      id: 'goal',
      title: '목표',
      content: (
        <>
          <p>
            땅 도미노로 내 왕국을 지어요. 끝나면 <b>같은 땅으로 이어진 구역마다 칸 수 × 왕관 수</b>가 점수예요. 왕관이 없는 구역은 아무리 커도 0점!
          </p>
          <div className="g-row center">
            <DominoView d={{ id: 12, a: { t: 'water', crowns: 1 }, b: { t: 'water', crowns: 0 } }} size={30} />
            <DominoView d={{ id: 44, a: { t: 'wheat', crowns: 0 }, b: { t: 'mine', crowns: 2 } }} size={30} />
          </div>
        </>
      ),
    },
    {
      id: 'turn',
      title: '차례',
      content: (
        <ol className="g-steps">
          <li>지금 줄에서 내가 고른 도미노를 왕국에 놓아요.</li>
          <li>그다음 다음 줄에서 도미노 하나를 골라요. 번호가 작을수록 다음에 먼저 둬요 (대신 왕관이 적어요).</li>
          <li>지금 줄의 도미노를 위에서부터 차례로 — 줄이 끝나면 다음 줄이 지금 줄이 돼요.</li>
        </ol>
      ),
    },
    {
      id: 'place',
      title: '놓는 법',
      content: (
        <ul className="g-list">
          <li>한 칸 이상이 성이나 같은 땅에 닿아야 해요 (성은 어떤 땅과도 닿을 수 있어요).</li>
          <li>왕국은 5×5 를 넘을 수 없어요. 놓을 곳이 없으면 버려요.</li>
          <li>화면: 먼저 놓을 칸을 누르고 → 이어 놓을 옆 칸을 눌러요. 「반대로」를 누르면 뒤 칸부터 놓아요.</li>
        </ul>
      ),
    },
    {
      id: 'score',
      title: '점수 계산 예시',
      content: (
        <>
          <ul className="g-list">
            <li>이어진 숲 5칸에 왕관이 2개 → 5 × 2 = <b>10점</b></li>
            <li>이어진 바다 3칸에 왕관이 1개 → 3 × 1 = <b>3점</b></li>
            <li>밀밭 6칸에 왕관 0개 → <b>0점</b></li>
          </ul>
          <p className="muted small">그래서 넓은 땅 하나에 왕관 한두 개를 붙이는 게 가장 효과가 커요. 같은 땅이라도 떨어져 있으면 다른 구역이에요.</p>
        </>
      ),
    },
    {
      id: 'end',
      title: '게임 끝',
      content: (
        <ul className="g-list">
          <li>도미노 줄이 모두 떨어지고 마지막 줄을 다 놓으면 끝나요.</li>
          <li>2명은 한 사람이 도미노를 두 개씩 골라요 (7×7 큰 왕국은 도미노 48장을 모두 써요).</li>
          <li>방장이 켜면: 성이 왕국 한가운데면 +10, 버린 도미노 없이 왕국을 꽉 채우면 +5.</li>
        </ul>
      ),
    },
  ],
};
