---
name: new-boardgame
description: 보드게임 플랫폼(boardgame 모노레포)에 새 게임을 추가하거나 기존 게임·공통 플랫폼(방 서버·디자인 시스템·포털·배포)을 고칠 때 따르는 절차와 노하우. "보드게임 추가", "새 게임 만들기", "○○ 보드게임을 온라인으로", "게임 규칙 조사", "보드게임 분석", "실시간 게임", "3~4인 확장", "디자인 시스템", "포털", "무중단 배포", "시연 GIF" 같은 요청이면 먼저 읽는다.
---

# 새 보드게임 추가 · 플랫폼 작업 가이드

이 저장소는 **여러 온라인 보드게임을 한 도메인(boardgame.shinkeonkim.com)에서 서비스하는 모노레포**다.
멀티플레이 공통 부분(방·암호·관전·재접속·방장·타이머·중지/이어하기·무중단 배포·감정 표현·로비·첫 화면·게임 방법 모달)은
플랫폼이 이미 갖고 있고, **새 게임은 규칙(엔진)과 게임 화면만** 만든다.
Expedition Lines(로스트 시티 메커니즘)와 Crown March(장미전쟁 메커니즘)를 만들며 겪은 문제와 해법을 아래에 녹였다.

## 제작 순서와 완료 기준

1. **후보 확정** — 인원과 변형별 근거, 기존 카탈로그와의 중복, 독자 설계 범위를 기록한다. 후보 목록의 인원은 출시한 사이트의 지원 인원과 구분한다.
2. **게임별 Todo** — 조사 근거·규칙·화면 흐름·완료 조건을 게임별로 남긴다. draco가 만든 Todo의 Plane 번호를 커밋과 PR에 적는다. 이미 연동된 티켓은 그대로 사용하고 결과는 `mydraco-ticket` 형식으로 남긴다.
3. **설계** — 시작, 내 차례, 상대 대기, 재접속, 판 종료 화면을 정의한다. 모바일에서는 주요 행동과 현재 차례를 먼저 배치한다. 권한별 공개 상태, 자동 진행, 중복 제출 처리는 엔진에서 정의한다.
4. **구현** — 규칙과 테스트부터 작성한 뒤 보드와 입력을 연결한다. 플랫폼 제공 기능은 기존 진입점을 재사용한다. 게임별 독립 PR에 기능과 검증 결과를 함께 기록한다.
5. **브라우저 QA** — 소켓에 연결된 같은 판에서 좁은 PC 창, 휴대폰 세로·가로, 태블릿 세로·가로로 변경한다. 보드, 주요 입력, 손패, 정보 패널, 초점과 선택 상태를 확인한다. 종료·재접속·관전과 게임에 특수한 진행 상태를 별도로 검증한다.
6. **수정 후 재검사** — 실패 화면, 상태 및 입력 순서를 기록한다. 원인을 수정하고 같은 재현 조건을 다시 검사한다. 공통 코드 변경 시 기존 게임까지 회귀 검사한다. 실제 통과 결과와 미검증 범위를 구분한다.
7. **출시 확인** — 게임 배포와 홈랩 라우팅 변경이 필요한지 확인한다. 출시가 요청되면 CI, 이미지 태그, 공개 경로와 운영 파일까지 확인한 뒤 기록한다.

새 게임은 소스와 UI를 독립적으로 제작한다. 현대 상용 작품은 장르와 상호작용을 연구하는 참고 자료로 사용한다. 전통 규칙은 채택한 변형을 명시하며, 지원 인원은 룰 테스트와 실제 플레이 세션으로 검증한다.

### 반응형·입력 QA

- `scripts/qa/resize.mjs`의 게임별 진입 설정에 새 게임을 추가한다. `node scripts/qa/resize.mjs <id>`에서 휴대폰·태블릿·PC 시나리오를 실행한다. 같은 판으로 유지되는지와 정보 패널 조작을 확인한다. `QA_MOTION=on`으로 일반 모션을 별도 검사할 수 있다.
- 재현 화면은 `mydraco-shot`으로 남긴다. `mydraco-ui-review`의 화면·모션 검사는 기존 repo 스크립트와 함께 실행한다. 새 규칙을 테스트에 추가할 때 사이트가 실제로 제공하는 입력 방식부터 재현한다.
- 11인 이상 게임은 실제 사용자 좌석과 관전자를 별도로 확인한다. 플레이어별 보안 뷰, 이름과 목록 스크롤, 끊긴 좌석의 재접속, 타이머·동시 행동의 중복 처리, 인원 경계에서 시작과 종료를 검증한다. 좌석 색과 UI 배열에 남은 고정 인원 가정을 살핀다.
- macOS 제약으로 Chromium 실행이 차단되면 `package-lock.json`의 Playwright 버전과 같은 Playwright Linux 이미지에서 로컬 서버와 브라우저를 실행한다.

## 0. 먼저 알아 둘 구조

```
packages/
  core/     GameModule 계약 · RoomView 타입 · 공통 감정 표현 · GameMeta(포털 카탈로그) · searchGames
  server/   Rooms(게임 무관 방 관리) · createGameServer(정적+Socket.IO+handoff) · serveStatic
  ui/       디자인 시스템: tokens.css(라이트/다크) · 공용 컴포넌트 · 게임 컴포넌트(TurnBanner, AlertBanner …)
  web/      게임 웹 키트: mountGame(GameClient) → 첫 화면·초대 입장·로비·재접속·게임 방법 모달 틀
games/<id>/
  engine/   순수 규칙 (config.ts · game.ts · view.ts · module.ts · *.test.ts)
  server/   src/main.ts 4줄: createGameServer({ game, extraEmotes })
  web/      GameClient 슬롯: ConfigPanel · Game · Demo · guide · client.tsx · game.css
  meta.ts   포털 카탈로그 정보 (자동 수집)
  deploy/   kustomize (게임마다 따로 배포)
apps/portal/  홈 · 게임 찾기 · 상세 · /design(디자인 시스템 진열장) · deploy/
scripts/  local.mjs(운영과 같은 경로 게이트웨이) · bundle.mjs(이미지 묶음) · typecheck.mjs · media/
```

