/**
 * 트릭 테이킹 공통 부품 (하트·궤도 임무 등): 낸 무늬 따르기, 트릭 승자, 카드 세기.
 * 카드 모양은 트럼프 카드와 같다 — suit: 0 ♠ · 1 ♥ · 2 ♦ · 3 ♣ (게임마다 다른 무늬 수도 됨), rank: 숫자.
 * 「높이」는 게임이 정함 (트럼프는 A=1 을 14로 보는 aceHigh).
 */
export interface TrickCard {
  id: string;
  suit: number;
  rank: number;
}
export interface TrickPlay<C extends TrickCard = TrickCard> {
  seat: number;
  card: C;
}

/** A(1)를 가장 높게 */
export const aceHigh = (c: TrickCard) => (c.rank === 1 ? 14 : c.rank);

/** 낸 무늬(led)를 따라야 함: 그 무늬가 있으면 그것만, 없으면 아무거나 */
export function followSuit<C extends TrickCard>(hand: C[], led: number | null): C[] {
  if (led === null) return hand;
  const same = hand.filter((c) => c.suit === led);
  return same.length ? same : hand;
}

/** 트릭 승자: 으뜸 무늬(trump)가 있으면 가장 높은 으뜸, 없으면 처음 낸 무늬 중 가장 높은 카드 */
export function trickWinner<C extends TrickCard>(plays: TrickPlay<C>[], trump: number | null = null, value: (c: C) => number = aceHigh): number {
  if (!plays.length) throw new Error('빈 트릭');
  const led = plays[0].card.suit;
  let best = plays[0];
  for (const p of plays.slice(1)) {
    const a = best.card;
    const b = p.card;
    const bTrump = trump !== null && b.suit === trump;
    const aTrump = trump !== null && a.suit === trump;
    if (bTrump && !aTrump) best = p;
    else if (b.suit === a.suit && value(b) > value(a)) best = p;
    else if (!aTrump && !bTrump && b.suit === led && a.suit !== led) best = p;
  }
  return best.seat;
}

/** 손패 정렬: 무늬별로 모으고 높은 순 (화면용) */
export function sortHand<C extends TrickCard>(hand: C[], suitOrder: number[] = [0, 1, 3, 2], value: (c: C) => number = aceHigh): C[] {
  return [...hand].sort((a, b) => suitOrder.indexOf(a.suit) - suitOrder.indexOf(b.suit) || value(b) - value(a));
}

/** 다음 좌석 (시계 방향) */
export const nextSeat = (seat: number, players: number, step = 1) => (((seat + step) % players) + players) % players;

/**
 * 트릭 게임 봇의 카드 점수 (공통): 「이 트릭을 이기고 싶은가」만 게임이 정하면 어떤 카드가 좋은지 매긴다.
 *  - 이기고 싶을 때: 이길 수 있으면 가장 싼 이기는 카드, 못 이기면 가장 약한 카드를 버림(으뜸패·점수 카드는 아낌)
 *  - 지고 싶을 때: 지는 카드 중 가장 센 것, 질 수 없으면 마지막이면 가장 센 것(어차피 이김)·아니면 가장 약한 것
 *  - smart(어려움 이상): 같은 편이 이기고 있으면 낮게(점수 카드는 같은 편에 몰아줌), 으뜸패가 많으면 으뜸패로 먼저 냄,
 *    둘째 자리는 낮게(셋째·넷째가 남아 있으니)
 */
export interface TrickBotInput<C extends TrickCard> {
  seat: number;
  players: number;
  hand: C[];
  legal: C[];
  trick: TrickPlay<C>[];
  winnerOf(plays: TrickPlay<C>[]): number;
  /** 카드 세기 (으뜸패면 더 크게) */
  strength(c: C): number;
  isTrump(c: C): boolean;
  want: 'win' | 'lose';
  partner?(seat: number): boolean;
  points?(c: C): number;
  smart: boolean;
}
export function trickCardScores<C extends TrickCard>(i: TrickBotInput<C>): { card: C; score: number }[] {
  const pts = i.points ?? (() => 0);
  const trumps = i.hand.filter(i.isTrump).length;
  const suitLen = (c: C) => i.hand.filter((x) => x.suit === c.suit).length;
  if (!i.trick.length) {
    return i.legal.map((c) => {
      const s = i.strength(c);
      if (i.want === 'lose') return { card: c, score: 50 - s - (i.isTrump(c) ? 20 : 0) };
      if (i.isTrump(c)) return { card: c, score: i.smart && trumps * 2 >= i.hand.length ? 45 + s : 5 + s * 0.3 };
      // 높은 카드로 먼저 (어려움은 긴 무늬의 높은 카드를 더: 상대가 그 무늬로 버티기 어려움)
      return { card: c, score: 20 + s + (i.smart ? suitLen(c) : 0) };
    });
  }
  const current = i.winnerOf(i.trick);
  const partnerWinning = !!i.partner?.(current) && current !== i.seat;
  const last = i.trick.length === i.players - 1;
  const trickPts = i.trick.reduce((a, p) => a + pts(p.card), 0);
  return i.legal.map((c) => {
    const s = i.strength(c);
    const wins = i.winnerOf([...i.trick, { seat: i.seat, card: c }]) === i.seat;
    if (i.want === 'win') {
      if (partnerWinning && (last || i.smart)) {
        // 같은 편이 가져감: 낮은 카드, 점수 카드는 몰아줌
        return { card: c, score: 60 - s + pts(c) * 6 - (wins ? 10 : 0) };
      }
      if (wins) {
        let score = 100 - s + trickPts * 2;
        if (i.smart && i.trick.length === 1 && !last && !trickPts && !i.isTrump(c) && i.players >= 4) score -= 45; // 둘째 자리는 낮게
        return { card: c, score };
      }
      return { card: c, score: 40 - s - (i.isTrump(c) ? 15 : 0) - pts(c) * 4 };
    }
    if (!wins) return { card: c, score: 60 + s };
    return { card: c, score: last ? 30 + s : 30 - s };
  });
}
