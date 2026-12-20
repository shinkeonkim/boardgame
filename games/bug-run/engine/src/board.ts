/**
 * 벌레 몰이 판: 8×8 칸, 네 귀퉁이 칸이 함정, 칸 사이 꼭짓점에 돌림문 16개.
 * 벌레는 정해진 규칙(앞 → 옆(오른쪽·왼쪽 번갈아) → 뒤)으로 기어가므로 갈 길을 미리 계산할 수 있다.
 */
export const N = 8;
/** 0 위 · 1 오른쪽 · 2 아래 · 3 왼쪽 */
export type Dir = 0 | 1 | 2 | 3;
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;

export type Mark = 'circle' | 'triangle' | 'square' | 'diamond';
export const MARKS: Mark[] = ['circle', 'triangle', 'square', 'diamond'];
export const MARK_NAMES: Record<Mark, string> = { circle: '동그라미', triangle: '세모', square: '네모', diamond: '마름모' };
export const MARK_GLYPH: Record<Mark, string> = { circle: '●', triangle: '▲', square: '■', diamond: '◆' };
/** 주사위 여섯 면: 무늬 넷 + 아무 문 둘 */
export type Face = Mark | 'any';
export const FACES: Face[] = ['circle', 'triangle', 'square', 'diamond', 'any', 'any'];

/** 문 모양: ㄱ자(날개 2개, 꺾임) · ㅡ자(날개 2개, 일자) · ㅗ자(날개 3개) */
export type Shape = 'L' | 'I' | 'T';
export type Gate = { x: number; y: number; shape: Shape; mark: Mark; rot: number };

/** 귀퉁이 칸: 0 왼쪽 위 · 1 오른쪽 위 · 2 오른쪽 아래 · 3 왼쪽 아래 */
export const CORNERS: [number, number][] = [[0, 0], [N - 1, 0], [N - 1, N - 1], [0, N - 1]];
/** 인원별로 맡는 귀퉁이 (2명은 마주 보게) */
export const SEAT_CORNERS: Record<number, number[]> = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };

/**
 * 문 16개의 자리 · 모양 · 무늬. 판을 시계 방향으로 90° 돌리면 (x, y) → (8 - y, x), 무늬는 ● → ▲ → ■ → ◆ 로 바뀐다.
 * 그래서 무늬마다 귀퉁이 1 · 가장자리 2 · 가운데 1개이고, 어느 함정에도 유리하지 않다.
 */
export const LAYOUT: Omit<Gate, 'rot'>[] = [
  { x: 1, y: 1, shape: 'L', mark: 'circle' }, { x: 7, y: 1, shape: 'L', mark: 'triangle' },
  { x: 7, y: 7, shape: 'L', mark: 'square' }, { x: 1, y: 7, shape: 'L', mark: 'diamond' },
  { x: 3, y: 1, shape: 'I', mark: 'square' }, { x: 5, y: 1, shape: 'I', mark: 'diamond' },
  { x: 7, y: 3, shape: 'I', mark: 'diamond' }, { x: 7, y: 5, shape: 'I', mark: 'circle' },
  { x: 5, y: 7, shape: 'I', mark: 'circle' }, { x: 3, y: 7, shape: 'I', mark: 'triangle' },
  { x: 1, y: 5, shape: 'I', mark: 'triangle' }, { x: 1, y: 3, shape: 'I', mark: 'square' },
  { x: 3, y: 3, shape: 'T', mark: 'square' }, { x: 5, y: 3, shape: 'T', mark: 'diamond' },
  { x: 5, y: 5, shape: 'T', mark: 'circle' }, { x: 3, y: 5, shape: 'T', mark: 'triangle' },
];

const BASE_ARMS: Record<Shape, Dir[]> = { L: [0, 1], I: [0, 2], T: [1, 2, 3] };
/** 문 날개가 뻗은 방향들 */
export const armsOf = (g: Pick<Gate, 'shape' | 'rot'>): Dir[] => BASE_ARMS[g.shape].map((d) => ((d + g.rot) % 4) as Dir);
/** 이 문 모양에서 서로 다른 방향 수 (ㅡ자는 두 가지뿐) */
export const turnsOf = (shape: Shape) => (shape === 'I' ? 2 : 4);