- URL: 포털 `/`, 게임 `/<id>/`(방은 `/<id>/r/CODE`), 소켓 `/<id>/socket.io`. Traefik이 경로로 나누므로 **게임을 늘려도 Cloudflare는 건드리지 않는다.**
- localStorage는 같은 도메인을 공유한다 → 키는 `bg:<id>:…`(토큰·암호), 공유값은 `bg:name`·`bg:mute`·`bg:theme`.
- 명령: `npm test` · `npm run typecheck` · `npm run build && npm run local`(→ http://localhost:8080) · `npm run media`.

## 0-1. 문구는 docs/ux-writing.md를 따른다

화면 문구·오류·게임 방법·감정 표현을 쓰기 전에 **`docs/ux-writing.md`**를 읽는다(토스 8가지 라이팅 원칙 + 에러 메시지 6원칙 기반).
- 제품이 하는 말은 해요체, 버튼은 "무엇을 하는지" 동사형(시작하기·들어가기·관전하기), 오류는 상황 → 이유 → 할 일.
- 용어표를 지킨다: 방·방장·대기실·차례·판·명·넘기기·관전 (로비·턴·인·패스 ✕).
- 엔진의 `MoveError`·`validateConfig` 문장도 사용자에게 그대로 뜨므로 같은 규칙으로 쓴다. 테스트 정규식은 바뀐 문장에 맞춘다.
- 감정 표현은 "친구에게 실제로 하는 말"(반말 허용, 6글자 안팎, 이모지 끝에 하나). 게임 전용은 그 게임의 순간에 맞게 2~3개만.

## 1. 규칙 조사 (docs/games/<id>/01-rules.md)

> **분석 절차는 [`analysis.md`](analysis.md)에 단계별로 있다** — 원작 분해표 → 「맛」 한 문장 → 정보 구조(`viewFor`) → 진행 구조(`turn`·`actors`·`timerSec`·`phaseKey`·`tick`) → 판이 끝나는지(`autoMove`) → 봇 시뮬레이션 측정(길이·상한 도달률·자리 공정성·난이도) → 인원 확장 계산 → 화면 흐름. 문서 틀도 거기 있다. 구현을 시작하기 전에 이 순서로 채운다.

1. 사용자가 준 링크(나무위키·보드엠 등)를 web-fetch로 **세부 규칙 위주로** 읽게 한다: 구성물 수량, 준비, 차례 행동, 금지 조건, 덱 소진·재섞기, 종료 조건, 점수, 동점, 변형.
2. 페이지에 없는 항목은 "확인 필요"로 표시하고 널리 알려진 원작 규칙으로 채운다. 위키 산수 오류도 있었다(장미전쟁 점수 예시) — 숫자는 직접 검산.
3. 온라인에 맞게 **해석을 명시**: 예) 카드 방향은 보드 기준 절대 방향(물리적 좌석 방향 대신).
4. **이름·그림·문장은 자체 제작.** 메커니즘만 빌린다. 원작 이름·캐릭터·아트·로고를 쓰지 않는다. 포털 상세에는 "○○ 메커니즘에서 영감"만 적는다.

## 2. 커스텀·인원 확장 설계 (docs/games/<id>/02-custom.md)

- 모든 원작 수치는 `GameConfig` 필드 + `LIMITS` + `CLASSIC`(원작) + `PRESETS`(2인 원작 / 3인 / 4인 / 팀전 / 빠른 게임 …)로.
- **3~4인 확장 패턴**
  - 자원 부족: 같은 세트를 `deckCopies/cardCopies` 벌 섞기, 보드 키우기, 공용 자원 늘리기(원작 비율 유지 → 로비에 "추천값으로 맞추기" 버튼).
  - 검증: 시작 불가 조건을 `validateConfig`로 문장화 (예: 카드 ≥ 인원 × (손패 + 2), 돌 ≤ 빈 칸, 거리 < 보드). 4인에 원작 덱이면 손패만으로 덱이 바닥나는 식의 함정을 막는다.
  - 2인 전용 상호작용(뒤집기·버림 줍기)은 "아무 상대"로 일반화하고, 종료 조건은 "모두 연속 패스" 같은 인원 무관 형태로.
  - 2:2 팀전: 좌석 0·2 vs 1·3. 같은 팀끼리 공격 금지·점수 합산(영역 게임은 같은 팀 돌을 한 영역으로).
- 판 수(`rounds`, 기본 1), 턴 제한시간(`turnTimerSec`, 0=없음)은 모든 게임에 넣는다 — 플랫폼이 쓴다.

## 3. 엔진 (games/<id>/engine)

- `game.ts`는 **순수 함수 + JSON 직렬화 가능한 상태**. 클래스 인스턴스·Map·함수·Date를 상태에 넣지 않는다 (무중단 배포 때 JSON으로 다음 파드에 넘어간다).
- 난수는 `rng` 인자 또는 상태에 저장한 시드(mulberry32)로만. 규칙 위반은 `class MoveError extends RuleError`로 던진다 (메시지가 그대로 사용자에게 뜬다 → 친절한 한국어로).
- "왜 안 되는지"를 돌려주는 함수(`playBlockReason`, `playOutcome`)를 따로 둔다 → 화면이 안내 문구로 쓴다.
- `view.ts`: 플레이어별로 숨길 정보를 지운 뷰 + 지금 할 수 있는 것(`can`)을 미리 계산해 준다.
- `module.ts`: `GameModule` 어댑터 (`status`, `turn`, `round`(1부터!), `totals`, `continueMatch`, `autoMove`…) + `EXTRA_EMOTES`.
- 테스트: 원작 구성 수치, 각 금지 조건, 점수 예시(손으로 검산한 값), 종료·다음 판, 숨김 뷰, 그리고 **퍼즈 테스트**(프리셋 전부 × 시드 15개, 불법 수 섞어 끝까지 진행하며 매 수마다 불변식: 카드/돌 총량 보존·중복 없음·손패 상한·종료 보장).
- `autoMove`는 항상 합법이어야 한다(시간 초과·대신 진행에 쓰임) — 퍼즈에서 같이 검증.

## 3-1. 동시 진행·끼어들기 (`actors`)

