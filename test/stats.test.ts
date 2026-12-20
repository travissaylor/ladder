import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currentStreak, EMPTY_STATS, parseStats, recordSolve } from '../src/core/stats.ts';

const solve = (day: number, steps = 4, par = 4, hints = 0) => ({ day, steps, par, hints });

test('the first solve starts a streak of one', () => {
  const stats = recordSolve(EMPTY_STATS, solve(10));
  assert.deepEqual(stats, {
    solved: 1,
    streak: 1,
    bestStreak: 1,
    lastDay: 10,
    overPar: [1, 0, 0, 0],
    withoutHints: 1,
  });
});

test('solving on consecutive days extends the streak', () => {
  const stats = [10, 11, 12].reduce((s, day) => recordSolve(s, solve(day)), EMPTY_STATS);
  assert.equal(stats.streak, 3);
  assert.equal(stats.bestStreak, 3);
});

test('a missed day restarts the streak but keeps the best one', () => {
  const stats = [10, 11, 12, 14].reduce((s, day) => recordSolve(s, solve(day)), EMPTY_STATS);
  assert.equal(stats.streak, 1);
  assert.equal(stats.bestStreak, 3);
  assert.equal(stats.solved, 4);
});

test('the same day is never counted twice, nor an older day', () => {
  const once = recordSolve(EMPTY_STATS, solve(10));
  assert.equal(recordSolve(once, solve(10)), once);
  assert.equal(recordSolve(once, solve(9)), once);
});

test('steps over par and hint-free solves are tallied', () => {
  let stats = recordSolve(EMPTY_STATS, solve(1, 4, 4, 0));
  stats = recordSolve(stats, solve(2, 5, 4, 1));
  stats = recordSolve(stats, solve(3, 6, 4, 0));
  stats = recordSolve(stats, solve(4, 12, 4, 2));
  assert.deepEqual(stats.overPar, [1, 1, 1, 1]);
  assert.equal(stats.withoutHints, 2);
});

test('the streak shows through the next day, then drops to zero', () => {
  const stats = [10, 11].reduce((s, day) => recordSolve(s, solve(day)), EMPTY_STATS);
  assert.equal(currentStreak(stats, 11), 2);
  assert.equal(currentStreak(stats, 12), 2, 'today is not over yet');
  assert.equal(currentStreak(stats, 13), 0);
  assert.equal(currentStreak(EMPTY_STATS, 1), 0);
});

test('saved statistics survive a round trip and damaged ones reset', () => {
  const stats = [10, 11].reduce((s, day) => recordSolve(s, solve(day, 5, 4, 1)), EMPTY_STATS);
  assert.deepEqual(parseStats(JSON.stringify(stats)), stats);
  assert.equal(parseStats(null), EMPTY_STATS);
  assert.equal(parseStats('{'), EMPTY_STATS);
  assert.equal(parseStats('null'), EMPTY_STATS);
  assert.equal(parseStats(JSON.stringify({ ...stats, streak: -1 })), EMPTY_STATS);
  assert.equal(parseStats(JSON.stringify({ ...stats, overPar: [1, 2] })), EMPTY_STATS);
});
