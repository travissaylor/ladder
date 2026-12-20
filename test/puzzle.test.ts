import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, FIRST_DATE_KEY } from '../src/core/dates.ts';
import { changedIndex, distancesFrom } from '../src/core/graph.ts';
import { buildLexicon, commonSolution, MAX_PAR, MIN_PAR, puzzleForDate } from '../src/core/puzzle.ts';
import { realData, realLexicon } from './helpers.ts';

// Two years of daily puzzles, checked one by one.
const DAYS = 730;
const puzzles = Array.from({ length: DAYS }, (_, i) => puzzleForDate(realLexicon, addDays(FIRST_DATE_KEY, i)));
const blocked = new Set(realData.blocked);
const common = new Set(realData.common);

test('the same date always gives the same puzzle', () => {
  for (const dateKey of ['2026-12-20', '2027-02-28', '2028-02-29', '2031-07-04']) {
    assert.deepEqual(puzzleForDate(realLexicon, dateKey), puzzleForDate(realLexicon, dateKey));
  }
});

test('the puzzle does not depend on the order of the word lists', () => {
  const reversed = buildLexicon({
    dictionary: [...realData.dictionary].reverse(),
    common: [...realData.common].reverse(),
    blocked: realData.blocked,
  });
  for (let i = 0; i < 60; i++) {
    const dateKey = addDays(FIRST_DATE_KEY, i * 7);
    assert.deepEqual(puzzleForDate(reversed, dateKey), puzzleForDate(realLexicon, dateKey));
  }
});

test('puzzle numbers count up from 1 on the first date', () => {
  assert.equal(puzzles[0]!.number, 1);
  assert.equal(puzzles[0]!.dateKey, FIRST_DATE_KEY);
  assert.equal(puzzles[DAYS - 1]!.number, DAYS);
});

test('par is the true shortest path through the whole dictionary', () => {
  const { graph } = realLexicon;
  for (const puzzle of puzzles) {
    const dist = distancesFrom(graph, graph.indexOf.get(puzzle.start)!);
    assert.equal(dist[graph.indexOf.get(puzzle.end)!], puzzle.par, puzzle.dateKey);
  }
});

test('par stays within the intended range and uses all of it', () => {
  for (const puzzle of puzzles) {
    assert.ok(puzzle.par >= MIN_PAR && puzzle.par <= MAX_PAR, `${puzzle.dateKey} par ${puzzle.par}`);
  }
  const seen = new Set(puzzles.map((puzzle) => puzzle.par));
  assert.deepEqual([...seen].sort(), [3, 4, 5]);
});

test('every puzzle has a par-length solution made of common, unblocked words', () => {
  for (const puzzle of puzzles) {
    const solution = commonSolution(realLexicon, puzzle.start, puzzle.end);
    assert.ok(solution, `${puzzle.dateKey} has no common solution`);
    assert.equal(solution.length - 1, puzzle.par, puzzle.dateKey);
    assert.equal(solution[0], puzzle.start);
    assert.equal(solution[solution.length - 1], puzzle.end);
    for (let i = 1; i < solution.length; i++) {
      assert.notEqual(changedIndex(solution[i - 1]!, solution[i]!), -1, `${puzzle.dateKey} step ${i}`);
    }
    for (const word of solution) {
      assert.ok(common.has(word), `${puzzle.dateKey} uses an uncommon word`);
      assert.ok(!blocked.has(word), `${puzzle.dateKey} uses a blocked word`);
    }
  }
});

test('start and end words are common, unblocked and not plain plurals', () => {
  for (const puzzle of puzzles) {
    for (const word of [puzzle.start, puzzle.end]) {
      assert.match(word, /^[a-z]{4}$/);
      assert.ok(common.has(word) && !blocked.has(word), puzzle.dateKey);
      assert.ok(!word.endsWith('s') || /(ss|us|is)$/.test(word), puzzle.dateKey);
    }
    assert.notEqual(puzzle.start, puzzle.end);
  }
});

test('puzzles vary from day to day', () => {
  const pairs = new Set(puzzles.map((puzzle) => `${puzzle.start}-${puzzle.end}`));
  assert.ok(pairs.size >= DAYS - 5, `only ${pairs.size} distinct puzzles in ${DAYS} days`);
  for (let i = 1; i < DAYS; i++) {
    assert.notEqual(puzzles[i]!.start, puzzles[i - 1]!.start, `${puzzles[i]!.dateKey} repeats a start word`);
  }
});

test('blocked words are kept out of solutions even when the dictionary has them', () => {
  // cold-cord-card-ward-warm is the only route.
  const data = {
    dictionary: ['cold', 'cord', 'card', 'ward', 'warm'],
    common: ['cold', 'cord', 'card', 'ward', 'warm'],
    blocked: ['card'],
  };
  assert.equal(commonSolution(buildLexicon(data), 'cold', 'warm'), null);
  assert.deepEqual(commonSolution(buildLexicon({ ...data, blocked: [] }), 'cold', 'warm'), [
    'cold',
    'cord',
    'card',
    'ward',
    'warm',
  ]);
});

test('a puzzle is refused when its only shortest route needs an uncommon word', () => {
  // cold-cord-corm-worm is 3 steps, but corm is not common, and there is no other route.
  const lexicon = buildLexicon({
    dictionary: ['cold', 'cord', 'corm', 'worm'],
    common: ['cold', 'cord', 'worm'],
    blocked: [],
  });
  assert.throws(() => puzzleForDate(lexicon, FIRST_DATE_KEY), /no valid puzzle/);
});