- 한 명씩 두는 게임은 `turn`만 있으면 된다. **여럿이 동시에 고르는 게임**(모두 카드 한 장씩)이나 **끼어들기**(도전·막기 대기)는 `actors(match)`로 지금 둘 수 있는 좌석 목록을 돌려준다.
- 플랫폼이 `actors` 기준으로 타이머(시간 초과 → 남은 사람만 `autoMove(match, seat)`), 대신 진행(끊긴 사람만), 봇 차례를 처리한다. 한 명이 골라 남은 사람이 줄기만 하면 타이머는 이어진다.
- 동시 선택은 공개 전까지 `viewFor`에서 남의 선택을 `true`(골랐음)로만 보낸다.
- **끼어들기 창**(도전·막기)은 단계(phase)로 만들고 `actors`에 반응할 사람들을 넣는다. `timerSec(match)`로 그 창에만 짧은 제한시간(예: 12초)을 두면, 설정에 턴 타이머가 없어도 시간이 지나 `autoMove`(=통과)로 넘어간다 (Court Intrigue).
- 같은 팀 사람이 의논해야 하는 단계면 봇에 `deferToHumans: true` (Cipher Ops).

## 3-1-1. 시간이 흐르는 게임 (`tickMs`·`tick`, boardgame#29)

- 사람이 아무것도 안 해도 상태가 바뀌어야 하면(움직이는 말·모래시계) 차례제로 바꾸지 말고 `tickMs(match)`(0이면 멈춤)와 `tick(match)`을 쓴다. 서버가 그 간격으로 부르고, 접속자가 없거나 무중단 배포로 넘기는 동안은 멈춘다.
- tick으로 바뀌는 값은 `phaseKey`에 넣지 않는다(차례 타이머가 tick마다 다시 시작된다). tick의 난수도 상태에 둔 시드로만, `viewFor`에서는 뺀다.
- 끝이 보장되지 않으면 시간 상한(tick 수)을 둔다. 봇 시험장 `playOut`은 tick 게임이면 봇 생각 시간만큼 시간을 흘린다.
- 화면은 tick 간격과 같은 길이로 미끄러지게 그리고, 입력은 한 번 누르기로 끝나게 한다(벌레 몰이).

## 3-2. 봇 (`games/<id>/engine/src/bot.ts`, 공통: `packages/core/src/bot.ts`)

- 방장이 대기실에서 빈자리에 봇을 넣는다(쉬움·보통·어려움, 넣은 뒤에도 변경). 봇은 소켓이 없고 늘 접속한 것으로 보며, 방장이 되지 않고, 사람이 모두 나가면 방이 없어진다. 무중단 배포 때 봇 좌석도 넘어가고 받은 쪽에서 이어서 둔다.
- 봇은 **자기 좌석의 뷰(`viewFor`)만 본다**(몰래 보기 금지). 고른 수가 규칙에 어긋나면 플랫폼이 `autoMove`로 대신한다(지표 `bg_bot_moves_total{fallback="true"}` — 0이어야 정상).
- 만드는 순서: ① 아무것도 안 하면 `autoMove` 봇 ② `scoredBot({ legal, score })` — 할 수 있는 수 나열 + 점수, 난이도별 고르기는 `pickByLevel`이 처리 ③ 추리·블러핑은 `Bot.choose` 직접.
- 난이도 = 고르기(쉬움은 흐리게·가끔 아무거나, 보통은 80% 최선, 어려움은 최선) + 점수 깊이(`ctx.level`로 견제·한 수 앞 보기·카드 세기 켜기).
- 테스트(`bot.test.ts`): `playOut`으로 모든 프리셋 × 난이도에서 **규칙 위반 0**, `duel`로 **어려움이 쉬움을 65% 이상** 이김(벌점 게임은 `lowerWins`).

## 4. 서버 (games/<id>/server)

`createGameServer({ game, extraEmotes })` 4줄이면 끝. 플랫폼이 이미 처리하는 것(다시 만들지 말 것):
방 코드·QR용 `PUBLIC_URL`·암호(scrypt, 방 단위 5분 10회)·토큰 재접속·관전·방장 승계/강퇴/순서·설정·시작(결과 보는 사람 기다리기/force)·다음 판(중복 요청 무시)·각자 로비 복귀·중지/이어하기·턴 타이머(남은 ms로 전송)·끊긴 차례 20초 뒤 대신 진행·감정 표현(허용 목록·도배 방지)·방 최대 개수/1시간 유휴 정리·봇 좌석·첫 화면 방 목록(`/api/rooms`, 방장이 숨기기 가능)·`/healthz` `/readyz` `/api/info`·무중단 배포 handoff.
새 게임 때문에 플랫폼을 고쳐야 하면 `packages/server/src/rooms.test.ts`(Crown March)·`rooms.expedition.test.ts`(Expedition Lines) 둘 다 통과시킨다.

## 4-1. 뼈대 만들기

`npm run new-game -- <id> "<Title>" "<한국어 이름>"` → 패키지·서버·vite·deploy·release 워크플로를 한 번에 (셸 `$id:latest` 함정 없음). 그다음 `npm install`.

## 5. 웹 (games/<id>/web)

**새 게임은 테이블 키트(`@bg/web`의 table.tsx)로 화면 틀을 만든다** — `useTable`(차례 알림·타이머·대신 진행·흔들기) · `TableLayout`(좁은 화면에서는 위아래 배치, 낮은 가로 화면에서는 정보 패널을 접음) · `TableTopBar` · `TableBanner` · `SeatList`(2~10명, 봇·끊김·차례·말풍선) · `ResultSheet` · `usePeek` · `rankOf`. 좌석 색은 `@bg/ui`의 `SeatDot`/`seatColor`(10색). 설정의 여러 값 중 하나는 `f.choice`.
게임은 가운데 테이블·손패·게임 전용 표시만 그린다 (Row Six가 예시).


`client.tsx`에서 `GameClient`를 채우고 `main.tsx`에서 `mountGame(client)`. 슬롯:
`logo · lead · chips · Demo(첫 화면 시연 애니메이션) · ConfigPanel · Game · seatBadge/seatLabel · teamsEnabled · Globals(SVG defs 등) · guide(sections)`.

**ConfigPanel**: `configFields({config,set,isHost,limits})`의 `f.num`/`f.bool` + `<PresetChips>` + 게임 미리보기(보드 크기·색 띠).

