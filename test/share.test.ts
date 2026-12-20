import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSolved, newGame, submit, typeLetter } from '../src/core/game.ts';
import { commonSolution, puzzleForDate } from '../src/core/puzzle.ts';
import { hintSummary, shareText, verdict } from '../src/core/share.ts';
import { realLexicon } from './helpers.ts';

const url = 'https://example.test/ladder/';

test('a par solve gets a star', () => {
  assert.equal(
    shareText({ number: 12, steps: 4, par: 4, hints: 0 }, url),
    ['Ladder #12', '🟦🟦🟦🟦 4 steps (par 4) ⭐', '💡 No hints', url].join('\n'),
  );
});

test('extra steps and hints are shown', () => {
  assert.equal(
    shareText({ number: 3, steps: 6, par: 4, hints: 1 }, url),
    ['Ladder #3', '🟦🟦🟦🟦🟧🟧 6 steps (par 4)', '💡 1 hint', url].join('\n'),
  );
});

test('a very long ladder is cut short', () => {
  const text = shareText({ number: 3, steps: 30, par: 3, hints: 4 }, url);
  assert.match(text, /^🟦🟦🟦🟧{9}… 30 steps \(par 3\)$/mu);
});

test('verdict and hint summary read naturally', () => {
  assert.equal(verdict({ number: 1, steps: 4, par: 4, hints: 0 }), 'Perfect. Par with no hints.');
  assert.equal(verdict({ number: 1, steps: 4, par: 4, hints: 2 }), 'On par.');
  assert.equal(verdict({ number: 1, steps: 5, par: 4, hints: 0 }), '1 step over par.');
  assert.equal(verdict({ number: 1, steps: 7, par: 4, hints: 0 }), '3 steps over par.');
  assert.equal(hintSummary(0), 'No hints');
  assert.equal(hintSummary(2), '2 hints');
});

test('the shared text never contains a word from the solved ladder', () => {
  for (const dateKey of ['2027-04-01', '2027-04-02', '2027-04-03']) {
    const puzzle = puzzleForDate(realLexicon, dateKey);
    let state = newGame(puzzle);
    for (const word of commonSolution(realLexicon, puzzle.start, puzzle.end)!.slice(1)) {
      state = submit([...word].reduce(typeLetter, state), realLexicon).state;
    }
    assert.ok(isSolved(state));
    const text = shareText({ number: puzzle.number, steps: state.rungs.length, par: puzzle.par, hints: 0 }, url);
    const body = text.replace(url, '').toLowerCase();
    for (const word of [puzzle.start, ...state.rungs]) {
      assert.ok(!body.includes(word), `${dateKey} leaks a word`);
    }
  }
});
