import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseWordList } from '../src/core/wordlist.ts';
import { realData, realLexicon } from './helpers.ts';

test('parseWordList skips comments and blank lines and lowercases', () => {
  assert.deepEqual(parseWordList('# note\r\n\r\nCold\n  warm  \n'), ['cold', 'warm']);
});

for (const [name, words] of Object.entries(realData)) {
  test(`${name} holds unique four-letter lowercase words`, () => {
    assert.ok(words.length > 0);
    for (const word of words) assert.match(word, /^[a-z]{4}$/, `${name}: ${word}`);
    assert.equal(new Set(words).size, words.length, `${name} has duplicates`);
  });
}

test('every common word is accepted as a guess', () => {
  const dictionary = new Set(realData.dictionary);
  for (const word of realData.common) assert.ok(dictionary.has(word), word);
});

test('the lists are big enough to be worth playing', () => {
  assert.ok(realData.dictionary.length > 3500);
  assert.ok(realData.common.length > 800);
  assert.ok(realLexicon.endpoints.length > 600);
});