**Game 화면 원칙 (실제로 사용자 피드백을 받아 고친 것들)**
- 상단 `TurnBanner`: 누구 차례인지 + 지금 할 일 + 단계(`TurnSteps`) + `TurnTimer` + 끊긴 사람 "대신 진행". 내 차례는 강조색.
- 안 되는 행동을 하면 조용히 무시하지 말고 **이유 토스트 + 배너 흔들기**("지금은 ○○ 님의 차례예요", "먼저 카드를 1장 가져오세요", "방금 버린 카드는 바로 못 가져와요"…).
- 차례 전환: `TurnSplash`(내 차례 크게) + `sound.play('myTurn')` + 진동 + 다른 탭이면 탭 제목 알림.
- 판이 곧 끝나면 `AlertBanner`(남은 돌/남은 덱, 인원 수 이하면 critical)를 **패널 맨 위에 눈에 띄게.**
- 레이아웃은 **기기 화면에 고정**(`.page.game` 100dvh, 페이지 스크롤 0). 보드는 컨테이너 쿼리(`width: min(100cqw, 100cqh)`)로 남은 공간 최대, 정보 패널·보드 목록만 따로 스크롤. 좁거나 세로 화면은 아래로 쌓고 **내 손패를 보드 바로 아래**에. 가로로 눕힌 휴대폰(높이 ≤520)은 배너 힌트 숨기기.
- 조작은 **클릭 2번(고르기→실행)과 끌어다 놓기 둘 다**. 고르면 결과를 미리 보여 준다(경로·도착 칸·막힌 이유).
- 감정 표현 말풍선은 이름 **옆**(위로 띄우면 차례 배너를 가림). 버튼은 덱/패널 근처.
- 진행 문구(ticker)와 보드 사이 여백, 결과 화면은 점수 풀이("5² + 3² + …")까지.
- 테마: 게임 전용 색은 게임 CSS에 토큰으로(`:root` + `[data-theme='dark']` + 시스템 다크 미디어쿼리 3곳). 다크에서 안 보이는 요소(막힌 칸 등)는 두 테마 모두 같은 강한 색으로.

**게임 방법**(`guide.tsx` + `guide-entry.tsx`): 같은 내용이 **게임 안 모달**과 **포털 게임 상세 페이지(카드 안에 펼침)** 두 곳에 나온다.
`guide-entry.tsx`는 `import './game.css'; export { guide } from './guide';`(+ 카드 SVG defs 같은 `Globals`)만 — 포털이 이것만 필요할 때 불러온다(소켓 없음).
그래서 guide.tsx는 `@bg/web/guide-kit`(Clip·GuideSection)만 import하고 `@bg/web` 본체(소켓)를 import하지 않는다.
글쓰기 기준은 `docs/ux-writing.md` 6절(게임 설명 쓰는 법). `summary`(한눈에 보기 3~5줄: 목표 → 내 차례 → 특별한 규칙 → 끝·점수)는 필수 — 포털·게임 방법 모달·대기실·게임 화면 「규칙」 칸(`<RulesNote />`)이 모두 이 줄을 쓴다. 게임 화면에 규칙 요약을 따로 적지 말고 `RulesNote`를 쓰고, 그 판 설정에 따라 달라지는 줄만 children으로 덧붙인다(`apps/portal/src/guides.test.ts`가 검사).
구성: 5~9개 섹션(목표·준비·내 차례·특별한 규칙·점수(예시 포함)·끝·인원별·방장 설정·화면 사용법), 가르치는 순서대로. 그림은 **실제 게임 컴포넌트로** 작게 그리고(카드·돌·보드), 점수 예시는 엔진 함수로 계산해 틀릴 수 없게. 짧은 영상은 `<Clip src="guide/move.mp4">` (파일은 `web/public/guide/`, `npm run media`가 만든다).

**meta.ts**: 포털 카드·검색·상세에 쓰인다 (players, minutes, weight, tags, accent, icon SVG, highlights, customizable). 태그는 `TAG_LABELS`에 있는 것을 우선 쓰고 새 태그면 거기에 한국어 이름을 추가.

## 5-1. 화면 크기 · 움직임 · 꾸미기 (테이블 키트가 해 주는 것, 게임이 지킬 것)

**화면 맞춤 배율 (`fitZoom`, `packages/web/src/fit.ts`)**
- `TableLayout`은 화면을 기준 크기로 보고 CSS `zoom`을 건다. 기준은 넓은 화면 1240×760, 세로 화면 560×860이다.
  - 큰 모니터·태블릿: 최대 1.7배까지 키운다.
  - 가로로 눕힌 휴대폰: 0.8배까지 줄인다.
  - 게임 CSS는 기준 크기에서 보기 좋게만 만들면 된다.
- 배율 안에서 지킬 것:
  - 높이는 `calc(100dvh / var(--z))`처럼 배율로 나눈다. `vw`·`dvh`·`position: fixed` 좌표·`transform` 픽셀은 모두 배율만큼 커지기 때문이다.
  - 끌어다 놓기 판정은 `document.elementFromPoint` + `data-*`로 한다. 좌표 계산은 하지 않는다.
  - 손에 든 조각(고스트)은 `createPortal(…, document.body)`로 배율 밖에 그린다.
  - 모달도 배율과 움직임 레이어 밖에 띄운다. 그러지 않으면 배너·카드 밑에 깔린다.
- 표준 테이블 키트를 쓰지 않는 게임(Crown March·Expedition Lines)은 `useFitZoom()` + `.page.game { zoom: var(--z) }`로 같은 효과를 낸다.

**움직임 (FLIP, `packages/web/src/motion.ts`)**
- 움직일 카드·타일 요소에 `data-flip="고유id"`만 붙인다. 손패 → 줄, 시장 → 예약처럼 같은 id가 자리를 옮기면 미끄러져 가고, 새 id는 톡 나타난다.
- 같은 id가 화면에 두 번 나오면 안 된다. 예를 들어 「방금 낸 카드」 강조 표시에는 id를 붙이지 않는다.
- 상태가 바뀌는 표시(주사위 굴림, 원판 뒤집기, 금화 개수)는 `key`를 바꿔 다시 그려 CSS 애니메이션 한 번으로 처리한다. 무한 반복 애니메이션은 「지금 눌러야 하는 것」에만 쓴다.
- `prefers-reduced-motion`이면 끈다.
- 고유 id가 없는 것(공장 타일·불꽃 더미 등)은 `flyClone(출발 요소나 사각형, 도착 요소, { like? })`로 날린다. 도착 모양을 복제해 문서 맨 위에서 출발 자리 → 도착 자리로 보낸다.
  - 출발 요소가 이미 사라졌으면 렌더마다 위치를 기억해 둔다 (Flare Signals 예시).
- 규칙 요약 패널은 `SideNote`(접기)로 만든다. 낮은 가로 화면에서는 키트가 정보 패널을 접고 「👥 정보」 버튼을 보여 준다.

