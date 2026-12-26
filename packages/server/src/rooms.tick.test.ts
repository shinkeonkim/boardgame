import { afterEach, describe, expect, it, vi } from 'vitest';
import { crownMarch } from '@bg/crown-march-engine';
import { Rooms } from './rooms';

// 실시간 게임(tickMs·tick): Crown March 규칙에 시계만 붙여 플랫폼 흐름을 본다
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type M = any;
function setup() {
  const ticks: number[] = [];
  const game = { ...crownMarch, tickMs: (m: M) => (m.ticking === false ? 0 : 500), tick: (m: M) => ticks.push((m.clock = (m.clock ?? 0) + 1)) };
  const changes: number[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rooms = new Rooms(game as any, () => changes.push(Date.now()));
  const { room, member: host } = rooms.create('호스트');
  rooms.connect(room, host);
  const { member } = rooms.join(room.code, { name: 'p1' });
  rooms.connect(room, member);
  rooms.start(room, host);
  return { rooms, room, host, member, ticks, changes };
}

describe('실시간 tick', () => {
  afterEach(() => vi.useRealTimers());

  it('tickMs 간격으로 tick 을 부르고 화면에 알린다', () => {
    vi.useFakeTimers();
    const { ticks, changes } = setup();
    vi.advanceTimersByTime(500 * 4 + 10);
    expect(ticks).toEqual([1, 2, 3, 4]);
    expect(changes.length).toBeGreaterThanOrEqual(4);
  });

  it('접속한 사람이 없으면 멈추고, 다시 들어오면 이어 간다', () => {
    vi.useFakeTimers();
    const { rooms, room, host, member, ticks } = setup();
    rooms.disconnect(room, host);
    rooms.disconnect(room, member);
    vi.advanceTimersByTime(5000);
    expect(ticks.length).toBeLessThanOrEqual(1);
    const n = ticks.length;
    rooms.connect(room, host);
    vi.advanceTimersByTime(1010);
    expect(ticks.length).toBeGreaterThan(n);
  });

  it('무중단 배포로 넘기는 동안 멈추고, 무산되면 다시 돈다', () => {
    vi.useFakeTimers();
    const { rooms, ticks } = setup();
    rooms.freezeTimers();
    vi.advanceTimersByTime(3000);
    expect(ticks).toEqual([]);
    rooms.resumeTimers();
    vi.advanceTimersByTime(1010);
    expect(ticks.length).toBe(2);
  });

  it('게임을 멈추거나 방을 닫으면 tick 도 멈춘다 · tickMs 0 이면 돌지 않는다', () => {
    vi.useFakeTimers();
    const a = setup();
    a.rooms.stop(a.room, a.host);
    vi.advanceTimersByTime(3000);
    expect(a.ticks).toEqual([]);
    const b = setup();
    b.rooms.remove(b.room);
    vi.advanceTimersByTime(3000);
    expect(b.ticks).toEqual([]);
    const c = setup();
    vi.advanceTimersByTime(510);
    c.room.match.ticking = false;
    vi.advanceTimersByTime(3000);
    expect(c.ticks).toEqual([1, 2]);
  });
});
