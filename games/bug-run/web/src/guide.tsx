import { Clip, type GuideDef } from '@bg/web/guide-kit';
import { LAYOUT, MARK_GLYPH, MARK_NAMES, MARKS, crawl, rotated, type Gate } from '@bg/bug-run-engine';
import { Board, BugIcon } from './Board';

/** 예시 판: 같은 판에서 문 하나(왼쪽 위 귀퉁이 문)를 돌리기 전후로 벌레 길이 어떻게 바뀌는지 (엔진으로 계산) */
const ROTS = [1, 0, 2, 3, 1, 0, 1, 0, 1, 0, 1, 0, 2, 3, 1, 0];
const GATES: Gate[] = LAYOUT.map((g, i) => ({ ...g, rot: ROTS[i] }));
const OWNERS = [0, -1, 1, -1];
const BUG = { x: 3, y: 2, d: 2 as const, pref: 1 as const };
const TURN = LAYOUT.findIndex((g) => g.x === 1 && g.y === 1);
const before = crawl(GATES, OWNERS, BUG, 10);
const afterGates = rotated(GATES, TURN, -1);
const after = crawl(afterGates, OWNERS, BUG, 10);
const where = (c: typeof before) => (c.corner === 0 ? '왼쪽 위 함정' : c.corner === 2 ? '오른쪽 아래 함정' : `(${c.bug.x + 1}, ${c.bug.y + 1}) 칸`);