/** 칸 경계 한 마디의 이름: v{x},{y} = x 줄의 세로 마디(y 칸 옆) · h{x},{y} = y 줄의 가로 마디(x 칸 위아래) */
const segOfArm = (vx: number, vy: number, d: Dir) =>
  d === 0 ? `v${vx},${vy - 1}` : d === 2 ? `v${vx},${vy}` : d === 1 ? `h${vx},${vy}` : `h${vx - 1},${vy}`;
const segOfStep = (x: number, y: number, d: Dir) =>
  d === 0 ? `h${x},${y}` : d === 2 ? `h${x},${y + 1}` : d === 1 ? `v${x + 1},${y}` : `v${x},${y}`;

export function walls(gates: readonly Gate[]): Set<string> {
  const out = new Set<string>();
  for (const g of gates) for (const d of armsOf(g)) out.add(segOfArm(g.x, g.y, d));
  return out;
}

export type Bug = { x: number; y: number; d: Dir; /** 옆으로 꺾을 때 먼저 해 볼 쪽: 1 오른쪽 · -1 왼쪽 */ pref: 1 | -1 };
export type Step = { x: number; y: number; d: Dir };
export type Crawl = { path: Step[]; bug: Bug; /** 빠진 귀퉁이 (없으면 null) */ corner: number | null };

export const cornerAt = (x: number, y: number) => CORNERS.findIndex(([cx, cy]) => cx === x && cy === y);

/**
 * 벌레가 steps 칸 기어간다. owners[귀퉁이] = 함정 주인 좌석(-1이면 막힌 칸).
 * 앞이 막히면 pref 쪽 → 반대쪽 → 뒤 순서로 해 보고, 옆으로 꺾으면 다음 pref 를 바꾼다.
 * 열린 함정 칸에 들어가면 거기서 멈춘다.
 */
export function crawl(gates: readonly Gate[], owners: readonly number[], start: Bug, steps: number): Crawl {
  const wall = walls(gates);
  const open = (x: number, y: number, d: Dir) => {
    const nx = x + DX[d];
    const ny = y + DY[d];
    if (nx < 0 || ny < 0 || nx >= N || ny >= N) return false;
    if (wall.has(segOfStep(x, y, d))) return false;
    const c = cornerAt(nx, ny);
    return c < 0 || owners[c] >= 0;
  };
  let { x, y, d, pref } = start;
  const path: Step[] = [];
  for (let i = 0; i < steps; i++) {
    const side = ((d + pref + 4) % 4) as Dir;
    const other = ((d - pref + 4) % 4) as Dir;
    const back = ((d + 2) % 4) as Dir;
    const next = [d, side, other, back].find((c) => open(x, y, c));
    if (next === undefined) {
      path.push({ x, y, d });
      continue;
    }
    if (next === side || next === other) pref = (pref === 1 ? -1 : 1);
    d = next;
    x += DX[d];
    y += DY[d];
    path.push({ x, y, d });
    const c = cornerAt(x, y);
    if (c >= 0) return { path, bug: { x, y, d, pref }, corner: c };
  }
  return { path, bug: { x, y, d, pref }, corner: null };
}

/** 문 하나를 dir(1 시계 · -1 반시계)로 90° 돌린 새 문 목록 */
export const rotated = (gates: readonly Gate[], i: number, dir: 1 | -1): Gate[] =>
  gates.map((g, k) => (k === i ? { ...g, rot: (g.rot + dir + 4) % 4 } : g));

/** 이 주사위 면으로 돌릴 수 있는 문 번호들 */
export const gatesFor = (gates: readonly Gate[], face: Face | null) =>
  face ? gates.flatMap((g, i) => (face === 'any' || g.mark === face ? [i] : [])) : [];
