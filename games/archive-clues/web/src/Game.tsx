import { useState } from 'react';
import { BOXES, ROLES, SLOTS, type Config, type Move, type View } from '@bg/archive-clues-engine';
import { seatColor } from '@bg/ui';
import { SeatList, SideNote, TableBanner, TableEmotes, TableLayout, TableTopBar, useChangeSound, usePeek, useTable, type GameScreenProps } from '@bg/web';

const kinds = { original: '원본', summary: '요약' } as const;
type Submission = (move: Move) => void;

function Suspects({ game, canVote, submit }: { game: View; canVote: boolean; submit: Submission }) {
  const [selected, setSelected] = useState<number | null>(null);
  return <section aria-label="후보 상자" className="ac-shelf wood-board dark">
    <h2 className="ac-heading">후보 상자</h2>
    <div className="ac-boxes">
      {BOXES.map(({ box, name, floor, seal, shift }) => {
        const detail = <>
          <span className="ac-lid" aria-hidden><i className="ac-seal" data-seal={box & 2 ? 'round' : 'square'} /></span>
          <b>{name}</b>
          <span className="ac-tags"><span data-floor={box & 1 ? 'up' : 'down'}>{floor}</span><span>{seal}</span><span data-shift={box & 4 ? 'night' : 'day'}>{shift}</span></span>
        </>;
        return canVote
          ? <button key={box} type="button" className="btn ac-box" aria-pressed={selected === box} onClick={() => setSelected(box)}>{detail}</button>
          : <div key={box} className="ac-box">{detail}</div>;
      })}
    </div>
    {canVote && <button className="btn primary ac-vote" type="button" disabled={selected === null}
      onClick={() => { if (selected !== null) submit({ type: 'vote', box: selected, round: game.round }); }}>
      {selected === null ? '상자를 지목하기' : `${BOXES[selected].name} 지목하기`}
    </button>}
  </section>;
}

