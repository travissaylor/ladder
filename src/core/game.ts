/** The rules of one game, as pure functions over an immutable state. No DOM, no storage. */
import { changedIndex, countDifferences, distancesFrom } from './graph.ts';
import { isWord, type Lexicon, type Puzzle } from './puzzle.ts';

export interface GameState {
  readonly dateKey: string;
  readonly start: string;
  readonly end: string;
  readonly par: number;
  /** Accepted words after the start word, in order. */
  readonly rungs: readonly string[];
  /** Letters typed so far for the next rung. */
  readonly entry: string;
  /** Hints used in total. Undoing a rung does not give hints back. */
  readonly hints: number;
  /** Hint shown for the current rung: 0 none, 1 the position to change, 2 the whole word. */
  readonly hintStage: 0 | 1 | 2;
}

export type Rejection = 'incomplete' | 'same' | 'too-many' | 'not-a-word' | 'repeat';

export type SubmitOutcome =
  | { readonly kind: 'accepted'; readonly word: string; readonly changed: number; readonly solved: boolean }
  | { readonly kind: 'rejected'; readonly reason: Rejection; readonly message: string };

export interface Hint {
  /** Index of the letter to change next. */
  readonly position: number;
  /** The suggested next word. Shown only at hint stage 2. */
  readonly word: string;
}

export function newGame(puzzle: Puzzle): GameState {
  return {
    dateKey: puzzle.dateKey,
    start: puzzle.start,
    end: puzzle.end,
    par: puzzle.par,
    rungs: [],
    entry: '',
    hints: 0,
    hintStage: 0,
  };
}

export function currentWord(state: GameState): string {
  return state.rungs[state.rungs.length - 1] ?? state.start;
}

export function isSolved(state: GameState): boolean {
  return currentWord(state) === state.end;
}

export function typeLetter(state: GameState, letter: string): GameState {
  const clean = letter.toLowerCase();
  if (isSolved(state) || !/^[a-z]$/.test(clean) || state.entry.length >= state.start.length) return state;
  return { ...state, entry: state.entry + clean };
}

export function backspace(state: GameState): GameState {
  if (isSolved(state) || state.entry.length === 0) return state;
  return { ...state, entry: state.entry.slice(0, -1) };
}

/** Checks the typed word and, if it is a legal step, adds it to the ladder. */
export function submit(state: GameState, lexicon: Lexicon): { state: GameState; outcome: SubmitOutcome } {
  const reject = (reason: Rejection, message: string) => ({
    state,
    outcome: { kind: 'rejected', reason, message } as const,
  });
  const word = state.entry;
  const previous = currentWord(state);
  const shown = word.toUpperCase();

  if (word.length < state.start.length) {
    return reject('incomplete', `Fill in all ${state.start.length} letters first.`);
  }
  const differences = countDifferences(previous, word);
  if (differences === 0) {
    return reject('same', `You are already on ${shown}. Change one letter.`);
  }
  if (differences > 1) {
    return reject('too-many', `That changes ${differences} letters. Change just one at a time.`);
  }
  if (!isWord(lexicon, word)) {
    return reject('not-a-word', `${shown} is not in the word list. Try another word.`);
  }
  if (word === state.start || state.rungs.includes(word)) {
    return reject('repeat', `${shown} is already on your ladder. Undo to go back.`);
  }
  return {
    state: { ...state, rungs: [...state.rungs, word], entry: '', hintStage: 0 },
    outcome: { kind: 'accepted', word, changed: changedIndex(previous, word), solved: word === state.end },
  };
}

/** Removes the last accepted rung. */
export function undo(state: GameState): GameState {
  if (isSolved(state) || state.rungs.length === 0) return state;
  return { ...state, rungs: state.rungs.slice(0, -1), entry: '', hintStage: 0 };
}

/** A hint may take a route of everyday words that is up to this many steps longer than the shortest. */
const COMMON_ROUTE_ALLOWANCE = 2;

/**
 * The next step a hint suggests. It never reuses a word already on the ladder and never
 * suggests a blocked word. It follows the shortest route made of common words, so the
 * player is shown words they know, unless that route is much longer than the shortest
 * route through the rest of the dictionary (or does not exist), in which case it follows
 * the shortest route.
 * Returns null when no such route leads on from here, so the player has to undo.
 */
