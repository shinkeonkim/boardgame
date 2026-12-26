import { Clip, type GuideDef } from '@bg/web/guide-kit';
import { CLASSIC, LAYOUT, LIMITS, MARK_GLYPH, MARK_NAMES, MARKS, PRESETS, ROUND_SECONDS, SPEED_NAMES, rotated, type Gate } from '@bg/bug-run-engine';
import { Board, BugIcon } from './Board';

/** 예시 판: 왼쪽 위 귀퉁이 문(ㄱ자) 하나로 함정 입구가 열리고 닫히는 모습 */
const ROTS = [1, 0, 2, 3, 1, 0, 1, 0, 1, 0, 1, 0, 2, 3, 1, 0];
const OPEN: Gate[] = LAYOUT.map((g, i) => ({ ...g, rot: ROTS[i] }));
const CORNER_GATE = LAYOUT.findIndex((g) => g.x === 1 && g.y === 1);
const SHUT = rotated(OPEN, CORNER_GATE, -1);
const OWNERS = [0, -1, 1, -1];
const BUG = { x: 2, y: 0, d: 3 as const };

export const guide: GuideDef = {
  icon: <svg viewBox="-12 -12 24 24" width="28" height="28" aria-hidden><BugIcon size={16} /></svg>,
  subtitle: '벌레 몰이 · 문을 돌려 벌레를 내 함정으로',
  summary: [
    '벌레가 판 위를 쉬지 않고 마구 돌아다녀요. 내 함정(내 귀퉁이)에 빠뜨려 토큰 3개를 먼저 모으면 이겨요.',
    '내 차례에는 주사위를 굴리고, 나온 무늬의 빛나는 문 하나를 눌러 90° 돌려요. 누르면 바로 돌아가요.',
    '벌레는 차례를 기다려 주지 않아요. 갈림길에서 어디로 꺾을지 모르니, 움직임을 보고 재빨리 길을 막고 열어요.',
    '누가 돌렸든 벌레가 빠진 함정의 주인이 토큰을 받아요. 벌레는 잠시 뒤 가운데에서 다시 나와요.',
    `토큰을 먼저 다 모으면 판이 끝나요. ${ROUND_SECONDS / 60}분이 지나면 토큰이 많은 사람이 이겨요.`,
  ],
  sections: [
    {
      id: 'goal',
      title: '목표',
      content: <>
        <p>판 네 귀퉁이가 <b>함정</b>이에요. 각자 하나씩 맡고, 벌레가 <b>내 함정</b>에 빠질 때마다 토큰을 하나 받아요. 토큰 {CLASSIC.target}개를 먼저 모으면 이겨요.</p>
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
          <li>나온 무늬의 문이 빛나요(★이면 아무 문이나).</li>
          <li>아래 「↺ 반시계」「↻ 시계」로 돌릴 방향을 골라 두고, 빛나는 문을 누르면 바로 90° 돌아가요.</li>
          <li>그러면 다음 사람 차례예요. 그동안에도 벌레는 계속 돌아다녀요.</li>
        </ol>
        <Clip src="guide/play.mp4" caption="벌레가 돌아다니는 동안 문을 돌려 길을 바꿔요" />
      </>,
    },
    {
      id: 'crawl',
      title: '벌레는 어디로 갈까',
      content: <>
        <ul>
          <li>벌레는 쉬지 않고 한 칸씩 기어가요. 가끔 멈칫하기도 해요.</li>
          <li>앞이 열려 있으면 대개 곧장 가지만, <b>갈림길에서는 아무 쪽으로나</b> 꺾어요. 그래서 어디로 갈지 아무도 몰라요.</li>
          <li>앞이 막히면(벽·문 날개·막힌 귀퉁이) 열린 옆으로, 옆도 막히면 돌아서요.</li>
          <li>열린 함정 칸에 들어가면 쏙 빠져요.</li>
        </ul>
        <div className="br-guide-pair">
          <figure>
            <div className="br-guide-board wood-board"><Board gates={OPEN} bug={BUG} owners={OWNERS} label="함정 입구가 열려 있을 때" /></div>
            <figcaption>귀퉁이 문이 비켜 있으면 함정 입구가 열려 있어요. 벌레가 왼쪽으로 가면 빠져요</figcaption>
          </figure>
          <figure>
            <div className="br-guide-board wood-board"><Board gates={SHUT} bug={BUG} owners={OWNERS} picked={CORNER_GATE} label="귀퉁이 문을 돌려 입구를 막았을 때" /></div>
            <figcaption>{MARK_GLYPH[LAYOUT[CORNER_GATE].mark]} 귀퉁이 문을 반시계 방향으로 돌리면 입구가 막혀요. 남의 함정이면 막고, 내 함정이면 열어 두세요</figcaption>
          </figure>
        </div>
      </>,
    },
    {
      id: 'trap',
      title: '함정에 빠지면',
      content: <ul>
        <li><b>누가 문을 돌렸든</b> 벌레가 빠진 함정의 주인이 토큰 1개를 받아요. 남의 함정 입구는 열어 두지 않게 조심해요.</li>
        <li>벌레는 잠시 뒤 가운데 네 칸 중 한 곳에서 아무 방향으로 다시 나와요. 문은 그대로예요.</li>
        <li>차례는 그대로 이어져요.</li>
      </ul>,
    },
    {
      id: 'end',
      title: '판 끝 · 점수',
      content: <ul>
        <li>누군가 목표 토큰(기본 {CLASSIC.target}개)을 모으면 판이 바로 끝나요.</li>
        <li>한 판이 {ROUND_SECONDS / 60}분을 넘으면 끝나요. 그때는 토큰이 많은 사람이 이겨요.</li>
        <li>여러 판이면 판마다 받은 토큰을 더해요.</li>
      </ul>,
    },
    {
      id: 'host',
      title: '방장 설정',
      content: <ul>
        <li><b>벌레 빠르기</b>({SPEED_NAMES.slice(1).join(' · ')}, 기본 {SPEED_NAMES[CLASSIC.speed]}): 빠를수록 손이 바빠요.</li>
        <li><b>목표 토큰</b>({LIMITS.target[0]}~{LIMITS.target[1]}개), <b>판 수</b>(1~5판), <b>차례 제한시간</b>(없음~60초, 기본 {CLASSIC.turnTimerSec}초 — 시간이 지나면 대신 굴리고 돌려요).</li>
        <li>프리셋: {PRESETS.map((p) => p.label).join(' · ')}.</li>
      </ul>,
    },
    {
      id: 'screen',
      title: '화면 사용법',
      content: <p>벌레는 서버 시계에 맞춰 모두의 화면에서 똑같이 움직여요. 함정 칸의 숫자는 그 사람의 토큰 수예요. 봇(쉬움·보통·어려움)과 함께 할 수 있어요. 봇도 벌레가 어디로 갈지 모르는 채로, 앞으로 갈 만한 길을 여러 번 그려 보고 문을 골라요.</p>,
    },
  ],
};