**차례 알림**
- 큰 스플래시는 **내 차례에만** 띄운다. 남의 차례는 배너와 좌석 강조로 충분하다. 봇은 1초마다 두기도 하므로, 남의 차례마다 띄우면 판이 계속 가려진다(실제 피드백).
- 도전·막기처럼 남의 행동마다 짧게 열리는 대기 창은 `useTable({ quiet: true })`로 소리만 낸다.

**카드·칩 꾸미기 (스킨, `packages/ui/src/skins.ts`)**
- 게임 CSS는 다음 세 변수를 쓴다:
  - 뒷면: `background: var(--card-back)`
  - 앞면: `background: var(--card-tex), <앞면 색>`
  - 칩: `background: var(--chip-tex), <칩 색>`
    - SVG 칩은 위에 `<i class="chip-tex">` 한 겹을 얹는다.
- 사용자는 상단 🎨에서 고르고, 「내 그림」을 뒷면으로 올릴 수도 있다. 설정은 모든 게임이 공유하고 이 기기에만 저장된다.
- **새 무늬 추가**: `CARD_BACKS`·`CARD_TEXTURES`·`CHIP_TEXTURES`에 `{ id, name, bg }` 한 줄을 추가한다.
  - 무늬는 CSS 그라디언트나 `svgTile(w, h, '<svg 몸통>', 바탕색)`으로 만든다. 외부 이미지 파일은 쓰지 않는다.
  - SVG 몸통에는 `#`를 그대로 쓴다. 인코딩은 `svgTile`이 한다.

### 공통 조각: 트릭 테이블 · 판 재질 (새로 만들지 말고 가져다 쓴다)
- **트릭 카드 게임**(휘스트·스물아홉·오 헬!·세븐스): `@bg/web`의 `OppSeat`(상대 자리·뒷면 장수) · `TrickFelt`(초록 펠트, 위 알약 줄 `top`, 가운데 낸 카드) · `FanHand`(겹친 부채꼴 손패, 터치는 두 번 눌러 내기)를 `SeatRing`에 얹는다. 기준 화면은 하트.
  - 부르기·고르기 같은 단계 패널은 펠트 **안**(`TrickFelt` children)에 둔다.
  - QA 스크립트에서 손패 카드는 두 번 누르고, 겹친 카드는 왼쪽 끝(`{x:8,y:24}`)을 누른다.
- **판 게임**: `<div className="table-fit">` 안에 판을 두고, 판에 `fit-square`(남은 너비·높이 중 작은 쪽 정사각형)를 준다. 정사각형이 아니면 `width: min(100cqw, calc((100cqh - 8px) * 비율))`.
  - 재질은 `wood-board`(오목과 같은 나무) · `wood-board dark`(파낸 짙은 나무), 돌은 `stone black|white|red|blue`.
  - 판 밖 설명은 `SideNote title="규칙"`으로 접는다. 규칙 문구는 엔진 코드와 맞춘다(쿠쿠 「왼쪽 사람」 → 실제는 다음 자리).
  - 내 차례에만 나오는 버튼은 `visibility: hidden`으로 자리를 남긴다 (차례마다 판 크기가 들썩이지 않게).

## 5-2. 카드·칩 품질 · 가독성 · 효과음 · 원작 표시

**놀이 도구 키트 (`packages/ui/src/pieces.tsx` + `styles/pieces.css`)**. 기준은 Expedition Lines·Crown March 카드다.
- **카드**: 카드 요소에 `pc` 클래스를 붙인다.
  - 크림색 테두리 + 바깥 어두운 선 + 겹친 그림자 + 안쪽 테두리·모서리 어둡게·사선 광택 + 누르면 들림을 키트가 그린다.
  - 앞면 바탕은 게임이 채운다. 색 카드는 「밝은 가운데 → 진한 가장자리」 그라디언트, 종이 카드는 `pc light` + 윗단 색 띠.
  - 숫자는 `pc-num`(세리프)을 쓴다. 뒷면은 `pc back`이고, 꾸미기 무늬 위에 가운데 문장이 그려진다.
- **칩**: `<ChipSvg fill>{가운데 그림}</ChipSvg>`를 쓴다 (테두리 홈 8개·안쪽 점선 고리·두께·광택). 동전·원판·보석이 모두 이걸 쓴다.
- **두꺼운 조각(타일·주사위)**: 윗면 밝은 선 + 아래 두께 그림자 + 대각 그라디언트로 그린다.

**카드 일러스트** — 카드마다 그림을 SVG로 직접 그린다 (`web/src/art.tsx` 또는 theme.tsx, 그림 파일 없음).
- 역할 카드는 `@bg/ui`의 `<Bust>`(머리·어깨) + 게임이 얹는 모자·소품·배경 (`PortraitBg`)으로 그린다.
  - 예: Sealed Letter 10종, Court Intrigue 5종.
- 색·숫자 카드는 값이 클수록 장면이 달라지게 한다 (EL: 유적이 가까워짐, Flare: 불꽃이 커짐, Flag Line: 창이 늘어남, Row Six: 벌점이 클수록 하늘이 어두워짐).
- 숫자·이름은 그림 바깥 칸이나 외곽선 글자로 쓴다. `readability.mjs`로 확인한다.

**가독성** — 칩·그림 위에 숫자를 얹지 않는다(실제 피드백: 보석 칩 숫자가 안 읽힘).
- 개수는 `<CountBadge n>`으로 표시한다. 흰 알약 + 진한 글자를 칩 오른쪽 아래에 붙인다.
- 그림 위에 꼭 글자를 써야 하면 진한 외곽선(text-shadow 2겹)을 두른다.
- 밝은 색(노랑) 바탕에는 어두운 글자를 쓴다.
- 글자는 10px 이상이어야 한다.
- 검사: `node scripts/qa/readability.mjs [id…]`. 실제 화면 픽셀로 글자색과 배경 대비(3:1 미만)를 재고, 10px 미만 글자를 잡는다. 새 게임은 「문제 없음」이 나와야 한다.

