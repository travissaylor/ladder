/** Daily puzzle generation: a date seeds the choice of a start word and an end word. */
import { buildGraph, distancesFrom, shortestPath, type WordGraph } from './graph.ts';
import { dayNumber } from './dates.ts';
import { randomInt, seededRandom, shuffled } from './rng.ts';

export interface WordData {
  /** Every word accepted as a guess. */
  dictionary: readonly string[];
  /** Common, everyday words. Puzzles start, end and can be solved within these. */
  common: readonly string[];
  /** Words kept out of puzzles (offensive or awkward). */
  blocked: readonly string[];
}

export interface Lexicon {
  readonly graph: WordGraph;
  /** Flag per node: common and not blocked, so usable in the guaranteed solution. */
  readonly isCommon: Uint8Array;
  /** Flag per node: on the blocklist, so never suggested by a hint. */
  readonly isBlocked: Uint8Array;
  /** Node ids that may be a start or an end word. */
  readonly endpoints: readonly number[];
}

export interface Puzzle {
  readonly dateKey: string;
  /** 1 on the first day, counting up by one per day. */
  readonly number: number;
  readonly start: string;
  readonly end: string;
  /** Fewest steps from start to end using any accepted word. */
  readonly par: number;
}

export const MIN_PAR = 3;
export const MAX_PAR = 5;

/** Bump to reshuffle every future puzzle. */
const SEED_PREFIX = 'ladder-v1';

/** Plurals and verb forms such as "cats" or "runs" make dull start and end words. */
function looksInflected(word: string): boolean {
  return word.endsWith('s') && !/(ss|us|is)$/.test(word);
}

export function buildLexicon(data: WordData): Lexicon {
  const graph = buildGraph([...data.dictionary, ...data.common]);
  const blocked = new Set(data.blocked);
  const isCommon = new Uint8Array(graph.words.length);
  const isBlocked = Uint8Array.from(graph.words, (word) => (blocked.has(word) ? 1 : 0));
  const endpoints: number[] = [];
  for (const word of new Set(data.common)) {
    if (blocked.has(word)) continue;
    const id = graph.indexOf.get(word)!;
    isCommon[id] = 1;
    if (!looksInflected(word)) endpoints.push(id);
  }
  endpoints.sort((a, b) => a - b);
  return { graph, isCommon, isBlocked, endpoints };
}

export function isWord(lexicon: Lexicon, word: string): boolean {
  return lexicon.graph.indexOf.has(word);
}

/**
 * The puzzle for a local calendar date ("YYYY-MM-DD"). Deterministic: the same date and
 * word lists always give the same puzzle.
 *
 * An end word qualifies only if its distance from the start is the same whether the search
 * may use the whole dictionary or only common words. So par is the true shortest path, and
 * at least one shortest solution uses common words only.
 */
export function puzzleForDate(lexicon: Lexicon, dateKey: string): Puzzle {
  const { graph, isCommon, endpoints } = lexicon;
  const number = dayNumber(dateKey);
  const random = seededRandom(`${SEED_PREFIX}:${dateKey}`);
  const pars = shuffled(PAR_WEIGHTS, random);

  for (const start of [rotatingStart(endpoints, number), ...shuffled(endpoints, random)]) {
    const viaAnyWord = distancesFrom(graph, start);
    const viaCommonWords = distancesFrom(graph, start, isCommon);
    for (const par of pars) {
      const ends = endpoints.filter((end) => viaAnyWord[end] === par && viaCommonWords[end] === par);
      if (ends.length === 0) continue;
      const end = ends[randomInt(random, ends.length)]!;
      return { dateKey, number, start: graph.words[start]!, end: graph.words[end]!, par };
    }
  }
  throw new Error('The word list has no valid puzzle.');
}

/**
 * The first start word to try for a day. Days walk through a shuffled copy of the word list,
 * so a start word does not come round again until the list is used up. Words that cannot
 * start a puzzle are skipped by the caller, which then falls back to a date-seeded pick.
 */
function rotatingStart(endpoints: readonly number[], number: number): number {
  const position = number - 1;
  const lap = Math.floor(position / endpoints.length);
  const order = shuffled(endpoints, seededRandom(`${SEED_PREFIX}:lap:${lap}`));
  return order[position - lap * endpoints.length]!;
}

/** Par values listed once per share of days: mostly 4, sometimes 3 or 5. */
const PAR_WEIGHTS: readonly number[] = [3, 3, 4, 4, 4, 4, 5];

/** A shortest solution that uses common words only, as a list of words from start to end. */
export function commonSolution(lexicon: Lexicon, start: string, end: string): string[] | null {
  const { graph, isCommon } = lexicon;
  const from = graph.indexOf.get(start);
  const to = graph.indexOf.get(end);
  if (from === undefined || to === undefined) return null;
  return shortestPath(graph, from, to, isCommon)?.map((id) => graph.words[id]!) ?? null;
}
