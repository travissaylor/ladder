// Rebuilds data/dictionary.txt and data/common.txt from the upstream word lists.
// Usage: node scripts/make-wordlists.mjs <path/to/enable1.txt> <path/to/scowl/final>
// See data/SOURCES.md for where to download the inputs and their licences.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [enablePath, scowlFinal] = process.argv.slice(2);
if (!enablePath || !scowlFinal) {
  console.error('Usage: node scripts/make-wordlists.mjs <enable1.txt> <scowl/final>');
  process.exit(1);
}

const WORD = /^[a-z]{4}$/;
const fourLetter = (path) =>
  readFileSync(path, 'latin1')
    .split(/\r?\n/)
    .filter((line) => WORD.test(line));

// SCOWL sizes 10 and 20 are its most common words.
const COMMON_SIZES = ['10', '20'];
// Sizes up to 35 are still everyday vocabulary, so guesses from them are always accepted.
const ACCEPTED_SIZES = ['10', '20', '35'];
const scowl = (sizes) =>
  sizes.flatMap((size) =>
    ['english-words', 'american-words'].flatMap((name) => fourLetter(join(scowlFinal, `${name}.${size}`))),
  );

const common = [...new Set(scowl(COMMON_SIZES))].sort();
const dictionary = [...new Set([...fourLetter(enablePath), ...scowl(ACCEPTED_SIZES)])].sort();

const write = (name, words) => writeFileSync(new URL(`../data/${name}`, import.meta.url), `${words.join('\n')}\n`);
write('common.txt', common);
write('dictionary.txt', dictionary);
console.log(`common.txt: ${common.length} words, dictionary.txt: ${dictionary.length} words`);
