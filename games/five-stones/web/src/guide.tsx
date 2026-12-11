import { type GuideDef } from '@bg/web/guide-kit';
import { Logo, StoneView } from './theme';

export const guide: GuideDef = {
  subtitle: '오목 · 다섯을 먼저 잇기',
  icon: <Logo size={28} />,
  summary: [
    "가로·세로·대각선 어느 쪽이든 내 돌 다섯 개를 먼저 한 줄로 이으면 이겨요.",
    "흑이 먼저, 번갈아 빈 교차점에 돌 하나씩 놓아요. 놓은 돌은 움직이지 않아요.",
    "상대의 「열린 넷」(양 끝이 빈 네 개)은 막을 수 없으니, 「열린 셋」일 때 미리 막아요.",
    "판이 가득 차면 비겨요. 「돌 던지기」로 기권할 수 있어요.",
  ],
  sections: [
    {
      id: 'goal',
      title: '목표',
      content: (
        <>
          <p>
            흑과 백이 번갈아 빈 교차점에 돌을 하나씩 놓아요. 가로·세로·대각선 어느 쪽이든 <b>내 돌 다섯 개를 먼저 한 줄로</b> 이으면 이겨요.
          </p>
          <div className="g-row center">
            {[0, 0, 0, 0, 0].map((s, i) => (
              <StoneView key={i} stone={s as 0} size={30} />
            ))}
          </div>
        </>
      ),
    },
    {
      id: 'turn',
      title: '두는 법',
      content: (
        <ol className="g-steps">
          <li>흑이 먼저 둬요. 여러 판을 하면 판마다 흑백을 바꿔요.</li>
          <li>컴퓨터: 놓을 곳에 마우스를 올리면 흐린 돌이 보이고, 누르면 놓여요.</li>
          <li>폰: 한 번 누르면 미리 보이고, 같은 곳을 한 번 더 누르면 놓여요 (잘못 누르는 걸 막아요).</li>
          <li>방금 둔 돌에는 작은 점이 찍혀요.</li>
        </ol>
      ),
    },
    {
      id: 'end',
      title: '게임 끝',
      content: (
        <ul className="g-list">
          <li>다섯을 먼저 이은 사람이 그 판을 이겨요. 기본은 여섯 이상 이어도 이겨요 (방장이 「딱 다섯만 승리」를 켜면 여섯 이상은 무효).</li>
          <li>판이 가득 차도 아무도 못 이으면 비겨요.</li>
          <li>여러 판을 하면 흑백을 바꿔 가며 두고, 과반을 먼저 이긴 사람이 이겨요.</li>
        </ul>
      ),
    },
    {
      id: 'tips',
      title: '이기는 요령',
      content: (
        <ul className="g-list">
          <li>
            <b>열린 셋</b>(양쪽이 빈 세 개)은 곧 열린 넷이 돼요. 상대의 열린 셋은 바로 막아요.
          </li>
          <li>
            <b>열린 넷</b>은 양쪽 끝 중 하나만 막을 수 있어서 거의 이긴 거예요.
          </li>
          <li>한 수로 두 갈래(넷과 셋, 셋과 셋)를 동시에 만들면 상대가 다 막을 수 없어요.</li>
        </ul>
      ),
    },
    {
      id: 'custom',
      title: '바꿀 수 있는 규칙',
      content: (
        <ul className="g-list">
          <li>판 크기 13 · 15 · 19줄</li>
          <li>딱 다섯만 승리: 여섯 이상(장목)은 이긴 것으로 치지 않아요</li>
          <li>판 수 1~7판 (흑백 번갈아, 과반을 먼저 이기면 끝)</li>
        </ul>
      ),
    },
  ],
};