**효과음 (`packages/web/src/fx.ts`, WebAudio 합성 — 음원 파일 없음)**
- `sound.fx('card' | 'deal' | 'flip' | 'shuffle' | 'sweep' | 'chip' | 'chips' | 'coin' | 'coins' | 'dice' | 'cup' | 'tile' | 'tiles' | 'wood' | 'stone' | 'paper' | 'plate' | 'firework' | 'fizzle' | 'thud' | 'lock' | 'bell' | 'alert' | 'success' | 'fail' | 'win')`
- 게임은 `useLogSounds(g.log, (e) => 기록 → 소리)`로 **그 게임 도구에 맞는 소리**를 고른다. 기록이 없는 변화는 `useChangeSound(key, fx)`로 처리한다.
  - 예: 카드 게임은 card·deal, 보석은 chips, 주사위는 cup·dice, 타일은 tile(s), 블록은 wood, 불꽃은 firework.
- 내 차례는 마림바 세 음, 남의 차례는 나무 똑이다. 새 효과음은 fx.ts에 한 줄 추가하고, OfflineAudioContext로 렌더해 소리가 나는지 확인한다.

**원작 표시**: `meta.ts`에 `original: { ko, en, by }`를 넣는다.
- 포털 카드(「원작 ○○」), 상세 페이지, 게임 첫 화면, 게임 방법 머리에 나온다. client.tsx의 `original: meta.original`이 연결한다.
- 「원작 규칙을 바탕으로 직접 만든 팬 제작 버전, 권리자와 관계없음」 안내(`ORIGINAL_NOTE`)를 함께 둔다.

## 6. 디자인 시스템 규칙 (packages/ui, 문서: packages/ui/README.md, 진열장: /design)

- 색·간격·반경은 토큰만 쓴다(`--bg --panel --ink --muted --line --accent --gold --info --ok --danger`, `--sp-*`, `--r-*`). 하드코딩한 색은 게임 고유 그림(카드 무늬 등)에만.
- 테마는 `<html data-theme>` + `bg:theme`. 게임·포털 모두 `ThemeToggle`(포털·첫 화면은 세 가지 segmented, 게임 상단 바는 icon).
- **게임에 새 UI가 필요하면**: 한 게임 전용이면 그 게임 폴더에, 두 번째 게임도 쓸 만하면 `packages/ui`로 올리고(`game.tsx`/`components.tsx` + CSS) `/design`에 예시를 추가한다. (`TurnSteps`, `AlertBanner`가 이렇게 올라왔다.)
- 모달은 `Modal`, 두 번 눌러 확인은 `ConfirmButton`, 설정 줄은 `Stepper`/`Toggle`, 고르기는 `SegmentedControl`.

## 7. 배포 (서브 프로젝트마다 따로)

1. `games/<id>/deploy/`를 기존 게임에서 복사해 이름만 바꾼다 (Namespace `boardgame-<id>`, Ingress path `/<id>`, handoff Service, `/readyz` 1초 프로브, RollingUpdate maxSurge 1 / maxUnavailable 0).
2. 릴리스 워크플로는 만들지 않는다 — **번들(server.cjs + web/)이 바뀐 서브 프로젝트만** 배포된다. 서버 번들은 주석·공백을 뺀 코드로 비교한다. `packages/server·core·web·ui`의 동작을 바꾸면 그 코드가 든 모든 게임이 다시 배포되니, PR CI의 Summary 「머지하면 배포될 서브 프로젝트」를 보고 PR에 적는다. 게임 번들에 다른 게임 파일이 들어가면 게임 하나만 바꿔도 전부 배포되므로 `bundle-isolation.test.ts`가 막는다.
   - `.github/workflows/release.yml` 하나가 `deploy/kustomization.yaml` 이 있는 서브 프로젝트를 저절로 찾고, 번들이 바뀐 것만 배포한다(`node scripts/release/plan.mjs` 로 미리 보기). 이미지는 `ghcr.io/shinkeonkim/boardgame-<id>`. 첫 빌드 후 GitHub Packages에서 **Public**인지 확인(풀 시크릿 없음 — 익명 매니페스트 조회 200이면 OK).
3. oh-my-homelab에 PR (사람이 merge, main 직접 push·kubectl apply 금지):
   - `helm-charts/apps/boardgame-<id>.yaml` (sources: 이 레포 `games/<id>/deploy` + `helm-charts/network-policies/boardgame-<id>`)
   - `helm-charts/network-policies/boardgame-<id>/networkpolicy.yaml`: ingress는 traefik 네임스페이스에서 8080, **같은 네임스페이스 파드끼리 9090(handoff)**, egress는 DNS + 같은 네임스페이스 9090.
4. merge 후 ArgoCD 루트 앱이 늦으면 `kubectl -n argocd annotate application root argocd.argoproj.io/refresh=normal --overwrite`(이미 커밋된 상태 재동기화만 허용).
5. 확인: `curl https://boardgame.shinkeonkim.com/<id>/readyz`, 포털 목록에 나타나는지, 실제 브라우저로 한 판.
- 이 세션 환경에서는 main push가 자동 모드 분류기에 막힐 수 있다 → 사용자에게 `! git push` 를 부탁한다.

## 7-1. 모니터링 (docs/monitoring.md)

- 공통 지표(방·사람·게임 시작/완료·수·입장 실패·감정 표현·무중단 배포·프로세스)는 플랫폼이 이미 낸다 — 새 게임은 아무것도 안 해도 Grafana「보드게임 테이블」 대시보드의 `game` 변수에 나타난다.
- 새 게임 deploy/에 `servicemonitor.yaml`(포트 `metrics` 9464)을 복사하고, oh-my-homelab 네트워크 정책에 `monitoring` 네임스페이스 → 9464 허용을 넣는다.
- 게임만의 지표가 필요하면(예: 기사 사용 수) 게임 서버 쪽에서 `metrics.counter`를 더하고 dashboard.mjs에 패널을 추가한다.

## 8. QA 체크리스트 (자동화 스크립트로 반복)

- `npm test`(엔진·퍼즈·방 흐름) · `npm run typecheck` · `npm run build`.
- `npm run local` + 헤드리스 Chrome + 봇(Socket.IO 클라이언트, `path: '/<id>/socket.io'`)으로 **한 판을 끝까지**: 첫 화면 → 방 만들기 → 봇 입장 → 프리셋 → 시작 → 클릭/드래그 → 특수 행동 → 경고 → 결과 → 로비 복귀.
- 크기: 1920×1080, 1366×768, 820×1180, 390×844, 844×390를 확인한다.
  - 가로 넘침 0, 페이지 세로 스크롤 0이어야 한다.
  - **큰 화면에서 빈 공간만 넓고 요소가 작지 않은지** 본다.
  - **세로 태블릿에서 손패가 화면 밖으로 밀리지 않는지** 본다.
  - 다섯 크기를 한 장에 붙여 보면 빨리 찾는다 (봇과 한 판 시작 → 크기마다 캡처).
