import { expect, test } from 'vitest';
import { BOXES, game } from './index';

function seeded(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
}

test.each([10, 11, 12])('%i seats have private clues, a three-use budget, and exact majority scoring', (count) => {
  const rng = seeded(92 + count);
  const state = game.newMatch({ rounds: 2, turnTimerSec: 0 }, count, rng);
  const needed = Math.floor(count / 2) + 1;
  for (let round = 1; round <= 2; round++) {
    expect(new Set(state.dossiers.map(({ role }) => role)).size).toBe(4);
    expect(state.dossiers.every(({ original, summary }) =>
      !original.excludes.includes(state.answer) && !summary.excludes.includes(state.answer))).toBe(true);
    const originals = new Set(state.dossiers.filter(({ role }) => role < 3).map(({ role }) => role));
    expect(originals.size).toBe(3);
    const publicView = game.viewFor(state, -1);
    expect(publicView.privateClues).toBeNull();
    expect(publicView.myVote).toBeNull();
    expect(publicView).not.toHaveProperty('answer');
    expect(publicView).not.toHaveProperty('dossiers');
    expect(publicView).not.toHaveProperty('ballots');
    const first = state.turn;
    expect(game.viewFor(state, first).privateClues?.summary).toBe(state.dossiers[first].summary.text);
    expect(() => game.applyMove(state, first, { type: 'publish', round: round - 1, kind: 'summary' })).toThrow();
    for (let i = 0; i < count; i++) {
      const seat = state.turn;
      if (i === 3) expect(() => game.applyMove(state, seat, { type: 'publish', round, kind: 'original' })).toThrow();
      game.applyMove(state, seat, { type: 'publish', round, kind: i < 3 ? 'original' : 'summary' });
      expect(() => game.applyMove(state, seat, { type: 'publish', round, kind: 'summary' })).toThrow();
    }
    expect(state.phase).toBe('vote');
    expect(state.turn).toBe(first);
    expect(state.slots).toBe(0);
    expect(state.posted).toHaveLength(count);
    for (let i = 0; i < count; i++) {
      const seat = state.turn;
      const box = i < (round === 1 ? needed : needed - 1) ? state.answer : (state.answer + 1) % BOXES.length;
      game.applyMove(state, seat, { type: 'vote', round, box });
      expect(game.viewFor(state, seat).myVote).toBe(box);
      expect(game.viewFor(state, -1).myVote).toBeNull();
      if (i < count - 1) expect(game.viewFor(state, -1).results).toHaveLength(round - 1);
    }
    expect(game.status(state)).toBe(round === 1 ? 'round-over' : 'match-over');
    expect(game.viewFor(state, -1).results.at(-1)).toMatchObject({ answer: state.answer, success: round === 1 });
    expect(game.totals(state)).toEqual(Array(count).fill(1));
    if (round === 1) game.startNextRound(state, rng);
  }
});

test('auto moves complete both phases without a blocked turn', () => {
  expect(() => game.newMatch(game.defaultConfig, 9, seeded(1))).toThrow();
  expect(() => game.newMatch(game.defaultConfig, 13, seeded(1))).toThrow();
  const state = game.newMatch(game.defaultConfig, 12, seeded(2));
  for (let i = 0; i < 24; i++) game.applyMove(state, state.turn, game.autoMove!(state, state.turn));
  expect(game.status(state)).toBe('match-over');
});