export const guide: GuideDef = {
  icon: <svg viewBox="-12 -12 24 24" width="28" height="28" aria-hidden><BugIcon size={16} /></svg>,
  subtitle: '벌레 몰이 · 문을 돌려 벌레를 내 함정으로',
  summary: [
    '판을 기어 다니는 벌레를 내 함정(내 귀퉁이)에 빠뜨려 토큰 5개를 먼저 모으면 이겨요.',
    '내 차례에는 주사위를 굴리고, 나온 무늬의 문 하나를 시계 방향이나 반시계 방향으로 90° 돌려요.',
    '문을 돌리면 벌레가 10칸 기어가요. 앞이 막히면 옆으로 꺾고, 갈 길은 판에 점선으로 미리 보여요.',
    '누가 돌렸든 벌레가 빠진 함정의 주인이 토큰을 받아요. 그러면 문을 섞고 벌레를 가운데에 다시 놓아요.',
    '토큰 5개를 먼저 모으면 판이 끝나요. 한 사람당 30차례가 지나면 토큰이 많은 사람이 이겨요.',
  ],
  sections: [
    {
      id: 'goal',
      title: '목표',
      content: <>
        <p>판 네 귀퉁이가 <b>함정</b>이에요. 각자 하나씩 맡고, 벌레가 <b>내 함정</b>에 빠질 때마다 토큰을 하나 받아요. 토큰 5개를 먼저 모으면 이겨요.</p>
        <p className="muted small">2명이면 마주 보는 귀퉁이를 맡고, 맡은 사람이 없는 귀퉁이는 막혀 있어요(✕).</p>
      </>,
    },
    {
      id: 'board',
      title: '판과 문',
      content: <>
        <p>칸 사이 꼭짓점에 <b>돌림문 16개</b>가 꽂혀 있어요. 문마다 무늬가 하나씩 있어요.</p>
        <ul>
          <li>{MARKS.map((m) => `${MARK_GLYPH[m]} ${MARK_NAMES[m]}`).join(' · ')} 무늬가 4개씩 있어요.</li>
          <li><b>귀퉁이 문</b>(ㄱ자)은 함정 입구 두 곳을 열고 닫아요. 가장자리 문(ㅡ자)과 가운데 문(ㅗ자)은 길을 바꿔요.</li>
          <li>주사위는 네 무늬와 ★(아무 문) 두 면이에요.</li>
        </ul>
      </>,
    },
    {
      id: 'turn',
      title: '내 차례',
      content: <>
        <ol className="g-steps">
          <li>「주사위 굴리기」를 눌러요.</li>
          <li>나온 무늬의 문이 빛나요. 하나를 누르면 그 문을 돌렸을 때 벌레가 갈 길이 점선으로 보여요.</li>
          <li>「↺ 반시계」「↻ 시계」로 방향을 바꿔 보고, 「돌리기」를 눌러요. 같은 문을 한 번 더 눌러도 돌아가요.</li>
          <li>벌레가 정해진 칸 수(기본 10칸)만큼 기어가요.</li>
        </ol>
        <Clip src="guide/play.mp4" caption="문을 골라 돌리면 벌레가 기어가요" />
      </>,
    },
    {
      id: 'crawl',
      title: '벌레가 기는 규칙',
      content: <>
        <ul>
          <li>앞이 열려 있으면 곧장 가요.</li>
          <li>앞이 막히면(벽·문 날개·막힌 귀퉁이) 옆으로 꺾어요. 오른쪽과 왼쪽을 <b>번갈아</b> 먼저 해 봐요.</li>
          <li>양옆도 막히면 돌아서고, 사방이 막히면 제자리에 있어요.</li>
          <li>열린 함정 칸에 들어가면 거기서 멈추고 빠져요.</li>
        </ul>
        <div className="br-guide-pair">
          <figure>
            <div className="br-guide-board wood-board"><Board gates={GATES} bug={BUG} owners={OWNERS} path={before.path} pathTone={before.corner === 0 ? 'mine' : 'strong'} label="돌리기 전" /></div>
            <figcaption>돌리기 전: 벌레가 {where(before)}으로 들어가요</figcaption>
          </figure>
          <figure>
            <div className="br-guide-board wood-board"><Board gates={afterGates} bug={BUG} owners={OWNERS} path={after.path} pathTone={after.corner === 0 ? 'mine' : 'strong'} picked={TURN} label="귀퉁이 문을 반시계 방향으로 돌린 뒤" /></div>
            <figcaption>왼쪽 위 귀퉁이 {MARK_GLYPH[LAYOUT[TURN].mark]} 문을 반시계 방향으로 돌리면 함정 입구가 막혀 {where(after)}에서 멈춰요</figcaption>
          </figure>
        </div>
      </>,
    },
    {
      id: 'trap',
      title: '함정에 빠지면',
      content: <ul>
        <li><b>누가 문을 돌렸든</b> 벌레가 빠진 함정의 주인이 토큰 1개를 받아요. 남의 함정으로 길을 열어 주지 않게 조심해요.</li>
        <li>문 방향을 새로 섞고, 벌레를 가운데에 새 방향으로 놓아요.</li>
        <li>토큰을 받은 사람부터 다시 시작해요.</li>
      </ul>,
    },
    {
      id: 'end',
      title: '판 끝 · 점수',
      content: <ul>
        <li>누군가 목표 토큰(기본 5개)을 모으면 판이 바로 끝나요.</li>
        <li>한 사람당 30차례가 지나도 끝나요. 그때는 토큰이 많은 사람이 이겨요.</li>
        <li>여러 판이면 판마다 받은 토큰을 더해요.</li>
      </ul>,
    },
    {
      id: 'host',
      title: '방장 설정',
      content: <ul>
        <li><b>벌레가 기는 칸 수</b>(4~14칸, 기본 10칸): 적으면 길을 읽기 쉽고, 많으면 빨리 끝나요.</li>
        <li><b>목표 토큰</b>(3~7개), <b>판 수</b>(1~5판), <b>차례 제한시간</b>(없음~60초).</li>
        <li>프리셋: 기본 · 빠른 게임(12칸·3개) · 천천히 수 읽기(7칸·4개).</li>
      </ul>,
    },
    {
      id: 'screen',
      title: '화면 사용법',
      content: <p>옅은 점선은 아무도 문을 안 돌릴 때 벌레가 갈 길이에요. 문을 고르면 점선이 진해지고, 내 함정으로 가면 내 색, 남의 함정으로 가면 빨간색으로 보여요. 함정 칸의 숫자는 그 사람의 토큰 수예요. 봇(쉬움·보통·어려움)과 함께 할 수 있어요.</p>,
    },
  ],
};
