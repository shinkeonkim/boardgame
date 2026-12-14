/**
 * 클론다이크 판 하나의 규칙 (순수 함수). 엔진·뷰·봇·화면이 같이 쓴다.
 * 카드: suit 0 ♠ · 1 ♥ · 2 ♦ · 3 ♣ / rank 1(A)~13(K). 기초 더미는 무늬마다 하나(found[suit] = 맨 위 숫자, 0 = 비었음).
 */
export type Card = { id: string; suit: number; rank: number };
/** 일곱 줄의 카드. 뒤집힌 카드는 뷰에서 suit -1 · rank 0 으로 가린다 */
export type TabCard = Card & { up: boolean };
/** 보이는 판: 남은 더미(stock)는 장수만 */
export type BoardView = { tab: TabCard[][]; waste: Card[]; found: number[]; stock: number };
/** 어디로: 't0'~'t6'(일곱 줄) · 'f'(그 무늬 기초 더미) */
export type Target = `t${number}` | 'f';
export type Move =
  | { type: 'draw' }
  | { type: 'move'; card: string; to: Target }
  | { type: 'auto' }
  | { type: 'finish' };

export const TAB = 7;
export const isRed = (suit: number) => suit === 1 || suit === 2;
export const foundTotal = (found: number[]) => found.reduce((a, b) => a + b, 0);

export function newDeck(rng: () => number): Card[] {
  const deck = Array.from({ length: 52 }, (_, i) => ({ id: `${Math.floor(i / 13)}-${(i % 13) + 1}`, suit: Math.floor(i / 13), rank: (i % 13) + 1 }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** 일곱 줄에 1~7장(맨 위만 앞면), 나머지 24장은 더미 */
export function dealBoard(deck: Card[]): { tab: TabCard[][]; stock: Card[]; waste: Card[]; found: number[] } {
  const cards = deck.map((c) => ({ ...c }));
  const tab: TabCard[][] = Array.from({ length: TAB }, () => []);
  for (let row = 0; row < TAB; row++)
    for (let col = row; col < TAB; col++) tab[col].push({ ...cards.shift()!, up: col === row });
  return { tab, stock: cards, waste: [], found: [0, 0, 0, 0] };
}

export const canOnFound = (card: Card, found: number[]) => found[card.suit] === card.rank - 1;
export function canOnTab(card: Card, pile: TabCard[]): boolean {
  const top = pile.at(-1);
  if (!top) return card.rank === 13;
  return top.up && top.rank === card.rank + 1 && isRed(top.suit) !== isRed(card.suit);
}

/** 카드가 지금 어디 있는지 (움직일 수 있는 자리만: 버린 더미 맨 위 · 일곱 줄 앞면 · 기초 더미 맨 위) */
export type Where = { from: 'waste' } | { from: 'tab'; pile: number; index: number } | { from: 'found' };
export function locate(b: BoardView, id: string): Where | null {
  if (b.waste.at(-1)?.id === id) return { from: 'waste' };
  for (let p = 0; p < TAB; p++) {
    const index = b.tab[p].findIndex((c) => c.id === id);
    if (index >= 0) return b.tab[p][index].up ? { from: 'tab', pile: p, index } : null;
  }
  const [suit, rank] = id.split('-').map(Number);
  if (b.found[suit] === rank && rank > 0) return { from: 'found' };
  return null;
}

export const cardOf = (id: string): Card => {
  const [suit, rank] = id.split('-').map(Number);
  return { id, suit, rank };
};

/** 이 카드를 어디에 놓을 수 있는지 (없으면 []) */
export function targetsFor(b: BoardView, id: string): Target[] {
  const where = locate(b, id);
  if (!where) return [];
  const card = cardOf(id);
  const out: Target[] = [];
  const single = where.from !== 'tab' || where.index === b.tab[where.pile].length - 1;
  if (single && where.from !== 'found' && canOnFound(card, b.found)) out.push('f');
  for (let p = 0; p < TAB; p++) {
    if (where.from === 'tab' && where.pile === p) continue;
    if (canOnTab(card, b.tab[p])) out.push(`t${p}`);
  }
  return out;
}

/** 안 되는 이유 (화면 안내·MoveError 문장) — 되면 null */
export function blockReason(b: BoardView, id: string, to: Target): string | null {
  const where = locate(b, id);
  if (!where) return '맨 위 카드나 앞면 카드만 옮길 수 있어요';
  const card = cardOf(id);
  if (to === 'f') {
    if (where.from === 'found') return '이미 기초 더미에 있어요';
    if (where.from === 'tab' && where.index !== b.tab[where.pile].length - 1) return '기초 더미에는 한 장씩만 올려요';
    if (!canOnFound(card, b.found)) return b.found[card.suit] === 0 ? '기초 더미는 A부터 쌓아요' : '기초 더미에는 같은 무늬를 하나 큰 숫자로 쌓아요';
    return null;
  }
  const p = Number(to.slice(1));
  if (!(p >= 0 && p < TAB)) return '그곳에는 놓을 수 없어요';
  if (where.from === 'tab' && where.pile === p) return '같은 줄로는 옮길 수 없어요';
  if (!canOnTab(card, b.tab[p])) return b.tab[p].length ? '색이 다르고 하나 작은 숫자만 이어 놓을 수 있어요' : '빈 줄에는 K만 놓을 수 있어요';
  return null;
}

export const faceDown = (b: BoardView) => b.tab.reduce((n, pile) => n + pile.filter((c) => !c.up).length, 0);

/** 기초 더미로 바로 올릴 수 있는 카드들 (버린 더미 맨 위 · 줄 맨 위) */
export function foundationCandidates(b: BoardView): string[] {
  const tops = [b.waste.at(-1), ...b.tab.map((p) => p.at(-1))].filter((c): c is Card => !!c && (!('up' in c) || (c as TabCard).up));
  return tops.filter((c) => canOnFound(c, b.found)).map((c) => c.id);
}

/** 남은 더미·버린 더미가 비고 모두 앞면이면 남은 카드는 그대로 다 올릴 수 있다 */
export const solvable = (b: BoardView) => b.stock === 0 && b.waste.length === 0 && faceDown(b) === 0;
