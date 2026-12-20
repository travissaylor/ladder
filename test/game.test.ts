import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  backspace,
  bestNextStep,
  changedPositions,
  currentWord,
  isSolved,
  newGame,
  restoreGame,
  serializeGame,
  submit,
  takeHint,
  typeLetter,
  undo,
  type GameState,
} from '../src/core/game.ts';
import { buildLexicon, commonSolution, puzzleForDate, type Puzzle } from '../src/core/puzzle.ts';
import { realLexicon, tinyLexicon } from './helpers.ts';

const puzzle: Puzzle = { dateKey: '2026-12-20', number: 1, start: 'cold', end: 'warm', par: 4 };

const type = (state: GameState, word: string) => [...word].reduce(typeLetter, state);
const play = (state: GameState, word: string) => submit(type(state, word), tinyLexicon);
const playAll = (state: GameState, words: string[]) => words.reduce((s, word) => play(s, word).state, state);

test('typing fills the entry up to four letters and ignores anything else', () => {
  let state = type(newGame(puzzle), 'CoR');
  assert.equal(state.entry, 'cor');
  state = type(state, 'dx');
  assert.equal(state.entry, 'cord');
  assert.equal(typeLetter(newGame(puzzle), '1').entry, '');
  assert.equal(typeLetter(newGame(puzzle), 'ab').entry, '');
  assert.equal(backspace(state).entry, 'cor');
  assert.equal(backspace(newGame(puzzle)).entry, '');
});

test('a one-letter change to a real word is accepted and reports the changed letter', () => {
  const { state, outcome } = play(newGame(puzzle), 'cord');
  assert.deepEqual(outcome, { kind: 'accepted', word: 'cord', changed: 2, solved: false });
  assert.deepEqual(state.rungs, ['cord']);
  assert.equal(state.entry, '');
  assert.equal(currentWord(state), 'cord');
});

test('an unfinished word is rejected', () => {
  const { state, outcome } = play(newGame(puzzle), 'cor');
  assert.equal(outcome.kind === 'rejected' && outcome.reason, 'incomplete');
  assert.equal(state.entry, 'cor');
});

test('the same word is rejected as changing no letters', () => {
  const { outcome } = play(newGame(puzzle), 'cold');
  assert.equal(outcome.kind === 'rejected' && outcome.reason, 'same');
});

test('changing two or more letters is rejected, and the message says how many', () => {
  const { state, outcome } = play(newGame(puzzle), 'card');
  assert.equal(outcome.kind === 'rejected' && outcome.reason, 'too-many');
  assert.match(outcome.kind === 'rejected' ? outcome.message : '', /2 letters/);
  assert.deepEqual(state.rungs, []);
  assert.equal(state.entry, 'card', 'the entry stays so it can be corrected');
});

test('a one-letter change that is not a word is rejected', () => {
  const { outcome } = play(newGame(puzzle), 'colz');
  assert.equal(outcome.kind === 'rejected' && outcome.reason, 'not-a-word');
  assert.match(outcome.kind === 'rejected' ? outcome.message : '', /COLZ/);
});

test('an uncommon dictionary word is still accepted', () => {
  const { outcome } = play(playAll(newGame(puzzle), ['cord']), 'corm');
  assert.equal(outcome.kind, 'accepted');
});

test('a word already on the ladder is rejected, including the start word', () => {
  const state = playAll(newGame(puzzle), ['cord', 'word']);
  const again = play(state, 'cord').outcome;
  assert.equal(again.kind === 'rejected' && again.reason, 'repeat');
  const back = play(playAll(newGame(puzzle), ['bold']), 'cold').outcome;
  assert.equal(back.kind === 'rejected' && back.reason, 'repeat');
});

test('reaching the end word solves the game and locks it', () => {
  const state = playAll(newGame(puzzle), ['cord', 'card', 'ward']);
  assert.ok(!isSolved(state));
  const { state: done, outcome } = play(state, 'warm');
  assert.deepEqual(outcome, { kind: 'accepted', word: 'warm', changed: 3, solved: true });
  assert.ok(isSolved(done));
  assert.deepEqual(changedPositions(done), [2, 1, 0, 3]);
  assert.equal(typeLetter(done, 'a'), done);
  assert.equal(backspace(done), done);
  assert.equal(undo(done), done);
  assert.equal(takeHint(done, tinyLexicon).hint, null);
});