- **`isMobile: true` 에뮬레이션으로도** 확인 — 로비가 몇 px만 넘쳐도 휴대폰이 화면을 축소해 이후 게임 화면까지 잘린다(실제 겪음).
- 라이트/다크/시스템 세 가지로 포털·첫 화면·로비·게임 캡처.
- 무중단 배포: 서버 2개 + 프록시로 "게임 중 이전 서버 SIGTERM → 새 서버가 방 받음 → 브라우저·봇 자동 재접속 → 같은 보드로 계속" 확인.

## 9. 시연 영상·GIF (README, 포털 표지, 게임 방법 영상)

- `npm run build && npm run media` (Playwright + ffmpeg, `PW_CHROMIUM=크롬 경로`).
- **CDP screencast는 기기 배율을 무시하고 CSS 픽셀로만 보낸다 → 글자가 흐리다.** `Page.captureScreenshot`에 `clip: {…, scale: 2}`를 반복 호출해(약 15fps) 2배 픽셀 프레임을 받고, 찍은 시각으로 ffconcat 길이를 복원한다.
- GIF: 256색 `palettegen stats_mode=diff` + `paletteuse dither=sierra2_4a`, 너비 840~960(휴대폰 390), 10~15fps. **파일당 8MB 이하**(GitHub README 렌더 한계) — 길면 fps를 낮추거나 앞부분을 자른다.
- 녹화 루프는 페이지가 닫히면 멈추게(`page.isClosed()`) — 안 그러면 한 장면이 실패했을 때 프로세스가 영원히 안 끝난다.
- 헤드리스에는 커서가 안 보이므로 가짜 커서·탭 표시를 주입한다. 데스크톱 녹화는 1280×800(세로가 너무 길면 고정 레이아웃이 텅 빈다).

## 9-0. 포털 표지(키 아트)

- `web/src/cover.tsx`의 `Cover`에 실제 카드·칩을 크게 배치한다. 부채꼴은 `CoverFan`을 쓴다.
- client.tsx에 `Cover`, `accent: meta.accent`를 넣는다.
- `/<id>/?cover`로 열면 표지 화면만 보인다. 왼쪽 아래 제목·원작, 오른쪽 64%에 도구가 놓인다.
- `node scripts/media/covers.mjs <id>`로 `covers/<id>.jpg`(1280×720)를 만든다. 구성이 작거나 넘치면 `cover.css`의 `[data-game]` 배율(`--cz`)을 조절한다.
- 실제 게임 화면 캡처(`covers/<id>-play.jpg`)는 bots-scene이 만들고, 상세 페이지 「실제 게임 화면」에 나온다.

## 9-1. 봇 장면으로 표지·영상 (새 게임은 이걸로 충분)

`npm run local`(PORT=8099) 상태에서 `node scripts/media/bots-scene.mjs <id>`.
- 브라우저 방장은 관전자로 바꾸고 봇을 넣어 실제 게임을 녹화한다.
- 결과물은 세 가지다.
  - `covers/<id>.jpg`
  - `guide/play.mp4` (guide.tsx의 `<Clip src="guide/play.mp4">`)
  - `docs/media/<id>/gif/play.gif`
- 게임마다 봇 수, 녹화 길이, 표지 시점을 `GAMES` 표에 적는다. 표지가 결과창(판 끝)에 걸리면 표지 시점을 앞당긴다. 짧은 판 게임에서 실제로 겪었다.

## 10. 겪은 함정 모음 (같은 실수 반복 금지)

