/**
 * 트릭 테이블 (공통): 하트에서 다듬은 카드 게임 화면을 다른 트릭 게임도 그대로 쓰게 나눈 조각.
 *
 *   <SeatRing players={4} me={t.me}
 *     seat={(s) => <OppSeat seat={s} name={t.names[s]} count={g.counts[s]} acting={g.turn === s} emote={bySeat.get(s)} flipKey={…}>{팀·점수 등}</OppSeat>}
 *     center={<TrickFelt plays={g.trick} names={t.names} me={t.me} empty="…" winner={…} flipKey={…} />}
 *     bottom={<FanHand cards={hand} head={…} can={(c) => …} onPlay={…} flipKey={…} />} />
 *
 * 카드 id가 손패 → 펠트 → 이긴 사람 자리로 이어지게 flipKey(판 번호 등)를 같은 값으로 넘긴다.
 */
import { useRef, useState, type ReactNode } from 'react';
import type { EmoteEvent } from '@bg/core';
import { CardBack, EmoteBubble, PlayingCard, SeatDot } from '@bg/ui';

type Card = Parameters<typeof PlayingCard>[0]['card'] & { id: string };
type Play = { seat: number; card: Card };

/** 다른 사람 자리: 이름 · 뒷면 카드 묶음 · 아래 줄(팀·점수 등) */
export function OppSeat({ seat, name, count, acting, emote, flipKey, children }: {
  seat: number; name: string; count: number; acting?: boolean; emote?: EmoteEvent; flipKey: string; children?: ReactNode;
}) {
  return (
    <div className={`tt-opp ${acting ? 'acting' : ''}`} data-tt-seat={seat}>
      <div className="tt-opp-head">
        <SeatDot seat={seat} size={10} /> <b>{name}</b>
        <EmoteBubble e={emote} />
      </div>
      <div className="tt-opp-cards" aria-label={`카드 ${count}장`}>
        {Array.from({ length: Math.min(count, 13) }, (_, i) => (
          <CardBack key={i} size="sm" flip={`${flipKey}-b${seat}-${i}`} flipFrom=".tt-felt" />
        ))}
        {count === 0 && <span className="tt-opp-none small">카드 없음</span>}
      </div>
      {children && <div className="tt-opp-foot small">{children}</div>}
    </div>
  );
}

/** 가운데 펠트: 이번 묶음에 나온 카드 (누가 냈는지 아래에) */
export function TrickFelt({ plays, names, me, empty, winner, flipKey, label = '이번 묶음', top, children, className = '' }: {
  plays: Play[]; names: string[]; me: number; empty: ReactNode; winner?: number | null; flipKey: string;
  label?: string; top?: ReactNode; children?: ReactNode; className?: string;
}) {
  return (
    <section className={`tt-felt ${className}`} aria-label={label}>
      {top && <div className="tt-felt-top">{top}</div>}
      <div className="tt-center" aria-live="polite">
        {plays.length === 0 && <span className="tt-empty small">{empty}</span>}
        {plays.map((p, i) => (
          <div key={p.card.id} className={`tt-play ${winner === p.seat ? 'won' : ''}`} style={{ ['--i' as string]: i - (plays.length - 1) / 2 }}>
            <PlayingCard card={p.card} size="md" flip={`${flipKey}-${p.card.id}`} />
            <span className="tt-play-name small">
              <SeatDot seat={p.seat} size={8} /> {p.seat === me ? '나' : names[p.seat]}
            </span>
          </div>
        ))}
      </div>
      {children}
    </section>
  );
}

/**
 * 내 손패: 겹친 부채 (몇 장이든 한 줄). 터치는 한 번 눌러 들어 올리고 한 번 더 눌러 낸다.
 * can(card): 지금 낼 수 있는지 · onPlay: 누름 (낼 수 없는 카드도 불러 이유를 알려 줄 수 있게)
 */
export function FanHand({ cards, head, can, onPlay, picked = [], flipKey, label = '내 손패', className = '' }: {
  cards: Card[]; head: ReactNode; can: (card: Card) => boolean; onPlay: (card: Card) => void;
  picked?: string[]; flipKey: string; label?: string; className?: string;
}) {
  const touch = useRef(false);
  const [armed, setArmed] = useState<string | null>(null);
  const press = (card: Card) => {
    if (can(card) && touch.current && armed !== card.id) return setArmed(card.id);
    setArmed(null);
    onPlay(card);
  };
  return (
    <section className={`hand-panel tt-hand-panel ${className}`} aria-label={label}>
      <div className="hand-panel-head small">{head}</div>
      <div className="tt-hand" onPointerDown={(e) => (touch.current = e.pointerType !== 'mouse')}>
        {cards.map((card, i) => {
          const ok = can(card);
          return (
            <span key={card.id} className={`tt-slot ${picked.includes(card.id) || armed === card.id ? 'picked' : ''}`}
              style={{ ['--i' as string]: i, ['--n' as string]: cards.length }}>
              <PlayingCard card={card} size="md" playable={ok} className={ok ? '' : 'dim'} onClick={() => press(card)}
                flip={`${flipKey}-${card.id}`} flipFrom=".tt-felt" />
            </span>
          );
        })}
      </div>
    </section>
  );
}
