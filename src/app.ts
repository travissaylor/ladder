/** Browser entry point: draws the game and wires up input, storage and dialogs. */
import blocklistText from '../data/blocklist.txt';
import commonText from '../data/common.txt';
import dictionaryText from '../data/dictionary.txt';
import {
  addDays,
  dayNumber,
  FIRST_DATE_KEY,
  formatCountdown,
  formatDateKey,
  isDateKey,
  localDateKey,
  msUntilTomorrow,
} from './core/dates.ts';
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
  type Hint,
} from './core/game.ts';
import { buildLexicon, puzzleForDate } from './core/puzzle.ts';
import { hintSummary, shareText, verdict, type Result } from './core/share.ts';
import { currentStreak, parseStats, recordSolve, type Stats } from './core/stats.ts';
import { parseWordList } from './core/wordlist.ts';

const STATS_KEY = 'ladder:stats';
const HELP_SEEN_KEY = 'ladder:help-seen';
const gameKey = (dateKey: string) => `ladder:game:${dateKey}`;

/** localStorage that keeps working (without saving) when storage is blocked. */
const storage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Private mode or a full disk: the game still plays, it just is not saved.
    }
  },
};

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id}`);
  return element as T;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

// --- Today's puzzle, or an earlier one picked from the statistics sheet ---

const lexicon = buildLexicon({
  dictionary: parseWordList(dictionaryText),
  common: parseWordList(commonText),
  blocked: parseWordList(blocklistText),
});

const today = localDateKey(new Date());
const requested = new URLSearchParams(location.search).get('day') ?? '';
const isEarlier = isDateKey(requested) && requested >= FIRST_DATE_KEY && requested < today;
const dateKey = isEarlier ? requested : today;
const puzzle = puzzleForDate(lexicon, dateKey);

let game: GameState = restoreGame(storage.get(gameKey(dateKey)), puzzle, lexicon) ?? newGame(puzzle);
let stats: Stats = parseStats(storage.get(STATS_KEY));

const ui = {
  daymark: byId('daymark'),
  earlier: byId('earlier'),
  brief: byId('brief'),
  progress: byId('progress'),
  frame: byId('frame'),
  scroll: byId('scroll'),
  rungs: byId<HTMLOListElement>('rungs'),
  goal: byId('goal'),
  message: byId('message'),
  announce: byId('announce'),
  controls: byId('controls'),
  undo: byId<HTMLButtonElement>('undo'),
  hint: byId<HTMLButtonElement>('hint'),
  keyboard: byId('keyboard'),
  result: byId('result'),
  resultTitle: byId('result-title'),
  resultScore: byId('result-score'),
  resultVerdict: byId('result-verdict'),
  resultTally: byId('result-tally'),
  share: byId<HTMLButtonElement>('share'),
  shareFallback: byId<HTMLTextAreaElement>('share-fallback'),
  next: byId('next'),
  help: byId<HTMLDialogElement>('help'),
  stats: byId<HTMLDialogElement>('stats'),
  statsTally: byId('stats-tally'),
  statsBars: byId('stats-bars'),
  archive: byId<HTMLFormElement>('archive'),
  archiveDate: byId<HTMLInputElement>('archive-date'),
};

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
const upper = (word: string) => word.toUpperCase();
const spelled = (word: string) => upper(word).split('').join(' ');
const steps = (count: number) => `${count} step${count === 1 ? '' : 's'}`;

// --- Drawing ---

type Effect = 'settle' | 'refuse' | 'cheer' | null;

function tileRow(
  tag: 'li' | 'div',
  className: string,
  label: string,
  letters: string,
  tileClass: (index: number) => string,
): HTMLElement {
  const row = el(tag, className);
  row.append(el('span', 'sr-only', label));
  for (let i = 0; i < puzzle.start.length; i++) {
    const tile = el('span', `tile ${tileClass(i)}`.trim(), letters[i] ?? '');
    tile.setAttribute('aria-hidden', 'true');
    row.append(tile);
  }
  return row;
}

function drawLadder(effect: Effect): void {
  const solved = isSolved(game);
  const changed = changedPositions(game);
  const rows: HTMLElement[] = [
    tileRow('li', 'rung start', `Start word: ${spelled(game.start)}.`, game.start, () => ''),
  ];

  game.rungs.forEach((word, i) => {
    const last = i === game.rungs.length - 1;
    const finish = solved && last;
    const position = changed[i]!;
    const label =
      `Step ${i + 1}: ${spelled(word)}. ${ORDINALS[position]} letter changed to ${upper(word[position]!)}.` +
      (finish ? ' This is the end word.' : '');
    const classes = ['rung'];
    if (finish) classes.push('finish');
    if (last && effect === 'settle') classes.push('settle');
    if (last && effect === 'cheer') classes.push('cheer');
    rows.push(tileRow('li', classes.join(' '), label, word, (index) => (index === position ? 'new' : '')));
  });

  if (!solved) {
    const previous = currentWord(game);
    const typed = game.entry ? `You have typed ${spelled(game.entry)}.` : 'Nothing typed yet.';
    const hinted = game.hintStage > 0 ? hintPosition() : -1;
    rows.push(
      tileRow(
        'li',
        `rung entry${effect === 'refuse' ? ' refuse' : ''}`,
        `Next word. ${typed}`,
        game.entry,
        (index) => {
          const classes: string[] = [];
          if (index < game.entry.length) {
            classes.push('filled');
            if (game.entry[index] !== previous[index]) classes.push('differs');
          } else if (index === game.entry.length) {
            classes.push('cursor');
          }
          if (index === hinted) classes.push('hinted');
          return classes.join(' ');
        },
      ),
    );
  }

  ui.rungs.replaceChildren(...rows);
  ui.goal.hidden = solved;
  if (!solved) {
    ui.goal.replaceChildren(
      ...tileRow('div', '', `End word: ${spelled(game.end)}.`, game.end, () => '').childNodes,
    );
  }
}

/** Smallest tile, in pixels, before the ladder scrolls instead of shrinking further. */
const MIN_TILE = { playing: 32, solved: 24 };

/** Shrinks the tiles when the ladder is taller than its space, so every rung stays in view. */
function fitLadder(): void {
  ui.frame.style.removeProperty('--tile-size');
  const rows = ui.rungs.children.length;
  const firstRow = ui.rungs.firstElementChild as HTMLElement;
  const natural = firstRow.lastElementChild!.getBoundingClientRect().height;
  const spacing = firstRow.getBoundingClientRect().height - natural;
  const fitted = Math.floor(ui.scroll.clientHeight / rows - spacing);
  if (fitted < natural) {
    const floor = isSolved(game) ? MIN_TILE.solved : MIN_TILE.playing;
    ui.frame.style.setProperty('--tile-size', `${Math.max(floor, fitted)}px`);
  }
  ui.scroll.scrollTop = ui.scroll.scrollHeight;
}

/** Where the current hint points. Recomputed on every draw, so a reload shows the same marker. */
function hintPosition(): number {
  return bestNextStep(game, lexicon)?.position ?? -1;
}

function drawStatus(): void {
  const solved = isSolved(game);
  ui.brief.replaceChildren('Turn ', el('b', '', upper(game.start)), ' into ', el('b', '', upper(game.end)));
  const taken = game.rungs.length;
  if (solved) ui.progress.textContent = `Par ${game.par} · Solved in ${steps(taken)}`;
  else if (taken === 0) ui.progress.textContent = `Par ${game.par} · the fewest steps possible`;
  else ui.progress.textContent = `Par ${game.par} · ${steps(taken)} taken`;

  ui.undo.disabled = taken === 0;
  ui.hint.textContent = game.hintStage === 0 ? 'Hint' : 'Show word';
  ui.controls.hidden = solved;
  ui.message.hidden = solved;
  ui.result.hidden = !solved;
  if (solved) drawResult();
}

function result(): Result {
  return { number: puzzle.number, steps: game.rungs.length, par: game.par, hints: game.hints };
}

function tally(target: HTMLElement, entries: ReadonlyArray<readonly [string, number]>): void {
  target.replaceChildren(
    ...entries.map(([label, value]) => {
      const group = el('div');
      group.append(el('dt', '', label), el('dd', '', String(value)));
      return group;
    }),
  );
}

function drawResult(): void {
  const summary = result();
  ui.resultScore.textContent = `${steps(summary.steps)} · par ${summary.par} · ${hintSummary(summary.hints).toLowerCase()}`;
  ui.resultVerdict.textContent = verdict(summary);
  tally(ui.resultTally, [
    ['Solved', stats.solved],
    ['Streak', currentStreak(stats, dayNumber(today))],
    ['Best streak', stats.bestStreak],
  ]);
  drawNext();
}

function drawNext(): void {
  if (isEarlier) {
    const link = el('a', '', "Play today's ladder");
    link.href = './';
    ui.next.replaceChildren(link);
    return;
  }
  const now = new Date();
  if (localDateKey(now) !== today) {
    const link = el('a', '', 'A new ladder is ready. Play it');
    link.href = './';
    ui.next.replaceChildren(link);
    return;
  }
  const clock = el('time', '', formatCountdown(msUntilTomorrow(now)));
  ui.next.replaceChildren('Next ladder in ', clock);
}

function say(text: string, warn = false): void {
  ui.message.textContent = text;
  ui.message.classList.toggle('warn', warn);
}

function announce(text: string): void {
  ui.announce.textContent = text;
}

function draw(effect: Effect = null): void {
  drawLadder(effect);
  drawStatus();
  fitLadder(); // Last, because the space left for the ladder depends on what is shown below it.
}

function save(): void {
  storage.set(gameKey(dateKey), serializeGame(game));
}

// --- Actions ---

function onLetter(letter: string): void {
  game = typeLetter(game, letter);
  if (ui.message.classList.contains('warn')) say('');
  save();
  draw();
}

function onBackspace(): void {
  game = backspace(game);
  if (ui.message.classList.contains('warn')) say('');
  save();
  draw();
}

function onSubmit(): void {
  if (isSolved(game)) return;
  const { state, outcome } = submit(game, lexicon);
  game = state;
  save();
  if (outcome.kind === 'rejected') {
    say(outcome.message, true);
    draw('refuse');
    return;
  }
  if (!outcome.solved) {
    say('');
    announce(`${upper(outcome.word)} added. ${steps(game.rungs.length)} so far.`);
    draw('settle');
    return;
  }
  // Earlier puzzles opened from the statistics sheet never count. A daily puzzle counts for
  // its own day, even when the last step lands just after midnight.
  if (!isEarlier) {
    stats = recordSolve(stats, { day: puzzle.number, steps: game.rungs.length, par: game.par, hints: game.hints });
    storage.set(STATS_KEY, JSON.stringify(stats));
  }
  say('');
  announce(`Solved in ${steps(game.rungs.length)}. Par is ${game.par}. ${verdict(result())}`);
  draw('cheer');
  ui.resultTitle.focus({ preventScroll: true });
}

function onUndo(): void {
  if (game.rungs.length === 0 || isSolved(game)) return;
  const removed = currentWord(game);
  game = undo(game);
  save();
  say('');
  announce(`${upper(removed)} removed. Back on ${upper(currentWord(game))}.`);
  draw();
}

function onHint(): void {
  const { state, hint } = takeHint(game, lexicon);
  game = state;
  save();
  sayHint(hint);
  draw();
}

/** Puts the current hint into words. Also used to bring the hint back after a reload. */
function sayHint(hint: Hint | null): void {
  if (!hint) {
    say('Every way forward would repeat a word. Undo a rung and try another way.', true);
  } else if (game.hintStage === 1) {
    say(`Change the ${ORDINALS[hint.position]} letter of ${upper(currentWord(game))}.`);
  } else {
    say(`Try ${upper(hint.word)}. Press Enter to add it.`);
  }
}

async function onShare(): Promise<void> {
  const text = shareText(result(), `${location.origin}${location.pathname}`);
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    // Clipboard access can be refused. Show the text so it can be copied by hand.
  }
  if (copied) {
    ui.share.textContent = 'Copied to clipboard';
    announce('Result copied to clipboard.');
    window.setTimeout(() => (ui.share.textContent = 'Share result'), 2500);
    return;
  }
  ui.shareFallback.value = text;
  ui.shareFallback.hidden = false;
  ui.shareFallback.focus();
  ui.shareFallback.select();
  announce('Copying was blocked. Your result is in the text box, ready to copy.');
}

// --- On-screen and hardware keyboards ---

function buildKeyboard(): void {
  const rows = ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'];
  ui.keyboard.replaceChildren(
    ...rows.map((letters, rowIndex) => {
      const row = el('div', `keyboard-row${rowIndex === 1 ? ' inset' : ''}`);
      for (const letter of letters) {
        const key = el('button', 'key');
        key.type = 'button';
        if (letter === '+') {
          key.classList.add('wide');
          key.dataset.key = 'enter';
          key.textContent = 'Enter';
        } else if (letter === '-') {
          key.classList.add('wide');
          key.dataset.key = 'backspace';
          key.setAttribute('aria-label', 'Delete letter');
          key.innerHTML =
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/></svg>';
        } else {
          key.dataset.key = letter;
          key.textContent = letter;
        }
        row.append(key);
      }
      return row;
    }),
  );
}

function press(key: string): void {
  if (key === 'enter') onSubmit();
  else if (key === 'backspace') onBackspace();
  else onLetter(key);
}

ui.keyboard.addEventListener('click', (event) => {
  const key = (event.target as Element).closest<HTMLElement>('[data-key]')?.dataset.key;
  if (key) press(key);
});

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
  if (ui.help.open || ui.stats.open || isSolved(game)) return;
  const target = event.target as Element | null;
  if (target?.closest('input, textarea, select')) return;

  if (event.key === 'Enter') {
    // Enter on a focused button or link should press that control, except for the letter
    // keys, where it would type a letter instead of entering the word.
    if (target?.closest('button:not(.key), a')) return;
    event.preventDefault();
    onSubmit();
  } else if (event.key === 'Backspace') {
    event.preventDefault();
    leaveButton();
    onBackspace();
  } else if (/^[a-zA-Z]$/.test(event.key)) {
    leaveButton();
    onLetter(event.key);
  }
});

/**
 * Typing a word means the next Enter should enter it. Without this, a button clicked a
 * moment ago (Hint, say) would still have focus, and Enter would press it again.
 */
function leaveButton(): void {
  const focused = document.activeElement;
  if (focused instanceof HTMLButtonElement) focused.blur();
}

ui.undo.addEventListener('click', onUndo);
ui.hint.addEventListener('click', onHint);
ui.share.addEventListener('click', () => void onShare());

// --- Dialogs ---

function drawStats(): void {
  tally(ui.statsTally, [
    ['Solved', stats.solved],
    ['Streak', currentStreak(stats, dayNumber(today))],
    ['Best streak', stats.bestStreak],
    ['No hints', stats.withoutHints],
  ]);
  const most = Math.max(1, ...stats.overPar);
  const labels = ['Par', '+1', '+2', '+3 or more'];
  ui.statsBars.replaceChildren(
    ...stats.overPar.flatMap((count, i) => {
      const bar = el('span', `bar${i === 0 && count > 0 ? ' best' : ''}`, String(count));
      bar.style.width = `${Math.round((count / most) * 100)}%`;
      return [el('span', '', labels[i]), bar];
    }),
  );
}

byId('open-help').addEventListener('click', () => ui.help.showModal());
byId('open-stats').addEventListener('click', () => {
  drawStats();
  ui.stats.showModal();
});

const yesterday = addDays(today, -1);
if (yesterday >= FIRST_DATE_KEY) {
  ui.archive.hidden = false;
  ui.archiveDate.min = FIRST_DATE_KEY;
  ui.archiveDate.max = yesterday;
  ui.archiveDate.value = isEarlier ? dateKey : yesterday;
  ui.archive.addEventListener('submit', (event) => {
    event.preventDefault();
    const picked = ui.archiveDate.value;
    if (isDateKey(picked) && picked >= FIRST_DATE_KEY && picked <= yesterday) {
      location.href = `./?day=${picked}`;
    }
  });
}

// --- Start ---

ui.daymark.textContent = `No. ${puzzle.number} · ${formatDateKey(dateKey)}`;
ui.earlier.hidden = !isEarlier;
buildKeyboard();
draw();
save();
if (game.hintStage > 0) sayHint(bestNextStep(game, lexicon));

if (!storage.get(HELP_SEEN_KEY)) {
  ui.help.showModal();
  storage.set(HELP_SEEN_KEY, '1');
}

window.setInterval(() => {
  if (isSolved(game)) drawNext();
}, 1000);

window.addEventListener('resize', fitLadder);

// Coming back to the tab on a new day moves on to the new puzzle. Progress on the old one
// stays saved and can be reopened from the statistics sheet.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !isEarlier && localDateKey(new Date()) !== today) {
    location.reload();
  }
});
