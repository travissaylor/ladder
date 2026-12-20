import { readFileSync } from 'node:fs';
import { buildLexicon, type Lexicon, type WordData } from '../src/core/puzzle.ts';
import { parseWordList } from '../src/core/wordlist.ts';

const read = (name: string) => parseWordList(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));

/** The real word lists the site ships with. */
export const realData: WordData = {
  dictionary: read('dictionary.txt'),
  common: read('common.txt'),
  blocked: read('blocklist.txt'),
};

export const realLexicon: Lexicon = buildLexicon(realData);

/** A tiny hand-made lexicon for rule tests: cold-cord-card-ward-warm plus a few extras. */
export const tinyData: WordData = {
  dictionary: ['cold', 'cord', 'card', 'ward', 'warm', 'word', 'worm', 'corm', 'bold', 'zzzz'],
  common: ['cold', 'cord', 'card', 'ward', 'warm', 'word', 'worm', 'bold'],
  blocked: [],
};

export const tinyLexicon: Lexicon = buildLexicon(tinyData);