| 증상 | 원인 → 해법 |
|---|---|
| 서버 번들 "Dynamic require of http" | ESM 번들 → esbuild `--format=cjs` (`server.cjs`) |
| 배포 후 클라이언트가 재접속을 안 함 | 서버가 `socket.disconnect()` → 클라이언트는 재접속 안 함. `io.engine.close()`로 전송 계층만 닫는다 |
| 재배포하면 게임이 사라짐 | 새 파드가 이전 파드의 `/handoff`에서 상태를 **당겨온 뒤** Ready (push 방식은 "방 없음" 틈이 생김) |
| 타이머가 기기마다 다름 / 91초로 보임 | 서버는 절대 시각 대신 남은 ms 전송, 화면은 렌더 시점 기준 계산 |
| 두 명이 동시에 "다음 판" → 오류 | 클라이언트가 본 판 번호(1부터)·상태를 같이 보내 이미 진행됐으면 무시 |
| 차례인 사람이 나가 게임 정지 | 20초 뒤 다른 사람이 "대신 진행"(autoMove) |
| 11×11 보드가 9칸으로 잘림 | 부모 CSS 변수(`--n`)를 자식에서 기본값으로 덮어씀 → 기본값 제거 |
| 휴대폰에서 손패를 보려면 스크롤 | 좁은 화면에서 손패를 보드 바로 아래로(order) |
| 말풍선이 차례 배너를 가림 | 이름 오른쪽에 배치 |
| 다크 모드에서 막힌 칸이 안 보임 | 두 테마 공통의 강한 색(빨간 빗금) |
| 첫 화면에서 "방 만들기/들어가기" 헷갈림 | 탭 대신 색·아이콘이 다른 카드 두 개 + "또는" |
| Vite 설정이 워크스페이스 TS를 못 읽음 | 설정용 도우미는 순수 JS(.js + .d.ts)로 (`@bg/web/vite`, `@bg/ui/theme-boot`) |
| 없는 그림이 index.html로 200 | serveStatic: 확장자 있는 경로는 404 |
| 같은 도메인에서 게임끼리 토큰 충돌 | 저장 키에 게임 id |
| CI 태그 갱신 커밋이 다시 배포를 부름 | release paths에 `!<dir>/deploy/**` + 커밋 메시지 `[skip ci]` |
| 홈랩 문서와 실제가 다름(shinkeonkim.com 터널) | 문서를 믿기 전에 실제 동작(`curl`)으로 확인 |
| 셸(zsh)로 매니페스트를 만들 때 `$id:latest`의 `:l`이 소문자 수식어로 먹힘 → 이미지 이름이 `…linesatest` | 변수는 `${id}`로 감싼다, 만든 뒤 `kubectl kustomize`로 이미지 줄 확인 |
| 포털이 `@bg/web`을 import하면 소켓이 열림 | 포털·게임 방법은 `@bg/web/guide-kit`만 |
| ffmpeg에 webp 인코더가 없음 | 표지는 JPEG(`covers/<id>.jpg`) |
| 모바일 녹화가 영원히 안 끝남 | 캡처 호출에 3초 제한, stop은 4초까지만 기다림 |
| 봇 엔진에 모듈 수준 변수(전역 배열)를 두면 방끼리 섞임 | 이번 수의 기록도 match 상태에 둔다 (JSON 직렬화 가능해야 무중단 배포도 됨) |
| 확률 게임에서 「어려움이 이긴 비율」 테스트가 흔들림 | 평균 점수 비교로 테스트 (Row Six·Pass the Plate) |
| 셸 한 줄에 heredoc 여러 개 → 도구가 명령을 못 읽음 | 스크립트는 파일로 쓰고 따로 실행 |
| 공용 `.center` 클래스에 로딩 화면용 `padding-top: 30vh`가 있어, 게임에서 글자 가운데 정렬로 쓰면 큰 빈칸이 생김 | `.center`는 정렬만 한다. 30vh는 `.page.center`(로딩 화면)에만 |
| 남의 차례마다 「○○ 님 차례」 스플래시 → 봇이 빨리 두면 판이 계속 가려짐 | 스플래시는 내 차례에만. 대기 창은 `quiet` |
| 배율(zoom) 안의 `position: fixed` 고스트·모달이 엉뚱한 자리에 뜨거나 카드 밑에 깔림 | `document.body`로 portal하거나 좌표를 배율로 나눈다 |
| 문구가 딱딱·어색 (합니다체·명사형·개발 용어·"2인/로비/패스") | docs/ux-writing.md 기준으로 한 번에 정리 |
| 이미 놓인 돌·카드가 뒤늦게 또 날아옴 | 움직이는 중에 다시 그려지면 그 중간 위치가 「이전 자리」로 남음 → `motion.ts`가 잴 때 움직임을 끝난 상태로 두고 잼(공통 처리됨). 게임은 새로 손대지 않아도 됨 |
| 차례가 바뀔 때마다 개수 알약·타일 등장 효과가 다시 재생 | `onClick ? 'button' : 'span'`처럼 요소 종류를 바꾸면 다시 그려짐 → 늘 같은 요소 + 누를 수 있으면 `role=button`(div·span 영역은 `@bg/ui`의 `pressable()`) |
| 금화·칩이 날아오기 전에 받는 쪽 숫자가 먼저 늘어남 | `useArrival`/`<Arrive>`(늘어나는 값은 도착 뒤, 줄어드는 값은 바로) |
| 가운데 하나뿐인 카드가 둘레 크기가 바뀔 때마다 몇 px 움직임 | 가운데 상자에 `data-flip-scope` |
| 공용·시장 카드가 방금 둔 사람 자리에서 날아옴 | 새로 나타나는 곳을 `data-flip-from`(더미)이나 `"none"`(제자리 뒤집기)으로 |
| 새로 고침하면 지난 수의 효과·날리기가 다시 재생 | 키트가 처음 그린 화면의 CSS 효과는 끝냄(`useSettleOnMount`). 기록을 보고 도는 `useEffect`(flyClone 등)는 처음 값을 ref에 두고 바뀔 때만 |
| 휴대폰 대기실이 화면보다 넓어져 페이지 전체가 축소됨 | grid 칸은 `minmax(0, 1fr)` + 자식 `min-width: 0` |
| 새 게임이 readability·motion-audit에서 「문제 없음」인데 실제로는 시작도 못 함 | 스크립트의 인원 표(`BOTS`·`SEATS`)에 게임이 없으면 봇 2명으로 시작하려다 막혀 아무것도 안 잼 → 새 게임은 표에 인원부터 넣고, 로그에 「진행 실패」가 없는지 본다 |
| 움직임 점검 | `node scripts/qa/motion-audit.mjs <id>`(움직임 순서) · `ui-guidelines.mjs`(코드 규칙) · `ui-runtime.mjs`(이름·초점·누르는 영역) — 새 게임은 셋 다 0건 |

## 11. 새 게임 체크리스트 (복사해서 쓰기)

- [ ] docs/games/<id>/01-rules.md, 02-custom.md — `analysis.md` 틀로 (맛 한 문장 · 진행 장치 · autoMove 표 · 봇 측정값)
- [ ] engine: config(LIMITS·CLASSIC·PRESETS·validate·sanitize) · game · view · module · bot · 테스트(단위+퍼즈+봇)
- [ ] server/src/main.ts, package.json(이름 `@bg/<id>-server`)
- [ ] web: client.tsx · ConfigPanel · Game · Demo · guide.tsx · guide-entry.tsx · game.css(토큰 3곳) · index.html · vite.config.ts(`gameViteConfig('<id>')`)
- [ ] 모든 문구를 docs/ux-writing.md 체크리스트로 확인 (해요체·동사 버튼·용어표)
- [ ] meta.ts (포털에 자동 표시)
- [ ] `npm test && npm run typecheck && npm run build && npm run local` 로 한 판 + QA 크기·테마
- [ ] deploy/(servicemonitor 포함) · `node scripts/release/plan.mjs --only <id>` 로 번들 확인 · `npm run media`(포털 표지 `apps/portal/public/covers/<id>.jpg`, 게임 방법 영상)
- [ ] oh-my-homelab PR (ArgoCD 앱 + 네트워크 정책) → merge 후 확인
- [ ] 카드는 `pc`(뒷면 `pc back`), 칩은 `ChipSvg`, 개수는 `CountBadge` · `scripts/qa/readability.mjs` 통과
- [ ] `useLogSounds`로 도구에 맞는 효과음 · meta.ts `original`(원작 이름)
- [ ] 카드 뒷면·앞면·칩에 스킨 변수(`--card-back`·`--card-tex`·`--chip-tex`), 움직일 요소에 `data-flip`
- [ ] 조작이 「고르기 → 놓기」인 게임은 끌어다 놓기도 (elementFromPoint + data-drop, 고스트는 portal)
- [ ] 쓸 만한 새 UI는 packages/ui로 올리고 /design에 예시 추가, 새 함정은 이 문서 10절에 추가