export function bestNextStep(state: GameState, lexicon: Lexicon): Hint | null {
  const { graph, isCommon, isBlocked } = lexicon;
  const from = graph.indexOf.get(currentWord(state));
  const to = graph.indexOf.get(state.end);
  if (from === undefined || to === undefined || from === to) return null;

  // Words a hint may route through: not blocked and not already on the ladder.
  const unused = isBlocked.map((flag) => 1 - flag);
  for (const word of [state.start, ...state.rungs]) unused[graph.indexOf.get(word)!] = 0;
  const unusedCommon = unused.map((flag, id) => flag & isCommon[id]!);
  unused[from] = 1;

  const viaAnyWord = distancesFrom(graph, to, unused);
  const viaCommonWords = distancesFrom(graph, to, unusedCommon);
  const shortest = viaAnyWord[from]!;
  if (shortest < 1) return null;

  // Steps left after moving to each neighbour, by the common route and by the shortest route.
  let common = -1;
  let direct = -1;
  for (const id of graph.neighbors[from]!) {
    if (viaCommonWords[id]! >= 0 && (common === -1 || viaCommonWords[id]! < viaCommonWords[common]!)) common = id;
    if (viaAnyWord[id] === shortest - 1 && (direct === -1 || (isCommon[id]! && !isCommon[direct]!))) direct = id;
  }
  const useCommon = common !== -1 && viaCommonWords[common]! + 1 <= shortest + COMMON_ROUTE_ALLOWANCE;
  const next = useCommon ? common : direct;
  if (next === -1) return null;
  const word = graph.words[next]!;
  return { position: changedIndex(graph.words[from]!, word), word };
}

/**
 * Asks for a hint. The first request on a rung reveals which letter to change, the second
 * reveals the word and places it in the entry row. Each request that reveals something counts.
 */
export function takeHint(state: GameState, lexicon: Lexicon): { state: GameState; hint: Hint | null } {
  if (isSolved(state)) return { state, hint: null };
  const hint = bestNextStep(state, lexicon);
  if (!hint) return { state, hint: null };
  if (state.hintStage === 0) {
    return { state: { ...state, hints: state.hints + 1, hintStage: 1 }, hint };
  }
  if (state.hintStage === 1) {
    return { state: { ...state, hints: state.hints + 1, hintStage: 2, entry: hint.word }, hint };
  }
  return { state: { ...state, entry: hint.word }, hint };
}

/** Index of the letter that changed on each rung, in order. */
export function changedPositions(state: GameState): number[] {
  const words = [state.start, ...state.rungs];
  return state.rungs.map((word, i) => changedIndex(words[i]!, word));
}

export function serializeGame(state: GameState): string {
  const { start, end, rungs, entry, hints, hintStage } = state;
  return JSON.stringify({ start, end, rungs, entry, hints, hintStage });
}

/**
 * Restores a saved game for `puzzle`. Returns null when the save belongs to a different
 * puzzle or is not a legal ladder, so a stale or damaged save can never be resumed.
 */
export function restoreGame(saved: string | null, puzzle: Puzzle, lexicon: Lexicon): GameState | null {
  if (!saved) return null;
  let data: unknown;
  try {
    data = JSON.parse(saved);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const { start, end, rungs, entry, hints, hintStage } = data as Record<string, unknown>;
  if (start !== puzzle.start || end !== puzzle.end) return null;
  if (!Array.isArray(rungs) || !rungs.every((word): word is string => typeof word === 'string')) return null;

  const seen = new Set([puzzle.start]);
  let previous = puzzle.start;
  for (const [i, word] of rungs.entries()) {
    if (changedIndex(previous, word) === -1 || !isWord(lexicon, word) || seen.has(word)) return null;
    if (word === puzzle.end && i !== rungs.length - 1) return null;
    seen.add(word);
    previous = word;
  }

  const solved = previous === puzzle.end;
  const typed = typeof entry === 'string' && /^[a-z]*$/.test(entry) ? entry.slice(0, puzzle.start.length) : '';
  return {
    ...newGame(puzzle),
    rungs,
    entry: solved ? '' : typed,
    hints: typeof hints === 'number' && Number.isInteger(hints) && hints >= 0 ? hints : 0,
    hintStage: !solved && (hintStage === 1 || hintStage === 2) ? hintStage : 0,
  };
}
