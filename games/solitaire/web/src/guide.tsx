import { CardBack, PlayingCard } from '@bg/ui';
import { Clip, type GuideDef } from '@bg/web/guide-kit';
import { meta } from '../../meta';

const C = ({ s, r }: { s: number; r: number }) => <PlayingCard card={{ id: `${s}-${r}`, suit: s, rank: r }} size="md" />;

export const guide: GuideDef = {
  icon: <svg viewBox="0 0 64 64" width="28" height="28" aria-hidden dangerouslySetInnerHTML={{ __html: meta.icon }} />,
  subtitle: '솔리테어 · 혼자 또는 같은 패로 겨루는 카드 게임',
  summary: [
    '52장을 무늬별로 A부터 K까지 기초 더미 네 곳에 모두 쌓으면 이겨요.',
    '일곱 줄에는 색이 다르고 하나 작은 카드를 이어 놓아요. 빈 줄에는 K만 놓아요.',
    '줄을 옮겨 뒤집힌 카드를 드러내고, 막히면 왼쪽 위 더미를 눌러 새 카드를 넘겨요.',
    '여럿이면 모두 같은 패로 동시에 해요. 먼저 다 올린 사람이 이기고, 아니면 많이 올린 순서예요.',
  ],
  sections: [
    {
      id: 'goal',
      title: '목표',
      content: (
        <>
          <p>오른쪽 위 <b>기초 더미 네 곳</b>에 무늬마다 A, 2, 3 … K 순서로 카드를 쌓아요. 52장을 모두 올리면 이겨요.</p>
          <div className="g-row sl-guide-row" aria-label="하트 기초 더미에 A, 2, 3을 쌓은 예">
            <C s={1} r={1} /> <span aria-hidden>→</span> <C s={1} r={2} /> <span aria-hidden>→</span> <C s={1} r={3} />
          </div>
        </>
      ),
    },
    {
      id: 'setup',
      title: '준비',
      content: (
        <ul>
          <li>일곱 줄에 왼쪽부터 1장, 2장 … 7장을 놓아요. 줄마다 맨 위 한 장만 앞면이에요.</li>
          <li>남은 24장은 왼쪽 위 <b>더미</b>에 뒤집어 둬요.</li>
          <li>여럿이 하면 모두 <b>똑같은 순서로 섞은 카드</b>를 받아요. 다른 사람의 판은 보이지 않고, 올린 장수만 보여요.</li>
        </ul>
      ),
    },
    {
      id: 'tableau',
      title: '줄에 이어 놓기',
      content: (
        <>
          <p>줄 맨 위 카드에는 <b>색이 다르고 숫자가 하나 작은</b> 카드를 이어 놓아요. 예: 검은 8 위에는 빨간 7.</p>
          <div className="g-row sl-guide-row" aria-label="스페이드 8 위에 하트 7, 그 위에 클로버 6">
            <C s={0} r={8} /> <C s={1} r={7} /> <C s={3} r={6} />
          </div>
          <ul>
            <li>앞면 카드는 그 위에 얹힌 카드와 함께 <b>통째로</b> 옮길 수 있어요.</li>
            <li>카드를 옮겨 아래의 뒤집힌 카드가 드러나면 저절로 앞면이 돼요.</li>
            <li>줄이 비면 <b>K</b>(또는 K로 시작하는 묶음)만 놓을 수 있어요.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'stock',
      title: '더미 넘기기',
      content: (
        <>
          <ol className="g-steps">
            <li>놓을 곳이 없으면 왼쪽 위 더미를 눌러 카드를 넘겨요. 넘긴 카드는 옆에 앞면으로 쌓여요.</li>
            <li>넘긴 카드 중 <b>맨 위 한 장</b>만 줄이나 기초 더미로 옮길 수 있어요.</li>
            <li>더미가 다 떨어지면 ↻ 를 눌러 넘긴 카드를 다시 더미로 돌려요.</li>
          </ol>
          <div className="g-row sl-guide-row" aria-label="뒤집힌 더미와 넘긴 카드">
            <CardBack size="md" /> <span aria-hidden>→</span> <C s={2} r={5} />
          </div>
          <Clip src="guide/play.mp4" caption="줄을 옮겨 뒤집힌 카드를 드러내고, 더미를 넘겨 새 카드를 꺼내요" />
        </>
      ),
    },
    {
      id: 'end',
      title: '끝내기와 순위',
      content: (
        <ul>
          <li>52장을 모두 올리면 바로 판이 끝나요. 여럿이면 <b>가장 먼저 다 올린 사람</b>이 이겨요.</li>
          <li>더 놓을 곳이 없으면 「끝내기」를 눌러요. 모두 끝내면 <b>기초 더미에 올린 장수</b>가 많은 순서로 순위를 정해요.</li>
          <li>여러 판을 하면 판마다 올린 장수를 더해요.</li>
        </ul>
      ),
    },
    {
      id: 'controls',
      title: '화면 사용법',
      content: (
        <ul>
          <li>카드를 <b>한 번 누르면</b> 갈 수 있는 곳으로 바로 옮겨요 — 기초 더미가 먼저, 그다음 카드가 있는 줄, 마지막으로 빈 줄이에요.</li>
          <li>다른 곳에 두고 싶으면 <b>끌어다 놓아요</b>. 끄는 동안 놓을 수 있는 곳이 빛나고, 카드가 반쯤 걸치기만 해도 들어가요.</li>
          <li>「올릴 수 있는 카드 올리기」는 지금 기초 더미로 갈 수 있는 카드를 한 번에 올려요. 뒤집힌 카드와 더미가 모두 없어지면 「남은 카드 모두 올리기」로 끝까지 올릴 수 있어요.</li>
        </ul>
      ),
    },
    {
      id: 'settings',
      title: '방장이 바꿀 수 있는 것',
      content: (
        <ul>
          <li><b>넘기는 장수</b>: 한 장씩(기본)이 쉽고, 세 장씩은 맨 위 카드만 쓸 수 있어 어려워요.</li>
          <li><b>더미 다시 넘기기</b>: 몇 번이든(기본), 또는 0~3번으로 정할 수 있어요.</li>
          <li><b>판 수</b>: 1~5판이에요.</li>
        </ul>
      ),
    },
    {
      id: 'tip',
      title: '처음이라면',
      content: <p>뒤집힌 카드가 많은 줄부터 풀어 보세요. 빈 줄은 K를 옮길 수 있을 때 만드는 게 좋아요. 기초 더미에 너무 빨리 올리면 줄에 이어 놓을 받침이 모자랄 수 있어요.</p>,
    },
  ],
};