export function Game({ view, act, notify, onLeave, emotes, onEmote }: GameScreenProps<View, Config>) {
  const g = view.game!;
  const playing = g.status === 'playing';
  const publishing = g.phase === 'publish';
  const submitted = g.voted.filter(Boolean).length;
  const t = useTable(view, notify, { title: 'Archive Clues', turn: g.turn, playing, stepKey: `${g.round}-${g.phase}-${g.turn}` });
  const [peek, setPeek] = usePeek(`${g.round}-${g.status}`);
  const matchOver = g.status === 'match-over';
  const result = g.results.at(-1);
  const submit: Submission = (move) => { void act('move', { move }); };
  const privateClues = g.privateClues;
  const done = new Set(g.posted.map(({ seat }) => seat));
  const progress = publishing ? g.posted.length : submitted;
  useChangeSound(g.posted.length, g.posted.length ? 'paper' : null);
  useChangeSound(submitted, submitted ? 'stamp' : null);
  useChangeSound(`${g.round}-${g.status}`, g.status !== 'playing' ? (result?.success ? 'success' : 'fail') : 'shuffle');

  return <TableLayout mine={t.myTurn} splash={t.splash} className="ac-table"
    top={<>
      <TableTopBar view={view} act={act} round={g.round} rounds={g.config.rounds} over={matchOver}><TableEmotes emotes={emotes} onEmote={onEmote} small /></TableTopBar>
      {playing && <TableBanner t={t} act={act} title={t.myTurn ? '내 차례예요' : `${t.names[g.turn]} 님 차례예요`}
        hint={publishing ? '공개할 단서 하나를 골라요' : '기록이 든 것으로 보이는 상자를 지목해요'} />}
    </>}
    main={<>
      <div className="ac-status">
        <b data-phase={g.phase}>{publishing ? '단서 공개' : '상자 지목'} <span data-progress={progress}>{progress}/{g.roles.length}</span></b>
        <span>원본 공개 <strong data-slots={g.slots}>{g.slots}/{SLOTS}</strong>회 남음</span>
        <span>성공에 필요한 표 <strong>{g.required}</strong></span>
      </div>
      {privateClues && <section className="ac-private" aria-label="내 단서">
        <h2 className="ac-heading">내 단서 <span>{ROLES[g.roles[t.me]]}</span></h2>
        <div className="ac-dossier">
          {(['original', 'summary'] as const).map((kind) => <div key={kind} className="ac-note">
            <b>{kinds[kind]}</b><p data-clue={kind}>{privateClues[kind]}</p>
            {playing && publishing && t.myTurn && <button type="button" className="btn"
              disabled={kind === 'original' && g.slots === 0} onClick={() => submit({ type: 'publish', kind, round: g.round })}>
              {kinds[kind]} 공개하기
            </button>}
          </div>)}
        </div>
        {g.myVote !== null && <p className="small" data-my-vote={g.myVote}>내 선택 · {BOXES[g.myVote].name}</p>}
      </section>}
      <div className="ac-evidence">
        <Suspects key={g.round} game={g} canVote={playing && !publishing && t.myTurn && privateClues !== null} submit={submit} />
        <section className="ac-public ac-cork" aria-label="공개된 단서">
          <h2 className="ac-heading">공개된 단서</h2>
          {g.posted.length ? <ol className="ac-pins">{g.posted.map(({ seat, kind, text }) => <li key={seat} data-posted={seat}>
            <small>{t.names[seat]} · {kinds[kind]}</small><span>{text}</span>
          </li>)}</ol> : <p className="small muted">첫 단서가 공개되면 여기에 보여요.</p>}
        </section>
      </div>
    </>}
    side={<>
      <SeatList t={t} view={view} emotes={emotes} rows={g.roles.map((role, seat) => ({
        seat, accent: seatColor(seat), badge: ROLES[role], score: publishing
          ? done.has(seat) ? '공개함' : '대기' : g.voted[seat] ? '지목함' : '대기',
      }))} />
      <SideNote title="규칙">
        <div>여덟 상자 중 전시 기록이 든 상자 하나를 모두 함께 찾아요</div>
        <div>차례마다 내 단서 둘 중 하나를 공개해요. 원본은 방 전체에서 {SLOTS}번만, 요약은 상자 하나를 지워요</div>
        <div>공개가 끝나면 한 사람씩 몰래 지목해요. 정답 표가 {g.required}표 이상이면 성공이에요</div>
      </SideNote>
    </>}
    overlay={!playing && result && (peek
      ? <button type="button" className="btn primary peek-btn" onClick={() => setPeek(false)}>결과 보기</button>
      : <div className="overlay" role="dialog" aria-modal="true" aria-label="결과">
        <div className="panel sheet ac-result">
          <h2>{result.success ? '기록을 찾았어요!' : '기록을 찾지 못했어요'}</h2>
          <p>정답은 <b data-answer={result.answer}>{BOXES[result.answer].name}</b>이에요. {result.tally[result.answer]}명이 맞혔어요.</p>
          <p className="small">성공 {g.results.filter(({ success }) => success).length}/{g.results.length}판</p>
          <ul className="ac-tally" aria-label="상자별 득표">{BOXES.map(({ box, name }) => <li key={box} data-tally={result.tally[box]}>{name} <b>{result.tally[box]}표</b></li>)}</ul>
          <div className="row">
            <button type="button" className="btn primary grow" onClick={() => matchOver ? act('back') : act('next', { round: g.round, status: g.status })}>
              {matchOver ? '대기실로 돌아가기' : '다음 판 시작하기'}
            </button>
            <button type="button" className="btn" onClick={() => setPeek(true)}>단서 다시 보기</button>
            {matchOver && <button type="button" className="btn ghost" onClick={onLeave}>나가기</button>}
          </div>
        </div>
      </div>)}
  />;
}