test('a route longer than par still solves the puzzle', () => {
  const long = playAll(newGame(puzzle), ['cord', 'corm', 'worm', 'word', 'ward', 'warm']);
  assert.ok(isSolved(long));
  assert.equal(long.rungs.length, 6);
});

test('undo removes the last rung and clears the entry', () => {
  const state = type(playAll(newGame(puzzle), ['cord', 'card']), 'wa');
  const undone = undo(state);
  assert.deepEqual(undone.rungs, ['cord']);
  assert.equal(undone.entry, '');
  assert.deepEqual(undo(undo(undone)).rungs, []);
});

test('the first hint gives the position, the second gives the word, and both count', () => {
  const first = takeHint(newGame(puzzle), tinyLexicon);
  assert.deepEqual(first.hint, { position: 2, word: 'cord' });
  assert.equal(first.state.hints, 1);
  assert.equal(first.state.hintStage, 1);
  assert.equal(first.state.entry, '', 'the first hint does not fill in the word');

  const second = takeHint(first.state, tinyLexicon);
  assert.equal(second.state.hints, 2);
  assert.equal(second.state.entry, 'cord');

  const third = takeHint(backspace(second.state), tinyLexicon);
  assert.equal(third.state.hints, 2, 'asking again on the same rung is free');
  assert.equal(third.state.entry, 'cord');

  const next = submit(third.state, tinyLexicon).state;
  assert.equal(next.hintStage, 0);
  assert.equal(next.hints, 2);
});

test('undo keeps the hint count', () => {
  const hinted = takeHint(playAll(newGame(puzzle), ['cord']), tinyLexicon).state;
  assert.equal(undo(hinted).hints, 1);
  assert.equal(undo(hinted).hintStage, 0);
});

test('hints prefer a common word over an uncommon one of the same length', () => {
  // From cord, "card" and "word" (common) and "corm" (uncommon) are all 3 steps from warm.
  const state = playAll(newGame(puzzle), ['cord']);
  assert.notEqual(bestNextStep(state, tinyLexicon)!.word, 'corm');
});

test('hints take a slightly longer route of common words over a shortcut through a rare word', () => {
  // tack-tace-tare-tire is 3 steps but needs rare words. tack-talk-tale-tile-tire is 4, all common.
  const words = { dictionary: ['tack', 'tace', 'tare', 'tire', 'talk', 'tale', 'tile'], blocked: [] };
  const state = newGame({ ...puzzle, start: 'tack', end: 'tire' });
  const withCommonRoute = buildLexicon({ ...words, common: ['tack', 'tire', 'talk', 'tale', 'tile'] });
  assert.equal(bestNextStep(state, withCommonRoute)!.word, 'talk');
  // With no common route at all, the hint falls back to the shortest route.
  const withoutCommonRoute = buildLexicon({ ...words, common: ['tack', 'tire', 'talk', 'tile'] });
  assert.equal(bestNextStep(state, withoutCommonRoute)!.word, 'tace');
});

test('hints do not send the player on a long detour just to stay on common words', () => {
  // The only common route, tack-back-bark-bare-fare-fire-tire, is 6 steps against 3.
  const lexicon = buildLexicon({
    dictionary: ['tack', 'tace', 'tare', 'tire', 'back', 'bark', 'bare', 'fare', 'fire'],
    common: ['tack', 'tire', 'back', 'bark', 'bare', 'fare', 'fire'],
    blocked: [],
  });
  assert.equal(bestNextStep(newGame({ ...puzzle, start: 'tack', end: 'tire' }), lexicon)!.word, 'tace');
});

test('hints never point back at a word already on the ladder', () => {
  // cold > cord > corm > worm > word: warm is closest through worm, which is used. Go on to ward.
  const state = playAll(newGame(puzzle), ['cord', 'corm', 'worm', 'word']);
  const step = bestNextStep(state, tinyLexicon)!;
  assert.equal(step.word, 'ward');
  assert.equal(submit(type(state, step.word), tinyLexicon).outcome.kind, 'accepted');
});

test('hints never suggest a blocked word, even when it is the only shortcut', () => {
  // tack-tace-tare-tire is the only route. With "tace" blocked there is no hint to give.
  const words = { dictionary: ['tack', 'tace', 'tare', 'tire'], common: ['tack', 'tire'] };
  const state = newGame({ ...puzzle, start: 'tack', end: 'tire' });
  assert.equal(bestNextStep(state, buildLexicon({ ...words, blocked: [] }))!.word, 'tace');
  assert.equal(bestNextStep(state, buildLexicon({ ...words, blocked: ['tace'] })), null);
});

test('when every way forward is used up, the hint is empty and costs nothing', () => {
  // bold only connects to cold, which is already on the ladder.
  const state = playAll(newGame(puzzle), ['bold']);
  const { state: after, hint } = takeHint(state, tinyLexicon);
  assert.equal(hint, null);
  assert.equal(after.hints, 0);
});

test('following hints from the start solves real puzzles in exactly par', () => {
  for (const dateKey of ['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05']) {
    const real = puzzleForDate(realLexicon, dateKey);
    let state = newGame(real);
    for (let i = 0; i < 20 && !isSolved(state); i++) {
      state = takeHint(takeHint(state, realLexicon).state, realLexicon).state;
      state = submit(state, realLexicon).state;
    }
    assert.ok(isSolved(state), dateKey);
    assert.equal(state.rungs.length, real.par, dateKey);
    assert.equal(state.hints, real.par * 2, dateKey);
  }
});

test('the generator solution is accepted step by step by the game', () => {
  const real = puzzleForDate(realLexicon, '2027-06-01');
  const solution = commonSolution(realLexicon, real.start, real.end)!;
  let state = newGame(real);
  for (const word of solution.slice(1)) {
    const result = submit([...word].reduce(typeLetter, state), realLexicon);
    assert.equal(result.outcome.kind, 'accepted');
    state = result.state;
  }
  assert.ok(isSolved(state));
});

test('a saved game is restored exactly', () => {
  const state = takeHint(type(playAll(newGame(puzzle), ['cord', 'card']), 'wa'), tinyLexicon).state;
  assert.deepEqual(restoreGame(serializeGame(state), puzzle, tinyLexicon), state);
  const done = playAll(newGame(puzzle), ['cord', 'card', 'ward', 'warm']);
  const restored = restoreGame(serializeGame(done), puzzle, tinyLexicon)!;
  assert.ok(isSolved(restored));
  assert.deepEqual(restored, done);
});

test('a save from another puzzle or a damaged save is not restored', () => {
  const state = playAll(newGame(puzzle), ['cord']);
  const other: Puzzle = { ...puzzle, end: 'worm' };
  assert.equal(restoreGame(serializeGame(state), other, tinyLexicon), null);
  assert.equal(restoreGame(null, puzzle, tinyLexicon), null);
  assert.equal(restoreGame('not json', puzzle, tinyLexicon), null);
  assert.equal(restoreGame('null', puzzle, tinyLexicon), null);
  const bad = (rungs: unknown) =>
    JSON.stringify({ start: 'cold', end: 'warm', rungs, entry: '', hints: 0, hintStage: 0 });
  assert.equal(restoreGame(bad(['card']), puzzle, tinyLexicon), null, 'two letters changed');
  assert.equal(restoreGame(bad(['colz']), puzzle, tinyLexicon), null, 'not a word');
  assert.equal(restoreGame(bad(['cord', 'cold']), puzzle, tinyLexicon), null, 'repeats a word');
  assert.equal(restoreGame(bad('cord'), puzzle, tinyLexicon), null, 'rungs is not a list');
  assert.equal(restoreGame(bad([7]), puzzle, tinyLexicon), null, 'rung is not text');
});

test('odd values in a save fall back to safe defaults', () => {
  const saved = JSON.stringify({ start: 'cold', end: 'warm', rungs: ['cord'], entry: 'C4', hints: -3, hintStage: 9 });
  const restored = restoreGame(saved, puzzle, tinyLexicon)!;
  assert.deepEqual(restored.rungs, ['cord']);
  assert.equal(restored.entry, '');
  assert.equal(restored.hints, 0);
  assert.equal(restored.hintStage, 0);
});
